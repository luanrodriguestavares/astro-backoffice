'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { AdminEmpty } from '@/components/platform-admin/admin-ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TableActionButton } from '@/components/ui/table-action-button';

type Stage = 'novo' | 'conversando' | 'demo' | 'integrando' | 'cliente' | 'perdido';

const STAGES: {
    value: Stage;
    label: string;
    help: string;
    tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}[] = [
    {
        value: 'novo',
        label: 'Novo contato',
        help: 'Achei a pessoa, ainda não falei.',
        tone: 'neutral',
    },
    {
        value: 'conversando',
        label: 'Conversando',
        help: 'Primeira mensagem enviada e respondida.',
        tone: 'info',
    },
    {
        value: 'demo',
        label: 'Viu a demonstração',
        help: 'Abriu o checkout de demonstração.',
        tone: 'info',
    },
    {
        value: 'integrando',
        label: 'Integrando',
        help: 'Aceitou a oferta e estou integrando.',
        tone: 'warning',
    },
    {
        value: 'cliente',
        label: 'Cliente 🎉',
        help: 'Fez a primeira venda pelo Astro.',
        tone: 'success',
    },
    {
        value: 'perdido',
        label: 'Não rolou',
        help: 'Sem interesse ou sumiu. Fica o registro.',
        tone: 'danger',
    },
];

const CHANNELS = [
    { value: 'linkedin', label: 'LinkedIn' },
    { value: 'whatsapp', label: 'WhatsApp' },
    { value: 'discord', label: 'Discord' },
    { value: 'email', label: 'E-mail' },
    { value: 'referral', label: 'Indicação' },
    { value: 'other', label: 'Outro' },
];

const stageBadgeClass: Record<Stage, string> = {
    novo: 'bg-slate-500/10 text-slate-600',
    conversando: 'bg-sky-500/10 text-sky-700',
    demo: 'bg-indigo-500/10 text-indigo-700',
    integrando: 'bg-amber-500/15 text-amber-700',
    cliente: 'bg-emerald-500/15 text-emerald-700',
    perdido: 'bg-rose-500/10 text-rose-700',
};

function StageBadge({ stage }: { stage: Stage }) {
    return (
        <span
            className={`inline-flex min-h-6 items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${stageBadgeClass[stage]}`}
        >
            {STAGES.find((item) => item.value === stage)?.label ?? stage}
        </span>
    );
}

interface Contact {
    id: string;
    publicId: string;
    name: string;
    handle: string | null;
    channel: string;
    stage: Stage;
    stageLabel: string;
    productNote: string | null;
    notes: string | null;
    nextTouchAt: string | null;
    lastTouchAt: string | null;
    updatedAt: string;
}

interface Template {
    id: string;
    publicId: string;
    name: string;
    channel: string;
    touch: 'd0' | 'd3' | 'd7' | 'd14';
    touchLabel: string;
    body: string;
    updatedAt: string;
}

interface Overview {
    dueToday: Contact[];
    contacts: Contact[];
    templates: Template[];
    metrics: { total: number; byStage: Record<Stage, number>; dueTodayCount: number };
}

function fill(template: string, contact: Contact | null): string {
    const name = contact?.name.split(' ')[0] ?? 'nome';
    return template
        .replaceAll('{{nome}}', name)
        .replaceAll('{{produto}}', contact?.productNote ?? 'seu produto');
}

