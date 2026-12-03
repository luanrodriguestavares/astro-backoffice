import { ProspectingManager } from '@/components/platform-admin/prospecting-manager';
import { PageHeader } from '@/components/ui/page-header';

export const dynamic = 'force-dynamic';

export const metadata = {
    title: 'Prospecção — Admin Astro',
};

export default function AdminProspectingPage() {
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Aquisição"
                title="Prospecção"
                description="Seus contatos de venda em um só lugar: quem falar hoje, em que etapa cada um está e as mensagens prontas para copiar."
            />
            <ProspectingManager />
        </div>
    );
}
