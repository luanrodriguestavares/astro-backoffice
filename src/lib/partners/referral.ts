import type { ReferralContext } from '@/components/auth/register-form';
import { apiFetch } from '@/lib/api/server';

import { normalizeReferralCode } from './format';
import type { ReferralPreview } from './types';

/** Código presente na URL, validado na API. Não recupera atribuição persistida. */
export async function referralPreview(
    raw: string | undefined,
): Promise<ReferralContext | undefined> {
    const code = normalizeReferralCode(raw);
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
