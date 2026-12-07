'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { AdminEmpty, AdminMetric } from '@/components/platform-admin/admin-ui';
import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalFooter, ModalHeader } from '@/components/ui/modal';
import { TableActionButton } from '@/components/ui/table-action-button';
import { showToast } from '@/components/ui/toast';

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

const toneClass: Record<(typeof STAGES)[number]['tone'], string> = {
    neutral: 'bg-surface-muted text-muted',
    info: 'bg-brand-soft text-brand-strong',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    danger: 'bg-danger/10 text-danger',
};

function StageBadge({ stage }: { stage: Stage }) {
    const item = STAGES.find((entry) => entry.value === stage);
    return (
        <span
            className={`inline-flex min-h-6 items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${toneClass[item?.tone ?? 'neutral']}`}
        >
            {item?.label ?? stage}
        </span>
    );
}

const inputClass =
    'h-11 w-full rounded-xl border border-border bg-[var(--control-bg)] px-3.5 text-[13px] font-normal outline-none transition placeholder:text-muted focus:border-brand/70 focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--brand)_14%,transparent)]';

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
    const [loadFailed, setLoadFailed] = useState(false);
    const [pending, setPending] = useState(false);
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
    const [removing, setRemoving] = useState<Contact | null>(null);
    const closeRemoval = useCallback(() => setRemoving(null), []);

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
            if (!active) return;
            if (overview === null) {
                setLoadFailed(true);
                return;
            }
            setData(overview);
            setSelectedTemplate(overview.templates[0] ?? null);
        });
        return () => {
            active = false;
        };
    }, [load]);

    async function mutate(path: string, method: string, body?: unknown) {
        setPending(true);
        try {
            const response = await fetch(`/api/platform-admin/prospecting${path}`, {
                method,
                ...(body === undefined ? {} : { body: JSON.stringify(body) }),
                headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
            });
            const payload = (await response.json().catch(() => ({}))) as { detail?: string };
            if (!response.ok) {
                showToast({
                    tone: 'error',
                    description: payload.detail ?? 'Não foi possível concluir a ação.',
                });
                return false;
            }
            const overview = await load();
            if (overview !== null) {
                setData(overview);
                setSelectedTemplate(
                    (current) =>
                        overview.templates.find((template) => template.id === current?.id) ??
                        overview.templates[0] ??
                        null,
                );
            }
            router.refresh();
            return true;
        } finally {
            setPending(false);
        }
    }

    async function copyTemplate(template: Template, contact: Contact | null, text?: string) {
        try {
            await navigator.clipboard.writeText(text ?? fill(template.body, contact));
            setCopied(`${template.id}:${contact?.id ?? 'nada'}`);
            window.setTimeout(() => setCopied(null), 2000);
        } catch {
            showToast({
                tone: 'error',
                description: 'Não consegui copiar. Selecione o texto manualmente.',
            });
        }
    }

    if (data === null) {
        if (loadFailed)
            return (
                <section className="glass-panel rounded-[24px]">
                    <AdminEmpty
                        title="Não foi possível carregar a lista"
                        description="Recarregue a página em instantes."
                    />
                </section>
            );
        return <ProspectingSkeleton />;
    }

    const dueIds = new Set(data.dueToday.map((contact) => contact.id));
    const editingBody = templatePreview || (selectedTemplate?.body ?? '');

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <AdminMetric
                    label="Falar hoje"
                    value={data.metrics.dueTodayCount}
                    detail="Contatos com toque previsto até hoje"
                    icon="clock"
                    tone="warning"
                />
                <AdminMetric
                    label="Conversando"
                    value={data.metrics.byStage.conversando + data.metrics.byStage.demo}
                    detail="Inclui quem viu a demonstração"
                    icon="message"
                />
                <AdminMetric
                    label="Integrando"
                    value={data.metrics.byStage.integrando}
                    detail="Aceitaram a oferta"
                    icon="bolt"
                />
                <AdminMetric
                    label="Clientes"
                    value={data.metrics.byStage.cliente}
                    detail="Primeira venda pelo Astro"
                    icon="check"
                    tone="success"
                />
            </div>

            <nav className="ui-tabs" aria-label="Seções da prospecção">
                {(
                    [
                        ['fila', 'Fila de hoje', data.metrics.dueTodayCount],
                        ['contatos', 'Contatos', data.contacts.length],
                        ['mensagens', 'Mensagens prontas', data.templates.length],
                    ] as const
                ).map(([value, label, total]) => (
                    <Button
                        key={value}
                        type="button"
                        data-active={tab === value}
                        aria-pressed={tab === value}
                        onClick={() => setTab(value)}
                        className="ui-tab flex items-center gap-2 px-4 py-3 text-[13px] font-semibold"
                    >
                        {label}
                        <span className="tabular-nums opacity-60">{total}</span>
                    </Button>
                ))}
            </nav>

            {tab === 'fila' && (
                <section className="space-y-3">
                    {data.dueToday.length === 0 ? (
                        <div className="glass-panel rounded-[24px]">
                            <AdminEmpty
                                title="Nada para hoje 🎉"
                                description="Todo mundo da lista já recebeu um toque. Adicione novos contatos para manter o ritmo."
                            />
                        </div>
                    ) : (
                        data.dueToday.map((contact) => (
                            <article
                                key={contact.id}
                                className="glass-panel space-y-3 rounded-[22px] p-5"
                            >
                                <ContactHeading contact={contact} />
                                <div className="flex flex-wrap gap-2">
                                    {data.templates.map((template) => {
                                        const done = copied === `${template.id}:${contact.id}`;
                                        return (
                                            <Button
                                                key={template.id}
                                                type="button"
                                                variant="secondary"
                                                className="!h-9 !px-3.5 !text-[12px]"
                                                onClick={() => void copyTemplate(template, contact)}
                                            >
                                                <Icon
                                                    name={done ? 'check' : 'copy'}
                                                    className="size-3.5"
                                                />
                                                {done ? 'Copiado!' : template.touchLabel}
                                            </Button>
                                        );
                                    })}
                                    <Button
                                        type="button"
                                        variant="primary"
                                        className="!h-9 !px-4 !text-[12px]"
                                        disabled={pending}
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
                                                showToast({
                                                    tone: 'success',
                                                    description: `Toque registrado em ${contact.name}. Defina a próxima data na aba Contatos.`,
                                                });
                                        }}
                                    >
                                        <Icon name="check" className="size-3.5" />
                                        Já falei
                                    </Button>
                                </div>
                            </article>
                        ))
                    )}
                </section>
            )}

            {tab === 'contatos' && (
                <section className="space-y-4">
                    <form
                        className="glass-panel grid items-end gap-3 rounded-[22px] p-5 sm:grid-cols-2 xl:grid-cols-[1.1fr_1.3fr_0.8fr_1.2fr_auto]"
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
                                showToast({
                                    tone: 'success',
                                    description: `${newContact.name} adicionado à lista.`,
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
                        <label className="block text-[12px] font-semibold">
                            Nome
                            <input
                                required
                                className={`mt-1.5 ${inputClass}`}
                                value={newContact.name}
                                onChange={(event) =>
                                    setNewContact({ ...newContact, name: event.target.value })
                                }
                                placeholder="Nome da pessoa"
                            />
                        </label>
                        <label className="block text-[12px] font-semibold">
                            Onde encontrar (link ou @)
                            <input
                                className={`mt-1.5 ${inputClass}`}
                                value={newContact.handle}
                                onChange={(event) =>
                                    setNewContact({ ...newContact, handle: event.target.value })
                                }
                                placeholder="linkedin.com/in/…"
                            />
                        </label>
                        <div className="text-[12px] font-semibold">
                            Canal
                            <div className="mt-1.5">
                                <CustomSelect
                                    name="channel"
                                    value={newContact.channel}
                                    options={CHANNELS}
                                    onValueChange={(channel) =>
                                        setNewContact({ ...newContact, channel })
                                    }
                                />
                            </div>
                        </div>
                        <label className="block text-[12px] font-semibold">
                            Produto (opcional)
                            <input
                                className={`mt-1.5 ${inputClass}`}
                                value={newContact.productNote}
                                onChange={(event) =>
                                    setNewContact({
                                        ...newContact,
                                        productNote: event.target.value,
                                    })
                                }
                                placeholder="Ex.: curso de inglês"
                            />
                        </label>
                        <Button type="submit" variant="primary" disabled={pending}>
                            <Icon name="plus" className="size-4" />
                            Adicionar
                        </Button>
                    </form>

                    {data.contacts.length === 0 ? (
                        <div className="glass-panel rounded-[24px]">
                            <AdminEmpty
                                title="Nenhum contato ainda"
                                description="Adicione a primeira pessoa no formulário acima."
                            />
                        </div>
                    ) : (
                        <div className="grid gap-3 lg:grid-cols-2">
                            {data.contacts.map((contact) => {
                                const due = dueIds.has(contact.id);
                                const help = STAGES.find(
                                    (stage) => stage.value === contact.stage,
                                )?.help;
                                return (
                                    <article
                                        key={contact.id}
                                        className={`glass-panel space-y-4 rounded-[22px] p-5 ${due ? 'ring-1 ring-warning/40' : ''}`}
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <ContactHeading contact={contact} due={due} />
                                            <TableActionButton
                                                label="Remover"
                                                icon="trash"
                                                onClick={() => setRemoving(contact)}
                                            />
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <div className="text-[12px] font-semibold">
                                                Etapa
                                                <div className="mt-1.5">
                                                    <CustomSelect
                                                        name={`stage_${contact.id}`}
                                                        value={contact.stage}
                                                        disabled={pending}
                                                        options={STAGES.map((stage) => ({
                                                            value: stage.value,
                                                            label: stage.label,
                                                        }))}
                                                        onValueChange={(stage) =>
                                                            void mutate(
                                                                `/contacts/${contact.id}`,
                                                                'PATCH',
                                                                { stage },
                                                            )
                                                        }
                                                    />
                                                </div>
                                            </div>
                                            <label className="block text-[12px] font-semibold">
                                                Próximo toque
                                                <input
                                                    type="date"
                                                    className={`mt-1.5 ${inputClass}`}
                                                    value={
                                                        contact.nextTouchAt === null
                                                            ? ''
                                                            : contact.nextTouchAt.slice(0, 10)
                                                    }
                                                    onChange={(event) =>
                                                        void mutate(
                                                            `/contacts/${contact.id}`,
                                                            'PATCH',
                                                            {
                                                                nextTouchAt: event.target.value
                                                                    ? new Date(
                                                                          `${event.target.value}T12:00:00Z`,
                                                                      ).toISOString()
                                                                    : null,
                                                            },
                                                        )
                                                    }
                                                />
                                            </label>
                                        </div>
                                        {help && <p className="text-[11px] text-muted">{help}</p>}
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {tab === 'mensagens' && (
                <section className="grid gap-4 lg:grid-cols-[300px_1fr]">
                    <div className="glass-panel space-y-1 self-start rounded-[22px] p-2">
                        {data.templates.map((template) => {
                            const active = selectedTemplate?.id === template.id;
                            return (
                                <button
                                    key={template.id}
                                    type="button"
                                    aria-pressed={active}
                                    className={`w-full rounded-xl px-3.5 py-3 text-left transition ${
                                        active
                                            ? 'bg-surface-muted text-foreground'
                                            : 'text-muted hover:bg-foreground/[0.04] hover:text-foreground'
                                    }`}
                                    onClick={() => {
                                        setSelectedTemplate(template);
                                        setTemplatePreview('');
                                    }}
                                >
                                    <span className="block text-[13px] font-semibold">
                                        {template.name}
                                    </span>
                                    <span className="mt-0.5 block text-[11px] text-muted">
                                        {template.touchLabel}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    {selectedTemplate !== null && (
                        <div className="glass-panel space-y-4 rounded-[22px] p-5 sm:p-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-[15px] font-semibold">
                                        {selectedTemplate.name}
                                    </h3>
                                    <p className="mt-0.5 text-[12px] text-muted">
                                        {selectedTemplate.touchLabel}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    className="!h-10"
                                    onClick={() =>
                                        void copyTemplate(selectedTemplate, null, editingBody)
                                    }
                                >
                                    <Icon
                                        name={
                                            copied === `${selectedTemplate.id}:nada`
                                                ? 'check'
                                                : 'copy'
                                        }
                                        className="size-4"
                                    />
                                    {copied === `${selectedTemplate.id}:nada`
                                        ? 'Copiado!'
                                        : 'Copiar mensagem'}
                                </Button>
                            </div>
                            <textarea
                                className="min-h-56 w-full resize-y rounded-2xl border border-border bg-[var(--control-bg)] p-4 text-[13px] leading-6 outline-none transition focus:border-brand/70"
                                value={editingBody}
                                onChange={(event) => setTemplatePreview(event.target.value)}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="max-w-xl text-[11px] leading-5 text-muted">
                                    Variáveis: {'{{nome}}'} vira o primeiro nome do contato e{' '}
                                    {'{{produto}}'} o produto dele quando você copia na Fila de
                                    hoje.
                                </p>
                                <Button
                                    type="button"
                                    variant="primary"
                                    className="!h-10"
                                    disabled={pending || templatePreview === ''}
                                    onClick={async () => {
                                        const ok = await mutate(
                                            `/templates/${selectedTemplate.id}`,
                                            'PATCH',
                                            { body: editingBody },
                                        );
                                        if (ok) {
                                            setTemplatePreview('');
                                            showToast({
                                                tone: 'success',
                                                description: 'Mensagem salva.',
                                            });
                                        }
                                    }}
                                >
                                    Salvar alterações
                                </Button>
                            </div>
                        </div>
                    )}
                </section>
            )}

            <Modal
                open={removing !== null}
                onClose={closeRemoval}
                labelledBy="remove-contact-title"
                maxWidth="max-w-md"
            >
                <ModalHeader
                    eyebrow="Prospecção"
                    title={`Remover ${removing?.name ?? 'contato'}?`}
                    description="O contato sai da lista e da fila. Essa ação não pode ser desfeita."
                    titleId="remove-contact-title"
                    onClose={closeRemoval}
                />
                <ModalFooter>
                    <Button type="button" variant="secondary" onClick={closeRemoval}>
                        Manter
                    </Button>
                    <Button
                        type="button"
                        variant="danger"
                        disabled={pending}
                        onClick={async () => {
                            if (removing === null) return;
                            const ok = await mutate(`/contacts/${removing.id}`, 'DELETE');
                            if (ok) setRemoving(null);
                        }}
                    >
                        Remover
                    </Button>
                </ModalFooter>
            </Modal>
        </div>
    );
}

function ContactHeading({ contact, due = false }: { contact: Contact; due?: boolean }) {
    return (
        <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-semibold">{contact.name}</span>
                <StageBadge stage={contact.stage} />
                {due && (
                    <span className="inline-flex min-h-6 items-center rounded-full bg-warning/10 px-2.5 py-0.5 text-[10px] font-semibold text-warning">
                        Falar hoje
                    </span>
                )}
            </div>
            {(contact.handle !== null || contact.productNote !== null) && (
                <p className="truncate text-[12px] text-muted">
                    {[
                        contact.handle,
                        contact.productNote === null ? null : `Produto: ${contact.productNote}`,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
            )}
        </div>
    );
}

function ProspectingSkeleton() {
    return (
        <div className="page-skeleton space-y-6" role="status" aria-label="Carregando">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="glass-panel space-y-3 rounded-[24px] p-5">
                        <span className="skeleton-block block h-3 w-20 rounded-full" />
                        <span className="skeleton-block block h-7 w-14 rounded-lg" />
                        <span className="skeleton-block block h-2.5 w-32 rounded-full" />
                    </div>
                ))}
            </div>
            <span className="skeleton-block block h-10 w-80 max-w-full rounded-xl" />
            {[0, 1, 2].map((row) => (
                <div key={row} className="glass-panel space-y-3 rounded-[22px] p-5">
                    <span className="skeleton-block block h-3.5 w-48 rounded-full" />
                    <span className="skeleton-block block h-2.5 w-64 rounded-full" />
                    <span className="skeleton-block block h-9 w-72 max-w-full rounded-full" />
                </div>
            ))}
        </div>
    );
}
