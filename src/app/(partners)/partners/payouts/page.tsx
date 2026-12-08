import { PayoutManager } from '@/components/partners/payout-manager';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import type { PartnerPayouts } from '@/lib/partners/types';

export const metadata = { title: 'Saques' };

export default async function PartnerPayoutsPage() {
    const payouts = await apiFetch<PartnerPayouts>('/api/v1/partners/me/payouts');
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Saques"
                description="Peça o saque do saldo liberado. A equipe Astro paga por Pix na chave cadastrada e anexa o comprovante aqui."
            />
            <PayoutManager initial={payouts} />
        </div>
    );
}
