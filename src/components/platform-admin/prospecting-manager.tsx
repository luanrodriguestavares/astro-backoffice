'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { AdminEmpty, AdminMetric } from '@/components/platform-admin/admin-ui';
import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { Icon, type IconName } from '@/components/ui/icon';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';

type Stage = 'novo' | 'conversando' | 'demo' | 'integrando' | 'cliente' | 'perdido';
type ConversationStatus =
    | 'a_contatar'
    | 'aguardando_resposta'
    | 'preciso_responder'
    | 'ignorado'
    | 'quer_testar'
    | 'interesse_sumiu'
    | 'sem_pendencia';

const CONVERSATION_STATUSES: {
    value: ConversationStatus;
    label: string;
    help: string;
}[] = [
    {
        value: 'a_contatar',
        label: 'Ainda não falei',
        help: 'Você ainda precisa iniciar a conversa.',
    },
    {
        value: 'aguardando_resposta',
        label: 'Aguardando resposta',
        help: 'Você mandou mensagem e agora a resposta é da outra pessoa.',
    },
    {
        value: 'preciso_responder',
        label: 'Preciso responder',
        help: 'A pessoa respondeu e a próxima ação é sua.',
    },
    {
        value: 'ignorado',
        label: 'Fui ignorado',
        help: 'Uma abordagem fria ficou sem resposta.',
    },
    {
        value: 'quer_testar',
        label: 'Quer testar',
        help: 'Demonstrou intenção de experimentar o Astro; combine o próximo passo.',
    },
    {
        value: 'interesse_sumiu',
        label: 'Demonstrou interesse e sumiu',
        help: 'Houve interesse real, mas a pessoa parou de responder.',
    },
    { value: 'sem_pendencia', label: 'Sem pendência', help: 'Nada precisa ser feito agora.' },
];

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
            className={`product-status-badge inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ${toneClass[item?.tone ?? 'neutral']}`}
        >
            <span className="size-1.5 rounded-full bg-current opacity-65" />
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
    conversationStatus: ConversationStatus;
    conversationStatusLabel: string;
    productNote: string | null;
    notes: string | null;
    nextTouchAt: string | null;
    lastTouchAt: string | null;
    createdAt: string;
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
    metrics: {
        total: number;
        byStage: Record<Stage, number>;
        dueTodayCount: number;
        waitingReplyCount: number;
        needsReplyCount: number;
        ignoredCount: number;
        wantsToTestCount: number;
        warmLeadGoneCount: number;
    };
}

function fill(template: string, contact: Contact | null): string {
    const name = contact?.name.split(' ')[0] ?? 'nome';
    return template
        .replaceAll('{{nome}}', name)
        .replaceAll('{{produto}}', contact?.productNote ?? 'seu produto');
}

type Filter =
    'all' | 'due' | 'waiting' | 'needs_reply' | 'ignored' | 'wants_test' | 'warm_gone' | 'open';

interface ContactDraft {
    name: string;
    handle: string;
    channel: string;
    stage: Stage;
    conversationStatus: ConversationStatus;
    productNote: string;
    nextTouchAt: string;
    notes: string;
}

const emptyDraft: ContactDraft = {
    name: '',
    handle: '',
    channel: 'linkedin',
    stage: 'novo',
    conversationStatus: 'a_contatar',
    productNote: '',
    nextTouchAt: '',
    notes: '',
};

