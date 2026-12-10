import { AgentConsent } from '@/components/developer/agent-consent';
import { apiFetch } from '@/lib/api/server';

type AuthorizationQuery = {
    client_id?: string;
    redirect_uri?: string;
    response_type?: string;
    code_challenge?: string;
    code_challenge_method?: string;
    resource?: string;
    scope?: string;
    state?: string;
};

export default async function AgentAuthorizationPage({
    searchParams,
}: {
    searchParams: Promise<AuthorizationQuery>;
}) {
    const query = await searchParams;
    const authorization = requiredAuthorization(query);
    const search = new URLSearchParams(authorization);
    const context = await apiFetch<{ clientName: string; scopes: string[] }>(
        `/api/v1/agent-connections/authorization-context?${search.toString()}`,
    );
    return (
        <AgentConsent
            clientName={context.clientName}
            scopes={context.scopes}
            authorization={authorization}
        />
    );
}

function requiredAuthorization(query: AuthorizationQuery): Record<string, string> {
    const required = [
        'client_id',
        'redirect_uri',
        'response_type',
        'code_challenge',
        'code_challenge_method',
        'resource',
        'scope',
    ] as const;
    const result: Record<string, string> = {};
    for (const key of required) {
        const value = query[key];
        if (!value) throw new Error(`Parâmetro OAuth ausente: ${key}`);
        result[key] = value;
    }
    if (query.state) result.state = query.state;
    return result;
}
