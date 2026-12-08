import { NextResponse } from 'next/server';

import { forwardedClientIp } from '@/lib/api/client-ip';
import { astroApiUrl } from '@/lib/api/config';
import type { ApiEnvelope, ProblemDetails, SessionData } from '@/lib/api/types';
import {
    GOOGLE_CALLBACK_PATH,
    GOOGLE_OAUTH_CLIENT_ID,
    GOOGLE_STATE_COOKIE,
    isPartnersPath,
    safeNextPath,
} from '@/lib/auth/google';
import { applySessionCookies } from '@/lib/auth/session';
import { TERMS_VERSION } from '@/lib/legal/terms';
import { normalizeReferralCode, REFERRAL_COOKIE } from '@/lib/partners/format';

interface GoogleFlowState {
    state: string;
    nonce: string;
    invite?: string;
    /** Entrada pelo Astro Partners: conta nova nasce sem empresa e vai direto para /partners. */
    partner?: boolean;
    /** Destino interno após autenticação (ex.: /partners). */
    next?: string;
    /** Código de indicação guardado desde a landing (cookie astro_ref). */
    ref?: string;
    /** Login iniciado pelo Astro Desktop: a sessão volta para o app pelo loopback local. */
    desktop?: { port: number; state: string };
}

/** Início: gera state/nonce, guarda num cookie curto e manda o navegador ao Google. */
export function GET(request: Request) {
    const url = new URL(request.url);
    const invite = url.searchParams.get('invite')?.trim().slice(0, 512) || undefined;
    const desktop = desktopHandoff(url.searchParams);
    const next = safeNextPath(url.searchParams.get('next'));
    const partner = url.searchParams.get('partner') === '1' || isPartnersPath(next);
    const ref = normalizeReferralCode(
        url.searchParams.get('ref') ??
            getCookie(request.headers.get('cookie') ?? '', REFERRAL_COOKIE),
    );
    const flow: GoogleFlowState = {
        state: randomToken(),
        nonce: randomToken(),
        ...(invite ? { invite } : {}),
        ...(partner ? { partner } : {}),
        ...(next ? { next } : {}),
        ...(ref && !partner ? { ref } : {}),
        ...(desktop ? { desktop } : {}),
    };
    const google = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    google.search = new URLSearchParams({
        client_id: GOOGLE_OAUTH_CLIENT_ID,
        redirect_uri: `${url.origin}${GOOGLE_CALLBACK_PATH}`,
        response_type: 'id_token',
        response_mode: 'form_post',
        scope: 'openid email profile',
        state: flow.state,
        nonce: flow.nonce,
        prompt: 'select_account',
    }).toString();
    const response = NextResponse.redirect(google, 303);
    // SameSite=None: o retorno do Google é um POST cross-site e precisa levar este cookie.
    response.cookies.set(GOOGLE_STATE_COOKIE, encodeFlow(flow), {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: GOOGLE_CALLBACK_PATH,
        maxAge: 600,
    });
    return response;
}

/** Retorno: o Google faz POST (form_post) com id_token + state. */
export async function POST(request: Request) {
    const form = await request.formData();
    const flow = decodeFlow(getCookie(request.headers.get('cookie') ?? '', GOOGLE_STATE_COOKIE));
    if (form.get('error') !== null)
        return googleError(request, 'Login com Google cancelado.', flow);
    const state = String(form.get('state') ?? '');
    const credential = String(form.get('id_token') ?? '');
    if (flow === undefined || state === '' || state !== flow.state)
        return googleError(request, 'Sua sessão de login expirou. Tente novamente.');
    if (credential.length < 100 || tokenNonce(credential) !== flow.nonce)
        return googleError(request, 'Resposta inválida do Google.', flow);
    const invitationToken = flow.invite;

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
                ...(flow.partner ? { partnerSignup: true } : {}),
                ...(flow.ref ? { referralCode: flow.ref } : {}),
            }),
            cache: 'no-store',
        });
        const payload = (await response.json()) as ApiEnvelope<SessionData> | ProblemDetails;
        if (!response.ok)
            return googleError(
                request,
                (payload as ProblemDetails).detail || 'Não foi possível entrar com o Google.',
                flow,
            );

        let session = (payload as ApiEnvelope<SessionData>).data;
        if (invitationToken && response.status !== 201) {
            const invitedSession = await acceptInvitation(session, invitationToken);
            if (invitedSession === undefined)
                return googleError(request, 'Este convite não está mais disponível.', flow);
            session = invitedSession;
        }
        // Fluxo iniciado no Astro Partners sempre entra pelo painel de parceiros, mesmo se a conta já tiver empresa.
        const destination =
            flow.partner && !invitationToken
                ? flow.next && isPartnersPath(flow.next)
                    ? flow.next
                    : '/partners'
                : session.organization === undefined
                  ? (flow.next ?? '/')
                  : response.status === 201 && !invitationToken
                    ? '/dashboard?onboarding=appearance'
                    : (flow.next ?? '/dashboard');
        if (flow.desktop) return desktopHandoffPage(flow.desktop, destination, session);
        return sameSiteRedirect(destination, session);
    } catch {
        return googleError(request, 'O login com Google está indisponível no momento.', flow);
    }
}