export function ProspectingManager() {
    const router = useRouter();
    const [data, setData] = useState<Overview | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [pending, setPending] = useState(false);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [editing, setEditing] = useState<Contact | 'new' | null>(null);
    const [removing, setRemoving] = useState<Contact[] | null>(null);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [messaging, setMessaging] = useState<Contact | null>(null);
    const [templatesOpen, setTemplatesOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [createdFrom, setCreatedFrom] = useState('');
    const [createdTo, setCreatedTo] = useState('');
    const [touchFrom, setTouchFrom] = useState('');
    const [touchTo, setTouchTo] = useState('');
    const [touchDateField, setTouchDateField] = useState<'last' | 'next'>('last');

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
            if (overview === null) setLoadFailed(true);
            else setData(overview);
        });
        return () => {
            active = false;
        };
    }, [load]);

    const mutate = useCallback(
        async (path: string, method: string, body?: unknown) => {
            setPending(true);
            try {
                const response = await fetch(`/api/platform-admin/prospecting${path}`, {
                    method,
                    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
                    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
                });
                const payload = (await response.json().catch(() => ({}))) as {
                    data?: unknown;
                    detail?: string;
                };
                if (!response.ok) {
                    showToast({
                        tone: 'error',
                        description: payload.detail ?? 'Não foi possível concluir a ação.',
                    });
                    return false;
                }
                const overview = await load();
                if (overview !== null) setData(overview);
                router.refresh();
                return payload.data ?? true;
            } finally {
                setPending(false);
            }
        },
        [load, router],
    );

    /** Aplica a mesma ação a vários contatos e recarrega a lista uma vez só. */
    const batch = useCallback(
        async (ids: string[], method: 'PATCH' | 'DELETE', body?: unknown) => {
            setPending(true);
            try {
                const results = await Promise.all(
                    ids.map((id) =>
                        fetch(`/api/platform-admin/prospecting/contacts/${id}`, {
                            method,
                            ...(body === undefined
                                ? {}
                                : {
                                      body: JSON.stringify(body),
                                      headers: { 'Content-Type': 'application/json' },
                                  }),
                        }).then(
                            (response) => response.ok,
                            () => false,
                        ),
                    ),
                );
                const overview = await load();
                if (overview !== null) setData(overview);
                router.refresh();
                const failed = results.filter((ok) => !ok).length;
                if (failed > 0)
                    showToast({
                        tone: 'error',
                        description: `${failed} de ${ids.length} contatos não foram atualizados.`,
                    });
                return failed === 0;
            } finally {
                setPending(false);
            }
        },
        [load, router],
    );

    const dueIds = useMemo(
        () => new Set(data?.dueToday.map((contact) => contact.id) ?? []),
        [data],
    );
    const visible = useMemo(() => {
        const needle = normalize(query.trim());
        return (data?.contacts ?? []).filter((contact) => {
            if (filter === 'due' && !dueIds.has(contact.id)) return false;
            if (filter === 'open' && ['cliente', 'perdido'].includes(contact.stage)) return false;
            if (filter === 'waiting' && contact.conversationStatus !== 'aguardando_resposta')
                return false;
            if (filter === 'needs_reply' && contact.conversationStatus !== 'preciso_responder')
                return false;
            if (filter === 'ignored' && contact.conversationStatus !== 'ignorado') return false;
            if (filter === 'wants_test' && contact.conversationStatus !== 'quer_testar')
                return false;
            if (filter === 'warm_gone' && contact.conversationStatus !== 'interesse_sumiu')
                return false;
            if (!dateInRange(contact.createdAt, createdFrom, createdTo)) return false;
            const touchDate = touchDateField === 'last' ? contact.lastTouchAt : contact.nextTouchAt;
            if (!dateInRange(touchDate, touchFrom, touchTo)) return false;
            if (needle === '') return true;
            return normalize(
                [
                    contact.name,
                    contact.handle,
                    contact.productNote,
                    contact.notes,
                    contact.stageLabel,
                    contact.conversationStatusLabel,
                    channelLabel(contact.channel),
                ]
                    .filter(Boolean)
                    .join(' '),
            ).includes(needle);
        });
    }, [createdFrom, createdTo, data, dueIds, filter, query, touchDateField, touchFrom, touchTo]);
    const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
    // Seleção vale só para contatos que ainda existem na lista filtrada.
    const selectedIds = visible.filter((contact) => selected.has(contact.id)).map((c) => c.id);
    const currentPage = Math.min(page, pageCount);
    const paged = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    if (data === null) {
        if (loadFailed)
            return (
                <section className="glass-panel rounded-[28px]">
                    <AdminEmpty
                        title="Não foi possível carregar a lista"
                        description="Recarregue a página em instantes."
                    />
                </section>
            );
        return <ProspectingSkeleton />;
    }

    const pageIds = paged.map((contact) => contact.id);
    const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
    function toggle(id: string) {
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }
    function togglePage() {
        setSelected((current) => {
            const next = new Set(current);
            for (const id of pageIds) {
                if (allPageSelected) next.delete(id);
                else next.add(id);
            }
            return next;
        });
    }
    async function bulkUpdate(body: Record<string, unknown>, message: string) {
        const count = selectedIds.length;
        if (await batch(selectedIds, 'PATCH', body))
            showToast({
                tone: 'success',
                description: `${message} em ${count} ${count === 1 ? 'contato' : 'contatos'}.`,
            });
    }

    async function registerTouch(contact: Contact, nextTouchDate?: string) {
        const defaultReminder = dateAfterDays(3);
        const ok = await mutate(`/contacts/${contact.id}`, 'PATCH', {
            touchNow: true,
            stage: contact.stage === 'novo' ? 'conversando' : contact.stage,
            conversationStatus: 'aguardando_resposta',
            nextTouchAt: new Date(`${nextTouchDate ?? defaultReminder}T12:00:00Z`).toISOString(),
        });
        if (ok)
            showToast({
                tone: 'success',
                description: `Toque registrado em ${contact.name}.`,
            });
        return ok;
    }

    function exportContacts(contacts: Contact[]) {
        const exportedAt = new Date();
        const contents = JSON.stringify(
            {
                schemaVersion: 1,
                exportedAt: exportedAt.toISOString(),
                count: contacts.length,
                contacts,
            },
            null,
            2,
        );
        const url = URL.createObjectURL(
            new Blob([contents], { type: 'application/json;charset=utf-8' }),
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = `astro-prospeccao-${exportedAt.toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast({
            tone: 'success',
            description: `${contacts.length} ${contacts.length === 1 ? 'contato exportado' : 'contatos exportados'} em JSON.`,
        });
    }

    return (
        <>
            <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-3 2xl:grid-cols-6">
                <AdminMetric
                    label="Falar hoje"
                    value={data.metrics.dueTodayCount}
                    detail="Contatos com toque previsto até hoje"
                    icon="clock"
                    tone="warning"
                />
                <AdminMetric
                    label="Quer testar"
                    value={data.metrics.wantsToTestCount}
                    detail="Leads prontos para experimentar"
                    icon="play"
                    tone="success"
                />
                <AdminMetric
                    label="Aguardando resposta"
                    value={data.metrics.waitingReplyCount}
                    detail="Mensagem enviada; a vez é deles"
                    icon="message"
                />
                <AdminMetric
                    label="Preciso responder"
                    value={data.metrics.needsReplyCount}
                    detail="Conversas que dependem de você"
                    icon="bell"
                    tone="warning"
                />
                <AdminMetric
                    label="Interesse e sumiu"
                    value={data.metrics.warmLeadGoneCount}
                    detail="Leads quentes que pararam de responder"
                    icon="alert"
                    tone="warning"
                />
                <AdminMetric
                    label="Fui ignorado"
                    value={data.metrics.ignoredCount}
                    detail="Sem resposta após a mensagem"
                    icon="alert"
                />
            </div>

            <section className="glass-panel mb-4 flex flex-col gap-3 rounded-[22px] p-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                    <label className="product-search filter-control ui-control-frame flex h-11 min-w-0 flex-1 items-center gap-2 px-3.5 sm:max-w-[310px]">
                        <Icon name="search" className="size-3.5 shrink-0 text-muted" />
                        <input
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setPage(1);
                            }}
                            placeholder="Buscar nome, descrição, status..."
                            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted"
                        />
                        {query && (
                            <Button
                                type="button"
                                aria-label="Limpar busca"
                                onClick={() => {
                                    setQuery('');
                                    setPage(1);
                                }}
                                className="text-muted transition hover:text-foreground"
                            >
                                <Icon name="close" className="size-3" />
                            </Button>
                        )}
                    </label>
                    <div className="product-filter-tabs ui-tabs">
                        {(
                            [
                                ['all', 'Todos'],
                                ['due', `Falar hoje (${data.metrics.dueTodayCount})`],
                                ['needs_reply', `Responder (${data.metrics.needsReplyCount})`],
                                ['wants_test', `Quer testar (${data.metrics.wantsToTestCount})`],
                                ['waiting', `Aguardando (${data.metrics.waitingReplyCount})`],
                                [
                                    'warm_gone',
                                    `Interesse e sumiu (${data.metrics.warmLeadGoneCount})`,
                                ],
                                ['ignored', `Ignorados (${data.metrics.ignoredCount})`],
                                ['open', 'Em andamento'],
                            ] as const
                        ).map(([value, label]) => (
                            <Button
                                key={value}
                                type="button"
                                onClick={() => {
                                    setFilter(value);
                                    setPage(1);
                                }}
                                data-active={filter === value}
                                aria-pressed={filter === value}
                                className="ui-tab px-3 py-1.5 text-[12px] font-semibold"
                            >
                                {label}
                            </Button>
                        ))}
                    </div>
                    <div className="w-40">
                        <CustomSelect
                            name="prospecting-page-size"
                            value={String(pageSize)}
                            onValueChange={(value) => {
                                setPageSize(Number(value));
                                setPage(1);
                            }}
                            options={[10, 20, 50, 100].map((value) => ({
                                value: String(value),
                                label: `${value} por página`,
                            }))}
                        />
                    </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setImportOpen(true)}
                        className="!h-10 px-4"
                    >
                        <Icon name="file" className="size-3.5" />
                        Importar JSON
                    </Button>
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={data.contacts.length === 0}
                        onClick={() => exportContacts(data.contacts)}
                        className="!h-10 px-4"
                    >
                        <Icon name="download" className="size-3.5" />
                        Exportar JSON
                    </Button>
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setTemplatesOpen(true)}
                        className="!h-10 px-4"
                    >
                        <Icon name="message" className="size-3.5" />
                        Mensagens prontas
                    </Button>
                    <Button
                        type="button"
                        variant="primary"
                        onClick={() => setEditing('new')}
                        className="h-10 px-4"
                    >
                        <Icon name="plus" className="size-3.5" />
                        Novo contato
                    </Button>
                </div>
            </section>

            <section className="glass-panel mb-4 grid gap-3 rounded-[22px] p-3 sm:grid-cols-2 xl:grid-cols-[auto_1fr_1fr_auto_1fr_1fr_auto] xl:items-end">
                <div className="px-1 pb-1">
                    <p className="text-[12px] font-semibold">Cadastro</p>
                    <p className="mt-1 text-[11px] text-muted">Filtrar quando entrou</p>
                </div>
                <DateFilter
                    label="De"
                    value={createdFrom}
                    onChange={(value) => {
                        setCreatedFrom(value);
                        setPage(1);
                    }}
                />
                <DateFilter
                    label="Até"
                    value={createdTo}
                    onChange={(value) => {
                        setCreatedTo(value);
                        setPage(1);
                    }}
                />
                <div className="min-w-44">
                    <p className="mb-2 text-[11px] font-semibold text-muted">Data de toque</p>
                    <CustomSelect
                        name="touch-date-field"
                        value={touchDateField}
                        options={[
                            { value: 'last', label: 'Último toque' },
                            { value: 'next', label: 'Próximo toque' },
                        ]}
                        onValueChange={(value) => {
                            setTouchDateField(value as 'last' | 'next');
                            setPage(1);
                        }}
                    />
                </div>
                <DateFilter
                    label="De"
                    value={touchFrom}
                    onChange={(value) => {
                        setTouchFrom(value);
                        setPage(1);
                    }}
                />
                <DateFilter
                    label="Até"
                    value={touchTo}
                    onChange={(value) => {
                        setTouchTo(value);
                        setPage(1);
                    }}
                />
                <Button
                    type="button"
                    variant="ghost"
                    disabled={!createdFrom && !createdTo && !touchFrom && !touchTo}
                    onClick={() => {
                        setCreatedFrom('');
                        setCreatedTo('');
                        setTouchFrom('');
                        setTouchTo('');
                        setPage(1);
                    }}
                    className="!h-11 px-3 text-[12px]"
                >
                    Limpar datas
                </Button>
            </section>

            {data.contacts.length === 0 ? (
                <section className="glass-panel rounded-[28px] px-5 py-16 text-center sm:py-20">
                    <span className="product-empty-icon mx-auto grid size-12 place-items-center rounded-2xl border border-white/85 bg-brand-soft/70 text-brand">
                        <Icon name="users" className="size-5" />
                    </span>
                    <h2 className="mt-4 text-base font-semibold tracking-[-0.025em]">
                        Sua lista começa aqui
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-5 text-muted">
                        Cadastre a primeira pessoa com quem vai conversar sobre o Astro.
                    </p>
                    <Button
                        type="button"
                        variant="primary"
                        onClick={() => setEditing('new')}
                        className="mt-5"
                    >
                        <Icon name="plus" className="size-3.5" />
                        Cadastrar primeiro contato
                    </Button>
                </section>
            ) : (
                <section className="product-table glass-panel overflow-hidden rounded-[28px]">
                    {selectedIds.length > 0 ? (
                        <BulkBar
                            count={selectedIds.length}
                            pending={pending}
                            onStage={(stage) =>
                                void bulkUpdate(
                                    { stage },
                                    `Etapa "${STAGES.find((item) => item.value === stage)?.label}" aplicada`,
                                )
                            }
                            onChannel={(channel) =>
                                void bulkUpdate(
                                    { channel },
                                    `Canal ${channelLabel(channel)} aplicado`,
                                )
                            }
                            onConversationStatus={(conversationStatus) =>
                                void bulkUpdate(
                                    { conversationStatus },
                                    `Situação “${CONVERSATION_STATUSES.find((item) => item.value === conversationStatus)?.label}” aplicada`,
                                )
                            }
                            onNextTouch={(date) =>
                                void bulkUpdate(
                                    {
                                        nextTouchAt: date
                                            ? new Date(`${date}T12:00:00Z`).toISOString()
                                            : null,
                                    },
                                    date ? 'Próximo toque definido' : 'Próximo toque removido',
                                )
                            }
                            onTouch={() =>
                                void bulkUpdate(
                                    {
                                        touchNow: true,
                                        conversationStatus: 'aguardando_resposta',
                                        nextTouchAt: new Date(
                                            `${dateAfterDays(3)}T12:00:00Z`,
                                        ).toISOString(),
                                    },
                                    'Envio registrado; lembrete definido para 3 dias',
                                )
                            }
                            onRemove={() =>
                                setRemoving(visible.filter((contact) => selected.has(contact.id)))
                            }
                            onClear={() => setSelected(new Set())}
                        />
                    ) : (
                        <div className="flex items-center justify-between gap-4 border-b border-white/65 px-5 py-5 sm:px-6">
                            <div>
                                <h2 className="text-sm font-semibold tracking-[-0.02em]">
                                    Contatos de prospecção
                                </h2>
                                <p className="mt-1 text-[12px] text-muted">
                                    {visible.length}{' '}
                                    {visible.length === 1
                                        ? 'contato encontrado'
                                        : 'contatos encontrados'}
                                    {' · marque vários para editar em lote'}
                                </p>
                            </div>
                        </div>
                    )}
                    {visible.length === 0 ? (
                        <div className="px-5 py-14 text-center">
                            <span className="mx-auto grid size-11 place-items-center rounded-full bg-brand-soft/75 text-brand">
                                <Icon name="search" className="size-4" />
                            </span>
                            <h3 className="mt-3 text-sm font-semibold">Nenhum resultado</h3>
                            <p className="mt-1 text-[13px] text-muted">
                                Ajuste a busca ou os filtros utilizados.
                            </p>
                            <Button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    setFilter('all');
                                    setPage(1);
                                }}
                                className="mt-4 text-[13px] font-semibold text-brand-strong hover:underline"
                            >
                                Limpar filtros
                            </Button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[980px] text-left">
                                <thead className="bg-white/24 text-[12px] uppercase tracking-[0.09em] text-muted">
                                    <tr>
                                        <th className="w-12 py-3.5 pl-6 pr-0">
                                            <input
                                                type="checkbox"
                                                aria-label="Selecionar todos desta página"
                                                checked={allPageSelected}
                                                onChange={togglePage}
                                                className="size-4 cursor-pointer accent-[var(--foreground)]"
                                            />
                                        </th>
                                        <th className="px-4 py-3.5 font-semibold">Contato</th>
                                        <th className="px-5 py-3.5 font-semibold">Canal</th>
                                        <th className="px-5 py-3.5 font-semibold">Etapa</th>
                                        <th className="px-5 py-3.5 font-semibold">
                                            Quem age agora
                                        </th>
                                        <th className="px-5 py-3.5 font-semibold">Próximo toque</th>
                                        <th className="px-5 py-3.5 font-semibold">Último toque</th>
                                        <th className="px-6 py-3.5 text-right font-semibold">
                                            Ações
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/65">
                                    {paged.map((contact) => {
                                        const due = dueIds.has(contact.id);
                                        return (
                                            <tr
                                                key={contact.id}
                                                data-selected={
                                                    selected.has(contact.id) || undefined
                                                }
                                                className={`group text-[13px] transition hover:bg-white/34 ${selected.has(contact.id) ? 'bg-brand-soft/50' : ''}`}
                                            >
                                                <td className="w-12 py-4 pl-6 pr-0">
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Selecionar ${contact.name}`}
                                                        checked={selected.has(contact.id)}
                                                        onChange={() => toggle(contact.id)}
                                                        className="size-4 cursor-pointer accent-[var(--foreground)]"
                                                    />
                                                </td>
                                                <td className="px-4 py-4">
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <span className="grid size-10 shrink-0 place-items-center rounded-[13px] border border-border bg-surface-muted text-[12px] font-semibold text-muted">
                                                            {initials(contact.name)}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <p className="max-w-[240px] truncate font-semibold text-foreground">
                                                                {contact.name}
                                                            </p>
                                                            <p className="mt-1 max-w-[240px] truncate text-[12px] text-muted">
                                                                {contact.handle ?? 'Sem link'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 text-muted">
                                                    {channelLabel(contact.channel)}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <StageBadge stage={contact.stage} />
                                                </td>
                                                <td className="w-[210px] px-5 py-4">
                                                    <CustomSelect
                                                        name={`conversation-status-${contact.id}`}
                                                        value={contact.conversationStatus}
                                                        disabled={pending}
                                                        options={CONVERSATION_STATUSES}
                                                        onValueChange={(conversationStatus) =>
                                                            void mutate(
                                                                `/contacts/${contact.id}`,
                                                                'PATCH',
                                                                { conversationStatus },
                                                            )
                                                        }
                                                    />
                                                </td>
                                                <td className="px-5 py-4 text-[12px]">
                                                    {due ? (
                                                        <span className="font-semibold text-warning">
                                                            Hoje
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted">
                                                            {shortDate(contact.nextTouchAt)}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-5 py-4 text-[12px] text-muted">
                                                    {shortDate(contact.lastTouchAt)}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <div className="inline-flex items-center gap-1 opacity-65 transition group-hover:opacity-100">
                                                        <ActionButton
                                                            label="Copiar mensagem"
                                                            icon="copy"
                                                            onClick={() => setMessaging(contact)}
                                                        />
                                                        <ActionButton
                                                            label="Registrar toque"
                                                            icon="check"
                                                            disabled={pending}
                                                            onClick={() =>
                                                                void registerTouch(contact)
                                                            }
                                                        />
                                                        <ActionButton
                                                            label="Editar contato"
                                                            icon="edit"
                                                            onClick={() => setEditing(contact)}
                                                        />
                                                        <ActionButton
                                                            label="Remover contato"
                                                            icon="trash"
                                                            danger
                                                            onClick={() => setRemoving([contact])}
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <div className="flex items-center justify-between border-t border-white/65 px-5 py-4 text-xs text-muted sm:px-6">
                        <span>
                            {visible.length} {visible.length === 1 ? 'resultado' : 'resultados'}
                        </span>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="icon"
                                aria-label="Página anterior"
                                disabled={currentPage === 1}
                                onClick={() => setPage(currentPage - 1)}
                            >
                                <Icon name="arrow-right" className="size-3.5 rotate-180" />
                            </Button>
                            <span>
                                Página {currentPage} de {pageCount}
                            </span>
                            <Button
                                variant="icon"
                                aria-label="Próxima página"
                                disabled={currentPage >= pageCount}
                                onClick={() => setPage(currentPage + 1)}
                            >
                                <Icon name="arrow-right" className="size-3.5" />
                            </Button>
                        </div>
                    </div>
                </section>
            )}

            {editing !== null && (
                <ContactModal
                    contact={editing === 'new' ? null : editing}
                    pending={pending}
                    onClose={() => !pending && setEditing(null)}
                    onSubmit={async (draft) => {
                        const payload = {
                            name: draft.name,
                            channel: draft.channel,
                            stage: draft.stage,
                            conversationStatus: draft.conversationStatus,
                            nextTouchAt: draft.nextTouchAt
                                ? new Date(`${draft.nextTouchAt}T12:00:00Z`).toISOString()
                                : null,
                        };
                        const ok =
                            editing === 'new'
                                ? await mutate('/contacts', 'POST', {
                                      ...payload,
                                      handle: draft.handle || undefined,
                                      productNote: draft.productNote || undefined,
                                      notes: draft.notes || undefined,
                                  })
                                : await mutate(`/contacts/${editing.id}`, 'PATCH', {
                                      ...payload,
                                      handle: draft.handle || null,
                                      productNote: draft.productNote || null,
                                      notes: draft.notes || null,
                                  });
                        if (ok) {
                            showToast({
                                tone: 'success',
                                description:
                                    editing === 'new'
                                        ? `${draft.name} adicionado à lista.`
                                        : 'Contato atualizado.',
                            });
                            setEditing(null);
                        }
                    }}
                />
            )}

            <Modal
                open={removing !== null}
                onClose={() => !pending && setRemoving(null)}
                labelledBy="remove-contact-title"
                maxWidth="max-w-md"
            >
                <ModalHeader
                    eyebrow="Prospecção"
                    title={
                        (removing?.length ?? 0) > 1
                            ? `Remover ${removing?.length} contatos?`
                            : 'Remover contato?'
                    }
                    titleId="remove-contact-title"
                    onClose={() => !pending && setRemoving(null)}
                />
                <ModalBody>
                    <p className="text-[13px] leading-5 text-muted">
                        <strong className="font-semibold text-foreground">
                            {removing?.length === 1
                                ? removing[0]?.name
                                : removing
                                      ?.slice(0, 3)
                                      .map((contact) => contact.name)
                                      .join(', ')}
                            {(removing?.length ?? 0) > 3 &&
                                ` e mais ${(removing?.length ?? 0) - 3}`}
                        </strong>{' '}
                        {removing?.length === 1 ? 'sai' : 'saem'} da lista e da fila. Esta ação não
                        pode ser desfeita.
                    </p>
                </ModalBody>
                <ModalFooter>
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => setRemoving(null)}
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="button"
                        variant="danger"
                        disabled={pending}
                        className="h-11 rounded-xl px-5"
                        onClick={async () => {
                            if (removing === null) return;
                            const ids = removing.map((contact) => contact.id);
                            await batch(ids, 'DELETE');
                            setSelected((current) => {
                                const next = new Set(current);
                                for (const id of ids) next.delete(id);
                                return next;
                            });
                            setRemoving(null);
                        }}
                    >
                        {pending
                            ? 'Removendo...'
                            : (removing?.length ?? 0) > 1
                              ? `Remover ${removing?.length} contatos`
                              : 'Remover contato'}
                    </Button>
                </ModalFooter>
            </Modal>

            {messaging !== null && (
                <MessageModal
                    contact={messaging}
                    templates={data.templates}
                    pending={pending}
                    onClose={() => setMessaging(null)}
                    onTouched={async (nextTouchDate) => {
                        if (await registerTouch(messaging, nextTouchDate)) setMessaging(null);
                    }}
                />
            )}

            {templatesOpen && (
                <TemplatesModal
                    templates={data.templates}
                    pending={pending}
                    onClose={() => setTemplatesOpen(false)}
                    onSave={async (id, draft) => {
                        const result = await mutate(
                            id === null ? '/templates' : `/templates/${id}`,
                            id === null ? 'POST' : 'PATCH',
                            draft,
                        );
                        if (result === false) return null;
                        showToast({
                            tone: 'success',
                            description: id === null ? 'Mensagem criada.' : 'Mensagem salva.',
                        });
                        return (result as { id?: string }).id ?? id;
                    }}
                    onRemove={async (id) => {
                        const result = await mutate(`/templates/${id}`, 'DELETE');
                        if (result !== false)
                            showToast({ tone: 'success', description: 'Mensagem excluída.' });
                        return result !== false;
                    }}
                />
            )}

            {importOpen && (
                <ImportContactsModal
                    existing={data.contacts}
                    pending={pending}
                    onClose={() => !pending && setImportOpen(false)}
                    onImport={async (contacts) => {
                        setPending(true);
                        let created = 0;
                        let failed = 0;
                        try {
                            for (let index = 0; index < contacts.length; index += 10) {
                                const group = contacts.slice(index, index + 10);
                                const results = await Promise.all(
                                    group.map((contact) =>
                                        fetch('/api/platform-admin/prospecting/contacts', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(contact),
                                        }).then(
                                            (response) => response.ok,
                                            () => false,
                                        ),
                                    ),
                                );
                                created += results.filter(Boolean).length;
                                failed += results.filter((ok) => !ok).length;
                            }
                            const overview = await load();
                            if (overview !== null) setData(overview);
                            router.refresh();
                            showToast({
                                tone: failed === 0 ? 'success' : 'error',
                                description:
                                    failed === 0
                                        ? `${created} ${created === 1 ? 'contato importado' : 'contatos importados'}.`
                                        : `${created} importados; ${failed} não puderam ser criados.`,
                            });
                            if (created > 0) setImportOpen(false);
                        } finally {
                            setPending(false);
                        }
                    }}
                />
            )}
        </>
    );
}

