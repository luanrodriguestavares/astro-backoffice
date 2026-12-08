'use client';

import { useEffect } from 'react';

import { REFERRAL_COOKIE } from '@/lib/partners/format';

/** Guarda o código por 30 dias: sobrevive ao login com Google e a voltas pela landing. */
export function ReferralMemory({ code }: { code: string }) {
    useEffect(() => {
        document.cookie = `${REFERRAL_COOKIE}=${encodeURIComponent(code)}; path=/; max-age=${String(60 * 60 * 24 * 30)}; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
    }, [code]);
    return null;
}
