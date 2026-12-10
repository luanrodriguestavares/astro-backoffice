'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';

export type AgentConnectionItem = {
    id: string;
    clientName: string;
    scopes: string[];
    status: 'active' | 'revoked';
    lastUsedAt: string | null;
    createdAt: string;
    revokedAt: string | null;
};

export type AgentPublicationRequestItem = {
    id: string;
    checkoutId: string;
    checkoutName: string;
    clientName: string | null;
    status: 'pending' | 'approved' | 'rejected' | 'stale';
    note: string | null;
    draftRevision: string;
    createdAt: string;
    reviewedAt: string | null;
};

export function AgentConnectionManager({
    connections,
    publicationRequests,
}: {
    connections: AgentConnectionItem[];
    publicationRequests: AgentPublicationRequestItem[];
}) {
    const router = useRouter();
    const [busy, setBusy] = useState<string | null>(null);

    async function mutate(path: string, success: string) {
        setBusy(path);
        try {
            const response = await fetch(path, { method: 'POST' });
            const payload = (await response.json()) as { detail?: string };
            if (!response.ok) throw new Error(payload.detail ?? 'A operação não foi concluída.');
            showToast({ title: success, description: 'O painel foi atualizado.', tone: 'success' });
            router.refresh();
        } catch (error) {
            showToast({
                title: 'Não foi possível concluir',
                description:
                    error instanceof Error ? error.message : 'A operação não foi concluída.',
                tone: 'error',
            });
        } finally {
            setBusy(null);
        }
    }

    return (
        <div className="space-y-10">
            <section className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-5">
                    <h2 className="text-[16px] font-semibold text-foreground">
                        Agentes conectados
                    </h2>
                    <p className="mt-1 text-[12px] text-muted">
                        Revogue imediatamente acessos do Claude, Codex, Lovable ou de qualquer
                        cliente MCP que você não usa mais.
                    </p>
                </div>
                <div className="divide-y divide-border">
                    {connections.length === 0 ? (
                        <p className="py-8 text-center text-[13px] text-muted">
                            Nenhum agente conectado.
                        </p>
                    ) : (
                        connections.map((connection) => (
                            <div
                                key={connection.id}
                                className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between"
                            >
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className="font-semibold text-foreground">
                                            {connection.clientName}
                                        </p>
                                        <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">
                                            {connection.status === 'active' ? 'Ativo' : 'Revogado'}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-[11px] text-muted">
                                        {connection.scopes.join(' · ')}
                                    </p>
                                    <p className="mt-1 text-[11px] text-muted">
                                        Último uso:{' '}
                                        {connection.lastUsedAt
                                            ? new Date(connection.lastUsedAt).toLocaleString(
                                                  'pt-BR',
                                              )
                                            : 'ainda não usado'}
                                    </p>
                                </div>
                                {connection.status === 'active' && (
                                    <Button
                                        variant="secondary"
                                        disabled={busy !== null}
                                        onClick={() =>
                                            void mutate(
                                                `/api/agent-connections/${encodeURIComponent(connection.id)}/revoke`,
                                                'Conexão revogada',
                                            )
                                        }
                                    >
                                        {busy?.includes(connection.id)
                                            ? 'Revogando…'
                                            : 'Revogar acesso'}
                                    </Button>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </section>

            <section className="rounded-2xl border border-border bg-surface p-5">
                <div className="mb-5">
                    <h2 className="text-[16px] font-semibold text-foreground">
                        Solicitações de publicação
                    </h2>
                    <p className="mt-1 text-[12px] text-muted">
                        A aprovação publica somente a revisão exibida. Se a IA editar depois, a
                        solicitação se torna obsoleta.
                    </p>
                </div>
                <div className="divide-y divide-border">
                    {publicationRequests.length === 0 ? (
                        <p className="py-8 text-center text-[13px] text-muted">
                            Nenhuma solicitação.
                        </p>
                    ) : (
                        publicationRequests.map((request) => (
                            <div
                                key={request.id}
                                className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between"
                            >
                                <div>
                                    <p className="font-semibold text-foreground">
                                        {request.checkoutName}
                                    </p>
                                    <p className="mt-1 text-[11px] text-muted">
                                        {request.clientName ?? 'Agente removido'} · revisão{' '}
                                        {request.draftRevision} · {request.status}
                                    </p>
                                    <a
                                        className="mt-2 inline-block text-[12px] font-semibold text-primary hover:underline"
                                        href={`/checkouts/${encodeURIComponent(request.checkoutId)}/preview`}
                                    >
                                        Visualizar revisão atual
                                    </a>
                                </div>
                                {request.status === 'pending' && (
                                    <div className="flex gap-2">
                                        <Button
                                            variant="secondary"
                                            disabled={busy !== null}
                                            onClick={() =>
                                                void mutate(
                                                    `/api/agent-publication-requests/${encodeURIComponent(request.id)}/reject`,
                                                    'Publicação rejeitada',
                                                )
                                            }
                                        >
                                            Rejeitar
                                        </Button>
                                        <Button
                                            disabled={busy !== null}
                                            onClick={() =>
                                                void mutate(
                                                    `/api/agent-publication-requests/${encodeURIComponent(request.id)}/approve`,
                                                    'Checkout publicado',
                                                )
                                            }
                                        >
                                            Aprovar e publicar
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </section>
        </div>
    );
}
