import { NextResponse } from 'next/server';

import { forwardedClientIp } from '@/lib/api/client-ip';
import { astroApiUrl } from '@/lib/api/config';
import type { ApiEnvelope, ProblemDetails, SessionData } from '@/lib/api/types';
import { isPartnersPath, safeNextPath } from '@/lib/auth/google';
import { authenticatedRedirect, rememberLoginEmail } from '@/lib/auth/session';

export async function POST(request: Request) {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const remember = form.get('remember') === 'on';
    const invitationToken = String(form.get('invitationToken') ?? '').trim();
    const nextPath = safeNextPath(String(form.get('next') ?? ''));
    if (email.length === 0 || password.length === 0)
        return loginError(request, 'Informe e-mail e senha.', nextPath);

    try {
        const response = await fetch(`${astroApiUrl()}/api/v1/auth/login`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                accept: 'application/json',
                ...forwardedClientIp(request.headers),
            },
            body: JSON.stringify({ email, password }),
            cache: 'no-store',
        });
        const payload = (await response.json()) as ApiEnvelope<SessionData> | ProblemDetails;
        if (!response.ok)
            return loginError(request, 'Não foi possível entrar. Confira seus dados.', nextPath);

        let session = (payload as ApiEnvelope<SessionData>).data;
        if (invitationToken) {
            const invitedSession = await acceptInvitation(session, invitationToken);
            if (invitedSession === undefined)
                return loginError(
                    request,
                    'Este convite não é válido para o e-mail informado ou não está mais disponível.',
                    nextPath,
                );
            session = invitedSession;
        }
        if (!session.user.emailVerified) {
            const verification = new URL('/verify-email', request.url);
            verification.searchParams.set('email', session.user.email);
            return rememberLoginEmail(
                authenticatedRedirect(
                    request,
                    session,
                    `${verification.pathname}${verification.search}`,
                    remember,
                ),
                email,
                remember,
            );
        }
        if (session.organization === undefined) {
            const admin = await fetch(`${astroApiUrl()}/api/v1/admin/session`, {
                headers: {
                    accept: 'application/json',
                    authorization: `Bearer ${session.accessToken}`,
                },
                cache: 'no-store',
            });
            if (admin.ok)
                return rememberLoginEmail(
                    authenticatedRedirect(
                        request,
                        session,
                        isPartnersPath(nextPath) ? nextPath! : '/admin',
                        remember,
                    ),
                    email,
                    remember,
                );
            // Conta sem empresa e sem admin: é uma conta do Astro Partners.
            return rememberLoginEmail(
                authenticatedRedirect(
                    request,
                    session,
                    isPartnersPath(nextPath) ? nextPath! : '/partners',
                    remember,
                ),
                email,
                remember,
            );
        }
        return rememberLoginEmail(
            authenticatedRedirect(
                request,
                session,
                !invitationToken && nextPath ? nextPath : '/dashboard',
                remember,
            ),
            email,
            remember,
        );
    } catch {
        return loginError(request, 'A API do Astro está indisponível no momento.', nextPath);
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

function loginError(request: Request, message: string, nextPath?: string) {
    const url = new URL('/login', request.url);
    url.searchParams.set('error', message);
    const invitation = new URL(request.url).searchParams.get('invite');
    if (invitation) url.searchParams.set('invite', invitation);
    if (nextPath) url.searchParams.set('next', nextPath);
    return NextResponse.redirect(url, 303);
}