function BulkBar({
    count,
    pending,
    onStage,
    onChannel,
    onConversationStatus,
    onNextTouch,
    onTouch,
    onRemove,
    onClear,
}: {
    count: number;
    pending: boolean;
    onStage(stage: string): void;
    onChannel(channel: string): void;
    onConversationStatus(status: string): void;
    onNextTouch(date: string): void;
    onTouch(): void;
    onRemove(): void;
    onClear(): void;
}) {
    const [date, setDate] = useState('');
    return (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/65 px-5 py-3.5 sm:px-6">
            <div className="mr-1 inline-flex h-10 items-center gap-1 rounded-full bg-foreground pl-4 pr-1.5 text-[12px] font-semibold text-background">
                {count} {count === 1 ? 'selecionado' : 'selecionados'}
                <Button
                    type="button"
                    aria-label="Limpar seleção"
                    title="Limpar seleção"
                    onClick={onClear}
                    className="grid size-7 place-items-center rounded-full transition hover:bg-background/15"
                >
                    <Icon name="close" className="size-3" />
                </Button>
            </div>
            <div className="w-44">
                <CustomSelect
                    name="bulk-stage"
                    value=""
                    placeholder="Mudar etapa"
                    disabled={pending}
                    options={STAGES.map((stage) => ({ value: stage.value, label: stage.label }))}
                    onValueChange={onStage}
                />
            </div>
            <div className="w-40">
                <CustomSelect
                    name="bulk-channel"
                    value=""
                    placeholder="Mudar canal"
                    disabled={pending}
                    options={CHANNELS}
                    onValueChange={onChannel}
                />
            </div>
            <div className="w-52">
                <CustomSelect
                    name="bulk-conversation-status"
                    value=""
                    placeholder="Quem age agora"
                    disabled={pending}
                    options={CONVERSATION_STATUSES}
                    onValueChange={onConversationStatus}
                />
            </div>
            <div className="flex items-center gap-1.5">
                <input
                    type="date"
                    aria-label="Próximo toque"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className={`!w-40 ${inputClass}`}
                />
                <Button
                    type="button"
                    variant="secondary"
                    disabled={pending || date === ''}
                    onClick={() => onNextTouch(date)}
                    className="!h-10 !px-3.5 !text-[12px]"
                >
                    Definir data
                </Button>
            </div>
            <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={onTouch}
                className="!h-10 !px-3.5 !text-[12px]"
            >
                <Icon name="check" className="size-3.5" />
                Registrar toque
            </Button>
            <Button
                type="button"
                variant="danger"
                disabled={pending}
                onClick={onRemove}
                className="h-10 rounded-full px-3.5"
            >
                <Icon name="trash" className="size-3.5" />
                Remover
            </Button>
        </div>
    );
}

