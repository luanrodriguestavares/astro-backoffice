import { NextResponse } from 'next/server';

import { forwardedClientIp } from '@/lib/api/client-ip';
import { astroApiUrl } from '@/lib/api/config';
import type { ApiEnvelope, ProblemDetails, SessionData } from '@/lib/api/types';
import { authenticatedRedirect } from '@/lib/auth/session';
import { TERMS_VERSION } from '@/lib/legal/terms';

/** Cadastro pelo Astro Partners: cria o acesso sem empresa e a inscrição em análise. */
export async function POST(request: Request) {
    const form = await request.formData();
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const email = value('email').toLowerCase();
    const password = value('password');
    if (!value('name') || !email || !password || !value('displayName') || !value('area'))
        return failure(request, 'Preencha todos os campos obrigatórios.');
    if (password.length < 12)
        return failure(request, 'A senha precisa ter pelo menos 12 caracteres.');
    if (password !== value('passwordConfirmation'))
        return failure(request, 'As senhas informadas não coincidem.');
    if (form.get('terms') !== 'on')
        return failure(request, 'Você precisa aceitar os termos para continuar.');

    const optional = (name: string) => value(name) || undefined;
    const clientIp = forwardedClientIp(request.headers);
    try {
        const response = await fetch(`${astroApiUrl()}/api/v1/auth/register`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                accept: 'application/json',
                ...clientIp,
            },
            body: JSON.stringify({
                name: value('name'),
                email,
                password,
                acceptedTermsVersion: TERMS_VERSION,
                partnerApplication: {
                    displayName: value('displayName'),
                    area: value('area'),
                    audience: optional('audience'),
                    phone: optional('phone'),
                    city: optional('city'),
                    social: Object.fromEntries(
                        ['instagram', 'website'].flatMap((key) =>
                            value(key) ? [[key, value(key).slice(0, 200)]] : [],
                        ),
                    ),
                    acceptedTermsVersion: value('programTermsVersion'),
                },
            }),
            cache: 'no-store',
        });
        const payload = (await response.json()) as ApiEnvelope<SessionData> | ProblemDetails;
        if (!response.ok) {
            const problem = payload as ProblemDetails;
            return failure(
                request,
                response.status === 409
                    ? 'Já existe uma conta com este e-mail. Entre e faça a inscrição pelo painel.'
                    : problem.detail || 'Não foi possível enviar sua inscrição.',
            );
        }
        const session = (payload as ApiEnvelope<SessionData>).data;
        const destination = new URL('/partners', request.url);
        if (!session.user.emailVerified) {
            const sent = await fetch(`${astroApiUrl()}/api/v1/auth/email-verification/request`, {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    accept: 'application/json',
                    ...clientIp,
                },
                body: JSON.stringify({ email }),
                cache: 'no-store',
            })
                .then((result) => result.ok)
                .catch(() => false);
            destination.searchParams.set('email', email);
            destination.searchParams.set('verification', sent ? 'sent' : 'failed');
        }
        return authenticatedRedirect(
            request,
            session,
            `${destination.pathname}${destination.search}`,
        );
    } catch {
        return failure(request, 'A API do Astro está indisponível no momento.');
    }
}

function failure(request: Request, message: string) {
    const url = new URL('/register/partner', request.url);
    url.searchParams.set('error', message);
    return NextResponse.redirect(url, 303);
}