export function ProspectingManager() {
    const router = useRouter();
    const [data, setData] = useState<Overview | null>(null);
    const [pending, setPending] = useState(false);
    const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
    const [tab, setTab] = useState<'fila' | 'contatos' | 'mensagens'>('fila');
    const [newContact, setNewContact] = useState({
        name: '',
        handle: '',
        channel: 'linkedin',
        productNote: '',
    });
    const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
    const [templatePreview, setTemplatePreview] = useState<string>('');
    const [copied, setCopied] = useState<string | null>(null);

    const load = useCallback(async (): Promise<Overview | null> => {
        const response = await fetch('/api/platform-admin/prospecting/overview');
        if (!response.ok) return null;
        let payload = (await response.json()) as { data: Overview };
        if (payload.data.templates.length === 0) {
            await fetch('/api/platform-admin/prospecting/templates/seed', { method: 'POST' });
            const retry = await fetch('/api/platform-admin/prospecting/overview');
            if (retry.ok) payload = (await retry.json()) as { data: Overview };
        }
        return payload.data;
    }, []);

    useEffect(() => {
        let active = true;
        void load().then((overview) => {
            if (!active || overview === null) return;
            setData(overview);
            setSelectedTemplate(overview.templates[0] ?? null);
        });
        return () => {
            active = false;
        };
    }, [load]);

    async function mutate(path: string, method: string, body?: unknown) {
        setPending(true);
        setNotice(null);
        try {
            const response = await fetch(`/api/platform-admin/prospecting${path}`, {
                method,
                ...(body === undefined ? {} : { body: JSON.stringify(body) }),
                headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
            });
            const payload = (await response.json()) as { detail?: string };
            if (!response.ok) {
                setNotice({
                    tone: 'error',
                    text: payload.detail ?? 'Não foi possível concluir a ação.',
                });
                return false;
            }
            const overview = await load();
            if (overview !== null) {
                setData(overview);
                setSelectedTemplate((current) => current ?? overview.templates[0] ?? null);
            }
            router.refresh();
            return true;
        } finally {
            setPending(false);
        }
    }

    async function copyTemplate(template: Template, contact: Contact | null) {
        const text = fill(template.body, contact);
        try {
            await navigator.clipboard.writeText(text);
            setCopied(`${template.id}:${contact?.id ?? 'nada'}`);
            window.setTimeout(() => setCopied(null), 2000);
        } catch {
            setNotice({
                tone: 'error',
                text: 'Não consegui copiar. Selecione o texto manualmente.',
            });
        }
    }

    if (data === null) {
        return (
            <div className="flex items-center gap-3 p-8 text-sm text-muted-foreground">
                <span className="loader" /> Carregando sua lista…
            </div>
        );
    }

    const stageLabel = (stage: Stage) =>
        STAGES.find((item) => item.value === stage)?.label ?? stage;
    const dueIds = new Set(data.dueToday.map((contact) => contact.id));

    return (
        <div className="space-y-6">
            {notice !== null && (
                <div
                    className={`rounded-md border px-4 py-3 text-sm ${
                        notice.tone === 'success'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700'
                            : 'border-red-500/30 bg-red-500/10 text-red-700'
                    }`}
                >
                    {notice.text}
                </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                    {
                        label: 'Falar hoje',
                        value: data.metrics.dueTodayCount,
                        dot: 'bg-amber-500',
                    },
                    {
                        label: 'Conversando',
                        value: data.metrics.byStage.conversando + data.metrics.byStage.demo,
                        dot: 'bg-sky-500',
                    },
                    {
                        label: 'Integrando',
                        value: data.metrics.byStage.integrando,
                        dot: 'bg-violet-500',
                    },
                    {
                        label: 'Clientes',
                        value: data.metrics.byStage.cliente,
                        dot: 'bg-emerald-500',
                    },
                ].map((card) => (
                    <div key={card.label} className="rounded-xl border bg-surface/60 p-4">
                        <div className="flex items-center gap-2">
                            <span className={`size-1.5 rounded-full ${card.dot}`} />
                            <p className="text-xs text-muted-foreground">{card.label}</p>
                        </div>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">{card.value}</p>
                    </div>
                ))}
            </div>

            <div className="flex gap-2">
                {(['fila', 'contatos', 'mensagens'] as const).map((item) => (
                    <Button
                        key={item}
                        variant={tab === item ? 'primary' : 'secondary'}
                        onClick={() => setTab(item)}
                    >
                        {item === 'fila'
                            ? `Fila de hoje (${data.metrics.dueTodayCount})`
                            : item === 'contatos'
                              ? `Contatos (${data.contacts.length})`
                              : `Mensagens prontas (${data.templates.length})`}
                    </Button>
                ))}
            </div>

            {tab === 'fila' && (
                <section className="space-y-3">
                    {data.dueToday.length === 0 ? (
                        <AdminEmpty
                            title="Nada para hoje 🎉"
                            description="Todo mundo da lista já recebeu um toque. Adicione novos contatos para manter o ritmo."
                        />
                    ) : (
                        data.dueToday.map((contact) => (
                            <div key={contact.id} className="rounded-lg border p-4 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium">{contact.name}</span>
                                    <span className="inline-flex min-h-6 items-center rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold">
                                        {stageLabel(contact.stage)}
                                    </span>
                                    {contact.handle !== null && (
                                        <span className="text-xs text-muted-foreground">
                                            {contact.handle}
                                        </span>
                                    )}
                                </div>
                                {contact.productNote !== null && (
                                    <p className="text-sm text-muted-foreground">
                                        Produto: {contact.productNote}
                                    </p>
                                )}
                                <div className="flex flex-wrap gap-2 pt-1">
                                    {data.templates.map((template) => (
                                        <TableActionButton
                                            key={template.id}
                                            label={
                                                copied === `${template.id}:${contact.id}`
                                                    ? 'Copiado!'
                                                    : `Copiar: ${template.touchLabel}`
                                            }
                                            icon={
                                                copied === `${template.id}:${contact.id}`
                                                    ? 'check'
                                                    : 'copy'
                                            }
                                            onClick={() => void copyTemplate(template, contact)}
                                        />
                                    ))}
                                    <TableActionButton
                                        label="Já falei com ele(a)"
                                        icon="check"
                                        onClick={async () => {
                                            const ok = await mutate(
                                                `/contacts/${contact.id}`,
                                                'PATCH',
                                                {
                                                    touchNow: true,
                                                    stage:
                                                        contact.stage === 'novo'
                                                            ? 'conversando'
                                                            : contact.stage,
                                                },
                                            );
                                            if (ok)
                                                setNotice({
                                                    tone: 'success',
                                                    text: `Toque registrado em ${contact.name}. Defina a próxima data no card dele, na aba Contatos.`,
                                                });
                                        }}
                                    />
                                </div>
                            </div>
                        ))
                    )}
                </section>
            )}

            {tab === 'contatos' && (
                <section className="space-y-4">
                    <form
                        className="rounded-lg border p-4 grid gap-3 sm:grid-cols-[1.2fr_1.4fr_0.8fr_auto] items-end"
                        onSubmit={async (event) => {
                            event.preventDefault();
                            const ok = await mutate('/contacts', 'POST', {
                                name: newContact.name,
                                handle: newContact.handle || undefined,
                                channel: newContact.channel,
                                productNote: newContact.productNote || undefined,
                                stage: 'novo',
                            });
                            if (ok) {
                                setNotice({
                                    tone: 'success',
                                    text: `${newContact.name} adicionado à lista.`,
                                });
                                setNewContact({
                                    name: '',
                                    handle: '',
                                    channel: 'linkedin',
                                    productNote: '',
                                });
                            }
                        }}
                    >
                        <label className="text-xs font-medium">
                            Nome
                            <input
                                required
                                className="mt-1 h-[38px] w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                                value={newContact.name}
                                onChange={(event) =>
                                    setNewContact({ ...newContact, name: event.target.value })
                                }
                                placeholder="Nome da pessoa"
                            />
                        </label>
                        <label className="text-xs font-medium">
                            Onde encontrar (link ou @)
                            <input
                                className="mt-1 h-[38px] w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                                value={newContact.handle}
                                onChange={(event) =>
                                    setNewContact({ ...newContact, handle: event.target.value })
                                }
                                placeholder="linkedin.com/in/…"
                            />
                        </label>
                        <label className="text-xs font-medium">
                            Canal
                            <select
                                className="mt-1 h-[38px] w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                                value={newContact.channel}
                                onChange={(event) =>
                                    setNewContact({ ...newContact, channel: event.target.value })
                                }
                            >
                                {CHANNELS.map((channel) => (
                                    <option key={channel.value} value={channel.value}>
                                        {channel.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <Button variant="primary" className="h-[38px]" disabled={pending}>
                            Adicionar
                        </Button>
                    </form>

                    <div className="space-y-3">
                        {data.contacts.map((contact) => (
                            <div
                                key={contact.id}
                                className={`rounded-lg border p-4 space-y-2 ${
                                    dueIds.has(contact.id) ? 'border-amber-500/50' : ''
                                }`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-medium">{contact.name}</span>
                                        <StageBadge stage={contact.stage} />
                                        {dueIds.has(contact.id) && (
                                            <span className="inline-flex min-h-6 items-center rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                                                Falar hoje
                                            </span>
                                        )}
                                    </div>
                                    <TableActionButton
                                        label="Remover"
                                        icon="trash"
                                        onClick={async () => {
                                            if (
                                                !window.confirm(`Remover ${contact.name} da lista?`)
                                            )
                                                return;
                                            await mutate(`/contacts/${contact.id}`, 'DELETE');
                                        }}
                                    />
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-sm">
                                    <select
                                        aria-label={`Etapa de ${contact.name}`}
                                        className="rounded-md border bg-transparent px-2 py-1.5 text-xs"
                                        value={contact.stage}
                                        onChange={async (event) => {
                                            await mutate(`/contacts/${contact.id}`, 'PATCH', {
                                                stage: event.target.value,
                                            });
                                        }}
                                    >
                                        {STAGES.map((stage) => (
                                            <option key={stage.value} value={stage.value}>
                                                {stage.label}
                                            </option>
                                        ))}
                                    </select>
                                    <label className="text-xs text-muted-foreground">
                                        Próximo toque:
                                        <input
                                            type="date"
                                            className="ml-2 rounded-md border bg-transparent px-2 py-1.5 text-xs"
                                            value={
                                                contact.nextTouchAt === null
                                                    ? ''
                                                    : contact.nextTouchAt.slice(0, 10)
                                            }
                                            onChange={async (event) => {
                                                await mutate(`/contacts/${contact.id}`, 'PATCH', {
                                                    nextTouchAt: event.target.value
                                                        ? new Date(
                                                              `${event.target.value}T12:00:00Z`,
                                                          ).toISOString()
                                                        : null,
                                                });
                                            }}
                                        />
                                    </label>
                                </div>
                                {STAGES.find((stage) => stage.value === contact.stage)?.help && (
                                    <p className="text-xs text-muted-foreground">
                                        {
                                            STAGES.find((stage) => stage.value === contact.stage)
                                                ?.help
                                        }
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {tab === 'mensagens' && (
                <section className="grid gap-4 lg:grid-cols-[280px_1fr]">
                    <div className="space-y-2">
                        {data.templates.map((template) => (
                            <button
                                key={template.id}
                                type="button"
                                className={`w-full rounded-lg border p-3 text-left text-sm ${
                                    selectedTemplate?.id === template.id
                                        ? 'border-indigo-500 bg-indigo-500/5'
                                        : ''
                                }`}
                                onClick={() => {
                                    setSelectedTemplate(template);
                                    setTemplatePreview('');
                                }}
                            >
                                <span className="block font-medium">{template.name}</span>
                                <span className="text-xs text-muted-foreground">
                                    {template.touchLabel}
                                </span>
                            </button>
                        ))}
                    </div>
                    {selectedTemplate !== null && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="font-medium">{selectedTemplate.name}</h3>
                                <Button
                                    variant="secondary"
                                    onClick={() => void copyTemplate(selectedTemplate, null)}
                                >
                                    <Icon
                                        name={
                                            copied === `${selectedTemplate.id}:nada`
                                                ? 'check'
                                                : 'copy'
                                        }
                                    />
                                    {copied === `${selectedTemplate.id}:nada'`
                                        ? 'Copiado!'
                                        : 'Copiar mensagem'}
                                </Button>
                            </div>
                            <textarea
                                className="min-h-48 w-full rounded-lg border bg-transparent p-4 text-sm"
                                value={templatePreview || selectedTemplate.body}
                                onChange={(event) => setTemplatePreview(event.target.value)}
                            />
                            <p className="text-xs text-muted-foreground">
                                Variáveis: {'{{nome}}'} vira o primeiro nome do contato quando você
                                copia na aba Fila. Edite o texto acima antes de copiar, se quiser.
                            </p>
                            <Button
                                variant="secondary"
                                disabled={pending}
                                onClick={async () => {
                                    const ok = await mutate(
                                        `/templates/${selectedTemplate.id}`,
                                        'PATCH',
                                        { body: templatePreview || selectedTemplate.body },
                                    );
                                    if (ok)
                                        setNotice({
                                            tone: 'success',
                                            text: 'Mensagem salva.',
                                        });
                                }}
                            >
                                Salvar alterações
                            </Button>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