function ContactModal({
    contact,
    pending,
    onClose,
    onSubmit,
}: {
    contact: Contact | null;
    pending: boolean;
    onClose(): void;
    onSubmit(draft: ContactDraft): Promise<void>;
}) {
    const [draft, setDraft] = useState<ContactDraft>(
        contact === null
            ? emptyDraft
            : {
                  name: contact.name,
                  handle: contact.handle ?? '',
                  channel: contact.channel,
                  stage: contact.stage,
                  conversationStatus: contact.conversationStatus,
                  productNote: contact.productNote ?? '',
                  nextTouchAt: contact.nextTouchAt?.slice(0, 10) ?? '',
                  notes: contact.notes ?? '',
              },
    );
    const set = (change: Partial<ContactDraft>) =>
        setDraft((current) => ({ ...current, ...change }));
    return (
        <Modal open onClose={onClose} labelledBy="contact-modal-title">
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    void onSubmit(draft);
                }}
            >
                <ModalHeader
                    eyebrow="Prospecção"
                    title={contact === null ? 'Novo contato' : 'Editar contato'}
                    description="Registre a etapa, quem precisa agir e quando retomar a conversa."
                    titleId="contact-modal-title"
                    onClose={onClose}
                />
                <ModalBody>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-[13px] font-semibold">
                            Nome
                            <input
                                required
                                autoFocus
                                maxLength={160}
                                className={`mt-2 ${inputClass}`}
                                value={draft.name}
                                onChange={(event) => set({ name: event.target.value })}
                                placeholder="Nome da pessoa"
                            />
                        </label>
                        <label className="block text-[13px] font-semibold">
                            Onde encontrar (link ou @)
                            <input
                                maxLength={300}
                                className={`mt-2 ${inputClass}`}
                                value={draft.handle}
                                onChange={(event) => set({ handle: event.target.value })}
                                placeholder="linkedin.com/in/…"
                            />
                        </label>
                        <div className="text-[13px] font-semibold">
                            Canal
                            <div className="mt-2">
                                <CustomSelect
                                    name="contact-channel"
                                    value={draft.channel}
                                    options={CHANNELS}
                                    onValueChange={(channel) => set({ channel })}
                                />
                            </div>
                        </div>
                        <div className="text-[13px] font-semibold">
                            Etapa
                            <div className="mt-2">
                                <CustomSelect
                                    name="contact-stage"
                                    value={draft.stage}
                                    options={STAGES.map((stage) => ({
                                        value: stage.value,
                                        label: stage.label,
                                    }))}
                                    onValueChange={(stage) => set({ stage: stage as Stage })}
                                />
                            </div>
                            <p className="mt-1.5 text-[11px] font-normal text-muted">
                                {STAGES.find((stage) => stage.value === draft.stage)?.help}
                            </p>
                        </div>
                        <div className="text-[13px] font-semibold sm:col-span-2">
                            Quem precisa agir agora
                            <div className="mt-2">
                                <CustomSelect
                                    name="contact-conversation-status"
                                    value={draft.conversationStatus}
                                    options={CONVERSATION_STATUSES}
                                    onValueChange={(conversationStatus) =>
                                        set({
                                            conversationStatus:
                                                conversationStatus as ConversationStatus,
                                        })
                                    }
                                />
                            </div>
                            <p className="mt-1.5 text-[11px] font-normal text-muted">
                                {
                                    CONVERSATION_STATUSES.find(
                                        (status) => status.value === draft.conversationStatus,
                                    )?.help
                                }
                            </p>
                        </div>
                        <label className="block text-[13px] font-semibold">
                            Produto (opcional)
                            <input
                                maxLength={300}
                                className={`mt-2 ${inputClass}`}
                                value={draft.productNote}
                                onChange={(event) => set({ productNote: event.target.value })}
                                placeholder="Ex.: curso de inglês"
                            />
                        </label>
                        <label className="block text-[13px] font-semibold">
                            Próximo toque
                            <input
                                type="date"
                                className={`mt-2 ${inputClass}`}
                                value={draft.nextTouchAt}
                                onChange={(event) => set({ nextTouchAt: event.target.value })}
                            />
                        </label>
                        <label className="block text-[13px] font-semibold sm:col-span-2">
                            Anotações
                            <textarea
                                className="mt-2 min-h-24 w-full resize-none rounded-2xl border border-border bg-[var(--control-bg)] p-3.5 font-normal outline-none transition placeholder:text-muted focus:border-brand/70 focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--brand)_14%,transparent)]"
                                value={draft.notes}
                                onChange={(event) => set({ notes: event.target.value })}
                                placeholder="O que vocês conversaram, objeções, próximos passos…"
                            />
                        </label>
                    </div>
                </ModalBody>
                <ModalFooter>
                    <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>
                        Cancelar
                    </Button>
                    <Button type="submit" variant="primary" disabled={pending} className="px-6">
                        {pending
                            ? 'Salvando...'
                            : contact === null
                              ? 'Adicionar contato'
                              : 'Salvar alterações'}
                    </Button>
                </ModalFooter>
            </form>
        </Modal>
    );
}