/**
 * Os cookies de sessão são SameSite=Strict. Um 303 direto daqui manteria a navegação
 * "cross-site" (ela começou no Google) e o /dashboard chegaria sem cookies, voltando ao
 * login. Uma página mínima que navega sozinha torna o próximo pedido same-site.
 */
function sameSiteRedirect(destination: string, session: SessionData) {
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${destination}"><title>Entrando…</title></head><body style="font-family:system-ui,sans-serif;color:#6a6e73;display:grid;place-items:center;min-height:100vh;margin:0"><p>Entrando no Astro… <a href="${destination}">continuar</a></p></body></html>`;
    const response = new NextResponse(html, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    });
    clearFlow(response);
    return applySessionCookies(response, session, true);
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

/**
 * Astro Desktop: o login aconteceu no navegador do sistema. A sessão não fica no navegador;
 * vai por POST (fora do histórico) para o servidor temporário do app em 127.0.0.1, que confere
 * o state que ele mesmo gerou antes de aceitar.
 */
function desktopHandoffPage(
    desktop: { port: number; state: string },
    destination: string,
    session: SessionData,
) {
    const fields = {
        state: desktop.state,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        expiresIn: String(session.expiresIn),
        destination,
    };
    const inputs = Object.entries(fields)
        .map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`)
        .join('');
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Voltando ao Astro…</title></head><body style="font-family:system-ui,sans-serif;color:#6a6e73;display:grid;place-items:center;min-height:100vh;margin:0"><form id="astro-desktop" method="post" action="http://127.0.0.1:${desktop.port}/callback">${inputs}<p>Login concluído. <button type="submit">Voltar ao Astro Desktop</button></p></form><script>document.getElementById('astro-desktop').submit()</script></body></html>`;
    const response = new NextResponse(html, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    });
    return clearFlow(response);
}

function desktopHandoff(params: URLSearchParams) {
    const port = Number(params.get('desktop_port'));
    const state = params.get('desktop_state') ?? '';
    if (!Number.isInteger(port) || port < 1024 || port > 65535) return undefined;
    if (!/^[A-Za-z0-9_-]{20,128}$/.test(state)) return undefined;
    return { port, state };
}

function escapeHtml(value: string) {
    return value
        .replaceAll('&', '&amp;')
        .replaceAll('"', '&quot;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;');
}

function googleError(request: Request, message: string, flow?: GoogleFlowState) {
    const target = flow?.partner && !flow.next ? '/register/partner' : '/login';
    const url = new URL(target, request.url);
    url.searchParams.set('error', message);
    if (flow?.next && target === '/login') url.searchParams.set('next', flow.next);
    return clearFlow(NextResponse.redirect(url, 303));
}

function clearFlow(response: NextResponse) {
    response.cookies.set(GOOGLE_STATE_COOKIE, '', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: GOOGLE_CALLBACK_PATH,
        maxAge: 0,
    });
    return response;
}

function randomToken() {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    return base64Url(String.fromCharCode(...bytes));
}

function base64Url(binary: string) {
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(value: string) {
    const padded = value.replaceAll('-', '+').replaceAll('_', '/');
    return atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
}

function encodeFlow(flow: GoogleFlowState) {
    return base64Url(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(flow))));
}

function decodeFlow(raw: string): GoogleFlowState | undefined {
    if (raw === '') return undefined;
    try {
        const flow = JSON.parse(
            new TextDecoder().decode(
                Uint8Array.from(fromBase64Url(raw), (char) => char.charCodeAt(0)),
            ),
        ) as GoogleFlowState;
        return typeof flow.state === 'string' && typeof flow.nonce === 'string' ? flow : undefined;
    } catch {
        return undefined;
    }
}

/** Só compara o nonce; a assinatura do id_token é verificada pela API. */
function tokenNonce(token: string) {
    try {
        const payload = JSON.parse(fromBase64Url(token.split('.')[1] ?? '')) as { nonce?: unknown };
        return typeof payload.nonce === 'string' ? payload.nonce : undefined;
    } catch {
        return undefined;
    }
}
