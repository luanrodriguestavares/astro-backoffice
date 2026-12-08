import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GET, POST } from '../src/app/api/auth/google/route';
import { GOOGLE_STATE_COOKIE, isPartnersPath, safeNextPath } from '../src/lib/auth/google';

function makeCredential(nonce: string) {
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
        JSON.stringify({ nonce, sub: 'google-sub-1234567890', email: 'partner@example.com' }),
    ).toString('base64url');
    const signature = 'sig'.repeat(30);
    return `${header}.${payload}.${signature}`;
}

function extractStateCookie(response: Response) {
    const setCookie = response.headers.get('set-cookie') ?? '';
    const prefix = `${GOOGLE_STATE_COOKIE}=`;
    const start = setCookie.indexOf(prefix);
    assert.ok(start >= 0, 'Expected GOOGLE_STATE_COOKIE to be set');
    const end = setCookie.indexOf(';', start);
    return end >= 0
        ? setCookie.slice(start + prefix.length, end)
        : setCookie.slice(start + prefix.length);
}

describe('Partner Google OAuth flow', () => {
    it('validates safe internal redirect paths and partner paths', () => {
        assert.equal(safeNextPath('/partners'), '/partners');
        assert.equal(safeNextPath('/partners/referrals'), '/partners/referrals');
        assert.equal(safeNextPath('https://evil.example/partners'), undefined);
        assert.equal(safeNextPath('//evil.example/partners'), undefined);
        assert.equal(safeNextPath('/api/auth/logout'), undefined);

        assert.equal(isPartnersPath('/partners'), true);
        assert.equal(isPartnersPath('/partners/links'), true);
        assert.equal(isPartnersPath('/dashboard'), false);
    });

    it('routes partner Google logins to /partners even if the user already has an organization', async () => {
        const originalFetch = globalThis.fetch;
        const originalApiUrl = process.env.ASTRO_API_URL;
        process.env.ASTRO_API_URL = 'https://api.astroengine.com.br';

        let apiBody: Record<string, unknown> | undefined;
        globalThis.fetch = (async (_url, init) => {
            apiBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
            return Response.json(
                {
                    data: {
                        accessToken: 'access-token',
                        refreshToken: 'refresh-token',
                        expiresIn: 900,
                        user: {
                            id: 'usr_1',
                            name: 'Parceiro Teste',
                            email: 'partner@example.com',
                            emailVerified: true,
                        },
                        organization: { id: 'org_existing' },
                    },
                },
                { status: 200 },
            );
        }) as typeof fetch;

        try {
            const startResponse = GET(
                new Request('https://app.astroengine.com.br/api/auth/google?partner=1'),
            );
            assert.equal(startResponse.status, 303);
            const googleLocation = new URL(startResponse.headers.get('location') ?? '');
            const state = googleLocation.searchParams.get('state') ?? '';
            const nonce = googleLocation.searchParams.get('nonce') ?? '';
            const cookieValue = extractStateCookie(startResponse);

            const form = new FormData();
            form.set('state', state);
            form.set('id_token', makeCredential(nonce));

            const callbackResponse = await POST(
                new Request('https://app.astroengine.com.br/api/auth/google', {
                    method: 'POST',
                    headers: { cookie: `${GOOGLE_STATE_COOKIE}=${cookieValue}` },
                    body: form,
                }),
            );

            assert.equal(callbackResponse.status, 200);
            assert.equal(apiBody?.partnerSignup, true);
            const html = await callbackResponse.text();
            assert.match(html, /url=\/partners"/);
        } finally {
            globalThis.fetch = originalFetch;
            if (originalApiUrl === undefined) delete process.env.ASTRO_API_URL;
            else process.env.ASTRO_API_URL = originalApiUrl;
        }
    });

    it('treats /login?next=/partners Google sign-ins as partner flow', async () => {
        const originalFetch = globalThis.fetch;
        const originalApiUrl = process.env.ASTRO_API_URL;
        process.env.ASTRO_API_URL = 'https://api.astroengine.com.br';

        let apiBody: Record<string, unknown> | undefined;
        globalThis.fetch = (async (_url, init) => {
            apiBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
            return Response.json(
                {
                    data: {
                        accessToken: 'access-token',
                        refreshToken: 'refresh-token',
                        expiresIn: 900,
                        user: {
                            id: 'usr_2',
                            name: 'Novo Parceiro',
                            email: 'new-partner@example.com',
                            emailVerified: true,
                        },
                    },
                },
                { status: 201 },
            );
        }) as typeof fetch;

        try {
            const startResponse = GET(
                new Request('https://app.astroengine.com.br/api/auth/google?next=%2Fpartners'),
            );
            const googleLocation = new URL(startResponse.headers.get('location') ?? '');
            const state = googleLocation.searchParams.get('state') ?? '';
            const nonce = googleLocation.searchParams.get('nonce') ?? '';
            const cookieValue = extractStateCookie(startResponse);

            const form = new FormData();
            form.set('state', state);
            form.set('id_token', makeCredential(nonce));

            const callbackResponse = await POST(
                new Request('https://app.astroengine.com.br/api/auth/google', {
                    method: 'POST',
                    headers: { cookie: `${GOOGLE_STATE_COOKIE}=${cookieValue}` },
                    body: form,
                }),
            );

            assert.equal(callbackResponse.status, 200);
            assert.equal(apiBody?.partnerSignup, true);
            const html = await callbackResponse.text();
            assert.match(html, /url=\/partners"/);
        } finally {
            globalThis.fetch = originalFetch;
            if (originalApiUrl === undefined) delete process.env.ASTRO_API_URL;
            else process.env.ASTRO_API_URL = originalApiUrl;
        }
    });

    it('keeps standard Google signup routing to merchant onboarding', async () => {
        const originalFetch = globalThis.fetch;
        const originalApiUrl = process.env.ASTRO_API_URL;
        process.env.ASTRO_API_URL = 'https://api.astroengine.com.br';

        let apiBody: Record<string, unknown> | undefined;
        globalThis.fetch = (async (_url, init) => {
            apiBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
            return Response.json(
                {
                    data: {
                        accessToken: 'access-token',
                        refreshToken: 'refresh-token',
                        expiresIn: 900,
                        user: {
                            id: 'usr_3',
                            name: 'Lojista',
                            email: 'merchant@example.com',
                            emailVerified: true,
                        },
                        organization: { id: 'org_new' },
                    },
                },
                { status: 201 },
            );
        }) as typeof fetch;

        try {
            const startResponse = GET(
                new Request('https://app.astroengine.com.br/api/auth/google', {
                    headers: { cookie: 'astro_ref=CODIGO-ANTIGO' },
                }),
            );
            const googleLocation = new URL(startResponse.headers.get('location') ?? '');
            const state = googleLocation.searchParams.get('state') ?? '';
            const nonce = googleLocation.searchParams.get('nonce') ?? '';
            const cookieValue = extractStateCookie(startResponse);

            const form = new FormData();
            form.set('state', state);
            form.set('id_token', makeCredential(nonce));

            const callbackResponse = await POST(
                new Request('https://app.astroengine.com.br/api/auth/google', {
                    method: 'POST',
                    headers: { cookie: `${GOOGLE_STATE_COOKIE}=${cookieValue}` },
                    body: form,
                }),
            );

            assert.equal(callbackResponse.status, 200);
            assert.equal(apiBody?.partnerSignup, undefined);
            assert.equal(apiBody?.referralCode, undefined);
            const html = await callbackResponse.text();
            assert.match(html, /url=\/dashboard\?onboarding=appearance"/);

            const referredStart = GET(
                new Request('https://app.astroengine.com.br/api/auth/google?ref=PARCEIRO-10'),
            );
            const referredLocation = new URL(referredStart.headers.get('location') ?? '');
            const referredForm = new FormData();
            referredForm.set('state', referredLocation.searchParams.get('state') ?? '');
            referredForm.set(
                'id_token',
                makeCredential(referredLocation.searchParams.get('nonce') ?? ''),
            );
            await POST(
                new Request('https://app.astroengine.com.br/api/auth/google', {
                    method: 'POST',
                    headers: {
                        cookie: `${GOOGLE_STATE_COOKIE}=${extractStateCookie(referredStart)}`,
                    },
                    body: referredForm,
                }),
            );
            assert.equal(apiBody?.referralCode, 'PARCEIRO-10');
        } finally {
            globalThis.fetch = originalFetch;
            if (originalApiUrl === undefined) delete process.env.ASTRO_API_URL;
            else process.env.ASTRO_API_URL = originalApiUrl;
        }
    });
});