interface ImportedContact {
    name: string;
    handle?: string;
    channel: string;
    stage: Stage;
    conversationStatus: ConversationStatus;
    productNote?: string;
    notes?: string;
    nextTouchAt?: string | null;
}

interface ImportPreview {
    contacts: ImportedContact[];
    duplicateCount: number;
    invalidCount: number;
}

function ImportContactsModal({
    existing,
    pending,
    onClose,
    onImport,
}: {
    existing: Contact[];
    pending: boolean;
    onClose(): void;
    onImport(contacts: ImportedContact[]): Promise<void>;
}) {
    const [preview, setPreview] = useState<ImportPreview | null>(null);
    const [fileName, setFileName] = useState('');
    const [error, setError] = useState('');

    return (
        <Modal open onClose={onClose} labelledBy="import-contacts-title" maxWidth="max-w-xl">
            <ModalHeader
                eyebrow="Prospecção"
                title="Importar contatos via JSON"
                description="Aceita um array de contatos ou o arquivo gerado por “Exportar JSON”."
                titleId="import-contacts-title"
                onClose={onClose}
            />
            <ModalBody className="space-y-4">
                <label className="block rounded-2xl border border-dashed border-border bg-surface-muted/45 p-5 text-center transition hover:border-brand/45">
                    <Icon name="file" className="mx-auto size-5 text-brand" />
                    <span className="mt-2 block text-[13px] font-semibold">
                        {fileName || 'Escolher arquivo JSON'}
                    </span>
                    <span className="mt-1 block text-[11px] text-muted">
                        Até 500 contatos por arquivo. Duplicados por nome e endereço são ignorados.
                    </span>
                    <input
                        type="file"
                        accept="application/json,.json"
                        className="sr-only"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            setFileName(file.name);
                            setPreview(null);
                            setError('');
                            void file
                                .text()
                                .then((contents) => {
                                    const payload: unknown = JSON.parse(contents);
                                    setPreview(parseImportedContacts(payload, existing));
                                })
                                .catch(() =>
                                    setError(
                                        'O arquivo não é um JSON válido ou não contém contatos reconhecidos.',
                                    ),
                                );
                        }}
                    />
                </label>
                {error && (
                    <p className="rounded-xl border border-danger/20 bg-danger/5 px-3.5 py-3 text-[12px] text-danger">
                        {error}
                    </p>
                )}
                {preview && (
                    <div className="grid grid-cols-3 gap-2">
                        <ImportStat
                            label="Prontos"
                            value={preview.contacts.length}
                            tone="success"
                        />
                        <ImportStat label="Duplicados" value={preview.duplicateCount} />
                        <ImportStat label="Inválidos" value={preview.invalidCount} tone="danger" />
                    </div>
                )}
                <p className="text-[11px] leading-5 text-muted">
                    Campos reconhecidos: nome, endereço/@, canal, etapa, situação, produto,
                    anotações e próximo toque. A data de cadastro será o momento da importação.
                </p>
            </ModalBody>
            <ModalFooter>
                <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>
                    Cancelar
                </Button>
                <Button
                    type="button"
                    variant="primary"
                    disabled={pending || !preview || preview.contacts.length === 0}
                    onClick={() => preview && void onImport(preview.contacts)}
                >
                    {pending ? 'Importando...' : `Importar ${preview?.contacts.length ?? 0}`}
                </Button>
            </ModalFooter>
        </Modal>
    );
}

