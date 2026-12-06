import { NextResponse } from 'next/server';

import { forwardedClientIp } from '@/lib/api/client-ip';
import { astroApiUrl } from '@/lib/api/config';
import type { ApiEnvelope, ProblemDetails, SessionData } from '@/lib/api/types';
import { authenticatedRedirect } from '@/lib/auth/session';
import { TERMS_VERSION } from '@/lib/legal/terms';

export async function POST(request: Request) {
    const form = await request.formData();
    // Proteção anti-forgery do Google (double submit do g_csrf_token) no modo redirect.
    const csrfCookie = getCookie(request.headers.get('cookie') ?? '', 'g_csrf_token');
    const csrfBody = String(form.get('g_csrf_token') ?? '');
    if (csrfCookie === '' || csrfBody === '' || csrfCookie !== csrfBody)
        return googleError(request, 'Resposta inválida do Google.');
    const credential = String(form.get('credential') ?? '');
    const invitationToken =
        String(form.get('invitationToken') ?? '').trim() ||
        getCookie(request.headers.get('cookie') ?? '', 'astro_google_invite');
    if (credential.length < 100) return googleError(request, 'Resposta inválida do Google.');

    try {
        const response = await fetch(`${astroApiUrl()}/api/v1/auth/google`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                accept: 'application/json',
                ...forwardedClientIp(request.headers),
            },
            body: JSON.stringify({
                credential,
                acceptedTermsVersion: TERMS_VERSION,
                ...(invitationToken ? { invitationToken } : {}),
            }),
            cache: 'no-store',
        });
        const payload = (await response.json()) as ApiEnvelope<SessionData> | ProblemDetails;
        if (!response.ok)
            return googleError(
                request,
                (payload as ProblemDetails).detail || 'Não foi possível entrar com o Google.',
            );

        let session = (payload as ApiEnvelope<SessionData>).data;
        if (invitationToken && response.status !== 201) {
            const invitedSession = await acceptInvitation(session, invitationToken);
            if (invitedSession === undefined)
                return googleError(request, 'Este convite não está mais disponível.');
            session = invitedSession;
        }
        const destination =
            response.status === 201 && !invitationToken
                ? '/dashboard?onboarding=appearance'
                : session.organization === undefined
                  ? '/admin'
                  : '/dashboard';
        return authenticatedRedirect(request, session, destination, true);
    } catch {
        return googleError(request, 'O login com Google está indisponível no momento.');
    }
}

async function acceptInvitation(
    session: SessionData,
    token: string,
): Promise<SessionData | undefined> {
    const accepted = await fetch(`${astroApiUrl()}/api/v1/organization-invitations/accept`, {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
            accept: 'application/json',
            authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ token }),
        cache: 'no-store',
    });
    if (!accepted.ok) return undefined;
    const invitation = (await accepted.json()) as ApiEnvelope<{
        accepted: true;
        organizationId: string;
    }>;
    const switched = await fetch(`${astroApiUrl()}/api/v1/auth/switch-organization`, {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
            accept: 'application/json',
            authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({ organizationId: invitation.data.organizationId }),
        cache: 'no-store',
    });
    if (!switched.ok) return undefined;
    return ((await switched.json()) as ApiEnvelope<SessionData>).data;
}

function getCookie(header: string, name: string): string {
    for (const pair of header.split(';')) {
        const [key, ...rest] = pair.trim().split('=');
        if (key === name) return decodeURIComponent(rest.join('=')).trim();
    }
    return '';
}

function googleError(request: Request, message: string) {
    const url = new URL('/login', request.url);
    url.searchParams.set('error', message);
    return NextResponse.redirect(url, 303);
}
