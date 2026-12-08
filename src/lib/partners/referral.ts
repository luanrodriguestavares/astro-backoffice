import { cookies } from 'next/headers';

import type { ReferralContext } from '@/components/auth/register-form';
import { apiFetch } from '@/lib/api/server';

import { normalizeReferralCode, REFERRAL_COOKIE } from './format';
import type { ReferralPreview } from './types';

/** Código vindo da URL ou guardado desde a landing, validado na API. */
export async function referralPreview(
    raw: string | undefined,
): Promise<ReferralContext | undefined> {
    const code = normalizeReferralCode(raw ?? (await cookies()).get(REFERRAL_COOKIE)?.value);
    if (code === undefined) return undefined;
    try {
        const preview = await apiFetch<ReferralPreview>(
            `/api/v1/partners/public/codes/${encodeURIComponent(code)}`,
        );
        return preview.valid
            ? {
                  code,
                  valid: true,
                  partnerName: preview.partnerName,
                  discountBps: preview.discountBps,
                  discountMonths: preview.discountMonths,
              }
            : { code, valid: false };
    } catch {
        // API fora: o cadastro segue, e a API valida o código de novo ao criar a empresa.
        return { code, valid: true };
    }
}