function ImportStat({
    label,
    value,
    tone = 'neutral',
}: {
    label: string;
    value: number;
    tone?: 'neutral' | 'success' | 'danger';
}) {
    const colors = {
        neutral: 'bg-surface-muted text-foreground',
        success: 'bg-success/10 text-success',
        danger: 'bg-danger/10 text-danger',
    };
    return (
        <div className={`rounded-xl px-3 py-3 text-center ${colors[tone]}`}>
            <strong className="block text-lg">{value}</strong>
            <span className="text-[11px] font-semibold">{label}</span>
        </div>
    );
}

function MessageModal({
    contact,
    templates,
    pending,
    onClose,
    onTouched,
}: {
    contact: Contact;
    templates: Template[];
    pending: boolean;
    onClose(): void;
    onTouched(nextTouchDate: string): Promise<void>;
}) {
    const [templateId, setTemplateId] = useState(templates[0]?.id ?? '');
    const template = templates.find((item) => item.id === templateId);
    const [text, setText] = useState(template ? fill(template.body, contact) : '');
    const [copied, setCopied] = useState(false);
    const [nextTouchDate, setNextTouchDate] = useState(dateAfterDays(3));
    return (
        <Modal open onClose={onClose} labelledBy="message-modal-title">
            <ModalHeader
                eyebrow="Prospecção"
                title={`Mensagem para ${contact.name.split(' ')[0]}`}
                description="Escolha a mensagem pronta, ajuste se quiser e copie."
                titleId="message-modal-title"
                onClose={onClose}
            />
            <ModalBody className="space-y-4">
                <div className="text-[13px] font-semibold">
                    Mensagem pronta
                    <div className="mt-2">
                        <CustomSelect
                            name="message-template"
                            value={templateId}
                            options={templates.map((item) => ({
                                value: item.id,
                                label: `${item.name} · ${item.touchLabel}`,
                            }))}
                            onValueChange={(value) => {
                                setTemplateId(value);
                                const next = templates.find((item) => item.id === value);
                                setText(next ? fill(next.body, contact) : '');
                                setCopied(false);
                            }}
                        />
                    </div>
                </div>
                <textarea
                    aria-label="Texto da mensagem"
                    className="min-h-48 w-full resize-y rounded-2xl border border-border bg-[var(--control-bg)] p-4 text-[13px] leading-6 outline-none transition focus:border-brand/70"
                    value={text}
                    onChange={(event) => {
                        setText(event.target.value);
                        setCopied(false);
                    }}
                />
                <label className="block text-[13px] font-semibold">
                    Se não responder, me lembrar em
                    <input
                        type="date"
                        min={dateAfterDays(0)}
                        className={`mt-2 ${inputClass}`}
                        value={nextTouchDate}
                        onChange={(event) => setNextTouchDate(event.target.value)}
                    />
                    <span className="mt-1.5 block text-[11px] font-normal text-muted">
                        Ao registrar o envio, o contato fica como “Aguardando resposta”.
                    </span>
                </label>
            </ModalBody>
            <ModalFooter>
                <Button
                    type="button"
                    variant="secondary"
                    onClick={async () => {
                        try {
                            await navigator.clipboard.writeText(text);
                            setCopied(true);
                        } catch {
                            showToast({
                                tone: 'error',
                                description: 'Não consegui copiar. Selecione o texto manualmente.',
                            });
                        }
                    }}
                >
                    <Icon name={copied ? 'check' : 'copy'} className="size-3.5" />
                    {copied ? 'Copiado!' : 'Copiar'}
                </Button>
                <Button
                    type="button"
                    variant="primary"
                    disabled={pending || nextTouchDate === ''}
                    onClick={() => void onTouched(nextTouchDate)}
                >
                    <Icon name="check" className="size-3.5" />
                    Enviei, registrar toque
                </Button>
            </ModalFooter>
        </Modal>
    );
}

