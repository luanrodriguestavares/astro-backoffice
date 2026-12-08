import { CommissionStatement } from '@/components/partners/commission-statement';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import type { PartnerCommission } from '@/lib/partners/types';

export const metadata = { title: 'Comissões' };

export default async function PartnerCommissionsPage() {
    const commissions = await apiFetch<PartnerCommission[]>('/api/v1/partners/me/commissions');
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Comissões"
                description="Extrato de cada lançamento: comissões, reversões por estorno ou contestação e ajustes da equipe Astro."
            />
            <CommissionStatement items={commissions} />
        </div>
    );
}
