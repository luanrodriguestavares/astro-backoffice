import { NextResponse } from 'next/server';

import { forwardedClientIp } from '@/lib/api/client-ip';
import { astroApiUrl } from '@/lib/api/config';
import type { ApiEnvelope, ProblemDetails, SessionData } from '@/lib/api/types';
import { authenticatedRedirect } from '@/lib/auth/session';
import { TERMS_VERSION } from '@/lib/legal/terms';

export async function POST(request: Request) {
    const form = await request.formData();
    const input = {
        name: field(form, 'name'),
        email: field(form, 'email').toLowerCase(),
        password: field(form, 'password'),
        passwordConfirmation: field(form, 'passwordConfirmation'),
        legalName: field(form, 'legalName'),
        displayName: field(form, 'displayName'),
        slug: normalizeSlug(field(form, 'slug')),
        acceptedTerms: form.get('terms') === 'on',
        invitationToken: field(form, 'invitationToken'),
        referralCode: field(form, 'referralCode').slice(0, 40),
    };
    const validationError = validate(input);
    if (validationError !== undefined) return registerError(request, validationError);

    try {
        const response = await fetch(`${astroApiUrl()}/api/v1/auth/register`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                accept: 'application/json',
                ...forwardedClientIp(request.headers),
            },
            body: JSON.stringify({
                name: input.name,
                email: input.email,
                password: input.password,
                acceptedTermsVersion: TERMS_VERSION,
                ...(input.referralCode && !input.invitationToken
                    ? { referralCode: input.referralCode }
                    : {}),
                ...(input.invitationToken
                    ? { invitationToken: input.invitationToken }
                    : {
                          organization: {
                              legalName: input.legalName,
                              displayName: input.displayName,
                              slug: input.slug,
                          },
                      }),
            }),
            cache: 'no-store',
        });
        const payload = (await response.json()) as ApiEnvelope<SessionData> | ProblemDetails;
        if (!response.ok) {
            const problem = payload as ProblemDetails;
            const message =
                problem.code === 'INVALID_INVITATION'
                    ? 'Este convite expirou, já foi usado ou pertence a outro e-mail.'
                    : response.status === 409
                      ? 'Já existe uma conta ou organização com esses dados.'
                      : problem.detail || 'Não foi possível criar sua conta.';
            return registerError(request, message);
        }
        const session = (payload as ApiEnvelope<SessionData>).data;
        const destination = new URL('/dashboard', request.url);
        if (!input.invitationToken) destination.searchParams.set('onboarding', 'appearance');
        if (!session.user.emailVerified) {
            // A API recusa o painel até o e-mail ser confirmado: a conta nova vai direto para a
            // verificação, em vez de abrir o dashboard e cair na tela de erro.
            const verificationResult = await requestVerificationEmail(
                input.email,
                forwardedClientIp(request.headers),
            );
            const verification = new URL('/verify-email', request.url);
            verification.searchParams.set('email', input.email);
            verification.searchParams.set(
                verificationResult.sent ? 'message' : 'error',
                verificationResult.sent
                    ? 'Enviamos o link de confirmação para o seu e-mail.'
                    : 'Não conseguimos enviar o e-mail agora. Peça um novo link abaixo.',
            );
            return authenticatedRedirect(
                request,
                session,
                `${verification.pathname}${verification.search}`,
            );
        }
        return authenticatedRedirect(
            request,
            session,
            `${destination.pathname}${destination.search}`,
        );
    } catch {
        return registerError(request, 'A API do Astro está indisponível no momento.');
    }
}

async function requestVerificationEmail(email: string, clientIp: Record<string, string>) {
    try {
        const response = await fetch(`${astroApiUrl()}/api/v1/auth/email-verification/request`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                accept: 'application/json',
                ...clientIp,
            },
            body: JSON.stringify({ email }),
            cache: 'no-store',
        });
        if (!response.ok) return { sent: false };
        await response.json();
        return { sent: true };
    } catch {
        return { sent: false };
    }
}

function validate(input: Record<string, string | boolean>) {
    const invitation = String(input.invitationToken).length > 0;
    const alwaysRequired = ['name', 'email', 'password', 'passwordConfirmation'];
    const organizationRequired = ['legalName', 'displayName', 'slug'];
    if ([...alwaysRequired, ...(invitation ? [] : organizationRequired)].some((key) => !input[key]))
        return 'Preencha todos os campos obrigatórios.';
    if (String(input.password).length < 12) return 'A senha precisa ter pelo menos 12 caracteres.';
    if (input.password !== input.passwordConfirmation) return 'As senhas informadas não coincidem.';
    if (!invitation && String(input.slug).length < 2)
        return 'Informe um identificador válido para a organização.';
    if (!input.acceptedTerms) return 'Você precisa aceitar os termos para continuar.';
    return undefined;
}

function field(form: FormData, name: string) {
    return String(form.get(name) ?? '').trim();
}

function normalizeSlug(value: string) {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80);
}

function registerError(request: Request, message: string) {
    const url = new URL('/register', request.url);
    url.searchParams.set('error', message);
    const invitation = new URL(request.url).searchParams.get('invite');
    if (invitation) url.searchParams.set('invite', invitation);
    const ref = new URL(request.url).searchParams.get('ref');
    if (ref) url.searchParams.set('ref', ref);
    return NextResponse.redirect(url, 303);
}