interface TemplateDraft {
    name: string;
    channel: string;
    touch: Template['touch'];
    body: string;
}

const TOUCHES: { value: Template['touch']; label: string }[] = [
    { value: 'd0', label: 'Primeiro contato (dia 0)' },
    { value: 'd3', label: 'Follow-up (dia 3)' },
    { value: 'd7', label: 'Follow-up (dia 7)' },
    { value: 'd14', label: 'Último toque (dia 14)' },
];

const TEMPLATE_CHANNELS = CHANNELS.filter((channel) => channel.value !== 'referral');

const blankTemplate: TemplateDraft = { name: '', channel: 'linkedin', touch: 'd0', body: '' };

function templateDraft(template: Template | undefined): TemplateDraft {
    if (template === undefined) return blankTemplate;
    return {
        name: template.name,
        channel: template.channel,
        touch: template.touch,
        body: template.body,
    };
}

function TemplatesModal({
    templates,
    pending,
    onClose,
    onSave,
    onRemove,
}: {
    templates: Template[];
    pending: boolean;
    onClose(): void;
    onSave(id: string | null, draft: TemplateDraft): Promise<string | null>;
    onRemove(id: string): Promise<boolean>;
}) {
    // null = criando uma mensagem nova (também quando ainda não há nenhuma).
    const [selectedId, setSelectedId] = useState<string | null>(templates[0]?.id ?? null);
    const selected = templates.find((item) => item.id === selectedId);
    const [draft, setDraft] = useState<TemplateDraft>(templateDraft(selected));
    const [confirmRemove, setConfirmRemove] = useState(false);
    const original = templateDraft(selected);
    const dirty = (Object.keys(draft) as (keyof TemplateDraft)[]).some(
        (key) => draft[key] !== original[key],
    );
    const valid = draft.name.trim() !== '' && draft.body.trim() !== '';
    const set = (change: Partial<TemplateDraft>) =>
        setDraft((current) => ({ ...current, ...change }));

    function select(id: string | null) {
        setSelectedId(id);
        setDraft(templateDraft(templates.find((item) => item.id === id)));
        setConfirmRemove(false);
    }

    return (
        <Modal open onClose={onClose} labelledBy="templates-modal-title" maxWidth="max-w-5xl">
            <ModalHeader
                eyebrow="Prospecção"
                title="Mensagens prontas"
                description="Abordagens salvas para copiar na hora de falar com cada contato."
                titleId="templates-modal-title"
                onClose={onClose}
            />
            <ModalBody>
                <div className="grid gap-5 md:grid-cols-[250px_1fr]">
                    <div className="space-y-1">
                        {templates.map((template) => {
                            const active = template.id === selectedId;
                            return (
                                <button
                                    key={template.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => select(template.id)}
                                    className={`w-full rounded-xl px-3.5 py-3 text-left transition ${
                                        active
                                            ? 'bg-surface-muted text-foreground'
                                            : 'text-muted hover:bg-foreground/[0.04] hover:text-foreground'
                                    }`}
                                >
                                    <span className="block truncate text-[13px] font-semibold">
                                        {template.name}
                                    </span>
                                    <span className="mt-0.5 block text-[11px] text-muted">
                                        {template.touchLabel} · {channelLabel(template.channel)}
                                    </span>
                                </button>
                            );
                        })}
                        <Button
                            type="button"
                            variant="ghost"
                            aria-pressed={selectedId === null}
                            onClick={() => select(null)}
                            className={`!h-11 w-full !justify-start border border-dashed border-border !px-3.5 ${selectedId === null ? 'bg-surface-muted text-foreground' : ''}`}
                        >
                            <Icon name="plus" className="size-3.5" />
                            Nova mensagem
                        </Button>
                    </div>
                    <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr_0.8fr]">
                            <label className="block text-[13px] font-semibold">
                                Nome da abordagem
                                <input
                                    maxLength={160}
                                    className={`mt-2 ${inputClass}`}
                                    value={draft.name}
                                    onChange={(event) => set({ name: event.target.value })}
                                    placeholder="Ex.: Primeiro contato via ListaMRR"
                                />
                            </label>
                            <div className="text-[13px] font-semibold">
                                Momento
                                <div className="mt-2">
                                    <CustomSelect
                                        name="template-touch"
                                        value={draft.touch}
                                        options={TOUCHES}
                                        onValueChange={(touch) =>
                                            set({ touch: touch as Template['touch'] })
                                        }
                                    />
                                </div>
                            </div>
                            <div className="text-[13px] font-semibold">
                                Canal
                                <div className="mt-2">
                                    <CustomSelect
                                        name="template-channel"
                                        value={draft.channel}
                                        options={TEMPLATE_CHANNELS}
                                        onValueChange={(channel) => set({ channel })}
                                    />
                                </div>
                            </div>
                        </div>
                        <label className="block text-[13px] font-semibold">
                            Mensagem
                            <textarea
                                className="mt-2 min-h-64 w-full resize-y rounded-2xl border border-border bg-[var(--control-bg)] p-4 text-[13px] font-normal leading-6 outline-none transition focus:border-brand/70"
                                value={draft.body}
                                onChange={(event) => set({ body: event.target.value })}
                                placeholder="Oi {{nome}}, tudo bem? Vi o {{produto}}…"
                            />
                        </label>
                        <p className="text-[11px] leading-5 text-muted">
                            Variáveis: {'{{nome}}'} vira o primeiro nome do contato e{' '}
                            {'{{produto}}'} o produto dele.
                        </p>
                    </div>
                </div>
            </ModalBody>
            <ModalFooter>
                {selected !== undefined && (
                    <Button
                        type="button"
                        variant="danger"
                        disabled={pending}
                        className="mr-auto h-11 rounded-xl px-4"
                        onClick={async () => {
                            if (!confirmRemove) {
                                setConfirmRemove(true);
                                return;
                            }
                            if (await onRemove(selected.id)) {
                                const next = templates.find((item) => item.id !== selected.id);
                                setSelectedId(next?.id ?? null);
                                setDraft(templateDraft(next));
                                setConfirmRemove(false);
                            }
                        }}
                    >
                        <Icon name="trash" className="size-3.5" />
                        {confirmRemove ? 'Confirmar exclusão' : 'Excluir'}
                    </Button>
                )}
                <Button type="button" variant="secondary" onClick={onClose}>
                    Fechar
                </Button>
                <Button
                    type="button"
                    variant="primary"
                    disabled={pending || !dirty || !valid}
                    title={!valid ? 'Preencha o nome e a mensagem' : undefined}
                    onClick={async () => {
                        const id = await onSave(selectedId, {
                            ...draft,
                            name: draft.name.trim(),
                        });
                        if (id !== null) setSelectedId(id);
                    }}
                    className="px-6"
                >
                    {pending
                        ? 'Salvando...'
                        : selectedId === null
                          ? 'Criar mensagem'
                          : 'Salvar mensagem'}
                </Button>
            </ModalFooter>
        </Modal>
    );
}

