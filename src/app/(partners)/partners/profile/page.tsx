import { ProfileForm } from '@/components/partners/profile-form';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import type { PartnerOverview } from '@/lib/partners/types';

export const metadata = { title: 'Meu perfil' };

export default async function PartnerProfilePage() {
    const overview = await apiFetch<PartnerOverview>('/api/v1/partners/me/overview');
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Meu perfil"
                description="Seus dados, sua chave Pix, suas condições comerciais e o que aparece na sua página pública."
            />
            <ProfileForm partner={overview.partner} terms={overview.terms} />
        </div>
    );
}
