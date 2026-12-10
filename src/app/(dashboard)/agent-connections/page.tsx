import {
    AgentConnectionManager,
    type AgentConnectionItem,
    type AgentPublicationRequestItem,
} from '@/components/developer/agent-connection-manager';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch, AstroApiError } from '@/lib/api/server';

export default async function AgentConnectionsPage() {
    const connections = await apiFetch<AgentConnectionItem[]>('/api/v1/agent-connections');
    let publicationRequests: AgentPublicationRequestItem[] = [];
    try {
        publicationRequests = await apiFetch<AgentPublicationRequestItem[]>(
            '/api/v1/agent-publication-requests',
        );
    } catch (error) {
        if (!(error instanceof AstroApiError && error.problem.status === 403)) throw error;
    }
    return (
        <>
            <PageHeader
                eyebrow="Desenvolvedores"
                title="Agentes e publicações"
                description="Acompanhe conexões OAuth, revogue acessos e aprove operações sensíveis."
            />
            <AgentConnectionManager
                connections={connections}
                publicationRequests={publicationRequests}
            />
        </>
    );
}