function ActionButton({
    label,
    icon,
    danger = false,
    disabled = false,
    onClick,
}: {
    label: string;
    icon: IconName;
    danger?: boolean;
    disabled?: boolean;
    onClick(): void;
}) {
    return (
        <span className="group/action relative inline-flex">
            <Button
                type="button"
                onClick={onClick}
                disabled={disabled}
                aria-label={label}
                className={`inline-grid size-8 place-items-center rounded-xl transition ${danger ? 'text-muted hover:bg-[#fff0f2] hover:text-danger' : 'text-muted hover:bg-brand-soft/70 hover:text-brand-strong'}`}
            >
                <Icon name={icon} className="size-3.5" />
            </Button>
            <span
                role="tooltip"
                className="product-action-tooltip pointer-events-none absolute bottom-[calc(100%+7px)] right-0 z-20 whitespace-nowrap rounded-lg border border-white/10 px-2.5 py-1.5 text-[12px] font-medium text-white opacity-0 backdrop-blur-xl transition duration-200 group-hover/action:-translate-y-0.5 group-hover/action:opacity-100 group-focus-within/action:-translate-y-0.5 group-focus-within/action:opacity-100"
            >
                {label}
                <span className="product-action-tooltip-arrow absolute -bottom-1 right-3 size-2 rotate-45" />
            </span>
        </span>
    );
}

function DateFilter({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange(value: string): void;
}) {
    return (
        <label className="block text-[11px] font-semibold text-muted">
            {label}
            <input
                type="date"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className={`mt-2 ${inputClass}`}
            />
        </label>
    );
}

function ProspectingSkeleton() {
    return (
        <div className="page-skeleton" role="status" aria-label="Carregando">
            <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="glass-panel space-y-3 rounded-[24px] p-5">
                        <span className="skeleton-block block h-3 w-20 rounded-full" />
                        <span className="skeleton-block block h-7 w-14 rounded-lg" />
                        <span className="skeleton-block block h-2.5 w-32 rounded-full" />
                    </div>
                ))}
            </div>
            <span className="skeleton-block mb-4 block h-[64px] w-full rounded-[22px]" />
            <div className="overflow-hidden rounded-[28px] border border-border bg-surface">
                {[0, 1, 2, 3, 4, 5].map((row) => (
                    <div
                        key={row}
                        className="flex items-center gap-4 border-b border-border/70 px-5 py-4 last:border-b-0"
                    >
                        <span className="skeleton-block size-10 shrink-0 rounded-[13px]" />
                        <span className="flex-1 space-y-2">
                            <span className="skeleton-block block h-3 w-1/4 rounded-full" />
                            <span className="skeleton-block block h-2.5 w-1/3 rounded-full" />
                        </span>
                        <span className="skeleton-block hidden h-6 w-24 rounded-full sm:block" />
                    </div>
                ))}
            </div>
        </div>
    );
}

function channelLabel(value: string) {
    return CHANNELS.find((channel) => channel.value === value)?.label ?? value;
}

function initials(name: string) {
    return (
        name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase())
            .join('') || '?'
    );
}

function shortDate(value: string | null) {
    if (value === null) return '—';
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(
        new Date(value),
    );
}

function dateInRange(value: string | null, from: string, to: string) {
    if (!from && !to) return true;
    if (value === null) return false;
    const day = value.slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
}

function parseImportedContacts(payload: unknown, existing: Contact[]): ImportPreview {
    const records = Array.isArray(payload)
        ? payload
        : isRecord(payload) && Array.isArray(payload.contacts)
          ? payload.contacts
          : null;
    if (records === null || records.length === 0 || records.length > 500)
        throw new Error('Invalid contact collection.');

    const known = new Set(existing.map((contact) => importKey(contact.name, contact.handle)));
    const contacts: ImportedContact[] = [];
    let duplicateCount = 0;
    let invalidCount = 0;
    const allowedStages = new Set<Stage>(STAGES.map((item) => item.value));
    const allowedChannels = new Set<string>(CHANNELS.map((item) => item.value));
    const allowedStatuses = new Set<ConversationStatus>(
        CONVERSATION_STATUSES.map((item) => item.value),
    );

    for (const record of records) {
        if (!isRecord(record)) {
            invalidCount += 1;
            continue;
        }
        const name = importedText(record.name, 160);
        if (!name) {
            invalidCount += 1;
            continue;
        }
        const handle = importedText(record.handle, 300);
        const key = importKey(name, handle);
        if (known.has(key)) {
            duplicateCount += 1;
            continue;
        }
        known.add(key);

        const channel =
            typeof record.channel === 'string' && allowedChannels.has(record.channel)
                ? record.channel
                : 'other';
        const stage =
            typeof record.stage === 'string' && allowedStages.has(record.stage as Stage)
                ? (record.stage as Stage)
                : 'novo';
        const conversationStatus =
            typeof record.conversationStatus === 'string' &&
            allowedStatuses.has(record.conversationStatus as ConversationStatus)
                ? (record.conversationStatus as ConversationStatus)
                : 'a_contatar';
        const productNote = importedText(record.productNote, 300);
        const notes = importedText(record.notes, 20_000);
        const nextTouchAt = importedDate(record.nextTouchAt);
        contacts.push({
            name,
            ...(handle ? { handle } : {}),
            channel,
            stage,
            conversationStatus,
            ...(productNote ? { productNote } : {}),
            ...(notes ? { notes } : {}),
            ...(nextTouchAt === undefined ? {} : { nextTouchAt }),
        });
    }

    if (contacts.length === 0 && duplicateCount === 0) throw new Error('No valid contacts found.');
    return { contacts, duplicateCount, invalidCount };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function importedText(value: unknown, maxLength: number) {
    if (typeof value !== 'string') return undefined;
    const text = value.trim().slice(0, maxLength);
    return text || undefined;
}

function importedDate(value: unknown): string | null | undefined {
    if (value === null || value === '') return null;
    if (typeof value !== 'string') return undefined;
    const time = Date.parse(value);
    return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

function importKey(name: string, handle: string | null | undefined) {
    return `${normalize(name)}|${normalize(handle ?? '')}`;
}

function dateAfterDays(days: number) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
}

function normalize(value: string) {
    return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
