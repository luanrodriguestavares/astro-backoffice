import { CodeManager } from '@/components/partners/code-manager';
import { PageHeader } from '@/components/ui/page-header';
import { landingPublicUrl } from '@/lib/api/config';
import { apiFetch } from '@/lib/api/server';
import type { PartnerCode, PartnerOverview } from '@/lib/partners/types';

export const metadata = { title: 'Links e códigos' };

export default async function PartnerLinksPage() {
    const [codes, overview] = await Promise.all([
        apiFetch<PartnerCode[]>('/api/v1/partners/me/codes'),
        apiFetch<PartnerOverview>('/api/v1/partners/me/overview'),
    ]);
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Links e códigos"
                description="Crie um código para cada campanha, canal ou cliente e acompanhe visitas, cadastros e conversões de cada um."
            />
            <CodeManager initial={codes} landingUrl={landingPublicUrl()} terms={overview.terms} />
        </div>
    );
}
