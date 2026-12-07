import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NextRequest } from 'next/server';

import { proxy } from '../src/proxy';

describe('session refresh proxy', () => {
    it('reloads the protected page with the rotated session before rendering it', async () => {
        const originalFetch = globalThis.fetch;
        const originalApiUrl = process.env.ASTRO_API_URL;
        process.env.ASTRO_API_URL = 'https://api.astroengine.com.br';
        globalThis.fetch = (async () =>
            Response.json({
                data: {
                    accessToken: 'new-access-token',
                    refreshToken: 'new-refresh-token',
                    expiresIn: 900,
                    user: {
                        id: 'user-1',
                        name: 'Astro',
                        email: 'astro@example.com',
                        emailVerified: true,
                    },
                },
            })) as typeof fetch;

        try {
            const request = new NextRequest('https://app.astroengine.com.br/dashboard?period=30d', {
                headers: {
                    cookie: 'astro_access=expired; astro_refresh=old-refresh-token',
                },
            });

            const response = await proxy(request);

            assert.equal(response.status, 307);
            assert.equal(
                response.headers.get('location'),
                'https://app.astroengine.com.br/dashboard?period=30d',
            );
            assert.match(response.headers.get('set-cookie') ?? '', /astro_access=new-access-token/);
            assert.match(response.headers.get('set-cookie') ?? '', /astro_refresh=new-refresh-token/);

            const rootResponse = await proxy(
                new NextRequest('https://app.astroengine.com.br/', {
                    headers: {
                        cookie: 'astro_access=expired; astro_refresh=old-refresh-token',
                    },
                }),
            );
            assert.equal(rootResponse.status, 307);
            assert.equal(rootResponse.headers.get('location'), 'https://app.astroengine.com.br/');
            assert.match(rootResponse.headers.get('set-cookie') ?? '', /astro_access=new-access-token/);
        } finally {
            globalThis.fetch = originalFetch;
            if (originalApiUrl === undefined) delete process.env.ASTRO_API_URL;
            else process.env.ASTRO_API_URL = originalApiUrl;
        }
    });
});
