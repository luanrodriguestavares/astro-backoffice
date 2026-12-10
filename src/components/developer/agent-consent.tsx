'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';

const scopeLabels: Record<string, string> = {
    'products:read': 'Consultar produtos e planos',
    'products:write': 'Criar produtos, planos e preços',
    'checkouts:read': 'Consultar checkouts e documentos',
    'checkouts:write': 'Criar e editar CheckoutDocument',
    'checkouts:preview': 'Abrir previews do checkout',
    'assets:read': 'Consultar assets do checkout',
    'assets:write': 'Enviar assets do checkout',
    'publication_requests:write': 'Solicitar publicação para sua aprovação',
    'gateway_connections:initiate': 'Abrir a configuração segura de gateways',
    'integrations:read': 'Consultar instruções de SDK, API e webhooks',
    'sales:read': 'Ver totais agregados de vendas e assinaturas (sem dados de compradores)',
};

export function AgentConsent({
    clientName,
    scopes,
    authorization,
}: {
    clientName: string;
    scopes: string[];
    authorization: Record<string, string>;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function approve() {
        setBusy(true);
        setError(null);
        try {
            const response = await fetch('/api/agent-connections/authorize', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ authorization }),
            });
            const payload = (await response.json()) as {
                data?: { redirectUrl: string };
                detail?: string;
            };
            if (!response.ok || payload.data === undefined)
                throw new Error(payload.detail ?? 'Não foi possível autorizar o agente.');
            window.location.assign(payload.data.redirectUrl);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Não foi possível autorizar.');
            setBusy(false);
        }
    }

    function reject() {
        const redirect = new URL(authorization.redirect_uri);
        redirect.searchParams.set('error', 'access_denied');
        if (authorization.state) redirect.searchParams.set('state', authorization.state);
        window.location.assign(redirect.toString());
    }

    return (
        <main className="grid min-h-screen place-items-center bg-background px-5 py-10">
            <section className="w-full max-w-xl rounded-3xl border border-border bg-surface p-7 shadow-xl">
                <p className="text-[11px] font-bold uppercase tracking-[.16em] text-primary">
                    Conexão segura Astro
                </p>
                <h1 className="mt-3 text-2xl font-semibold text-foreground">
                    Autorizar {clientName}?
                </h1>
                <p className="mt-2 text-[12px] text-muted">
                    Retorno para{' '}
                    <span className="font-mono font-semibold text-foreground">
                        {redirectHost(authorization.redirect_uri)}
                    </span>
                    . Só autorize se reconhecer este endereço.
                </p>
                <p className="mt-2 text-[13px] leading-6 text-muted">
                    O agente atuará na organização atualmente selecionada. Você pode revogar o
                    acesso a qualquer momento no painel.
                </p>
                <ul className="mt-6 space-y-2 rounded-2xl border border-border bg-surface-muted/40 p-4">
                    {scopes.map((scope) => (
                        <li key={scope} className="text-[13px] text-foreground">
                            {scopeLabels[scope] ?? scope}
                        </li>
                    ))}
                </ul>
                <div className="mt-5 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-[12px] leading-5 text-muted">
                    Credenciais de gateway nunca são compartilhadas com o agente. A publicação
                    continua dependendo de aprovação humana no Astro.
                </div>
                {error && <p className="mt-4 text-[12px] text-red-600">{error}</p>}
                <div className="mt-7 flex justify-end gap-3">
                    <Button variant="secondary" disabled={busy} onClick={reject}>
                        Cancelar
                    </Button>
                    <Button disabled={busy} onClick={() => void approve()}>
                        {busy ? 'Conectando…' : 'Autorizar conexão'}
                    </Button>
                </div>
            </section>
        </main>
    );
}

function redirectHost(value: string): string {
    try {
        return new URL(value).host;
    } catch {
        return value;
    }
}
