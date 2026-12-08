import { BadgeGallery } from '@/components/partners/badge-gallery';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import type { PartnerBadge } from '@/lib/partners/types';

export const metadata = { title: 'Insígnias' };

export default async function PartnerBadgesPage() {
    const data = await apiFetch<{ featured: string[]; items: PartnerBadge[] }>(
        '/api/v1/partners/me/badges',
    );
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Insígnias"
                description="Conquistas permanentes da sua trajetória no Astro Partners."
            />
            <BadgeGallery items={data.items} featured={data.featured} />
        </div>
    );
}
