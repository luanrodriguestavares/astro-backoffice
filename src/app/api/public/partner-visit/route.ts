import { NextResponse } from 'next/server';

import { forwardedClientIp } from '@/lib/api/client-ip';
import { astroApiUrl } from '@/lib/api/config';
import { normalizeReferralCode } from '@/lib/partners/format';

/**
 * Visita a um link de parceiro, enviada pela landing com `navigator.sendBeacon` (texto puro, sem
 * CORS). Só conta: nunca falha para quem visita.
 */
export async function POST(request: Request) {
    const code = normalizeReferralCode((await request.text()).slice(0, 64));
    if (code !== undefined)
        await fetch(
            `${astroApiUrl()}/api/v1/partners/public/codes/${encodeURIComponent(code)}/visits`,
            {
                method: 'POST',
                headers: { accept: 'application/json', ...forwardedClientIp(request.headers) },
                cache: 'no-store',
            },
        ).catch(() => undefined);
    return new NextResponse(null, { status: 204 });
}
