'use client';

import { Button } from '@/components/ui/button';

import { FormEvent, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';

import { CustomSelect } from '@/components/ui/custom-select';
import { GatewayMark } from '@/components/gateways/gateway-mark';
import { Icon } from '@/components/ui/icon';
import { showToast } from '@/components/ui/toast';
import type { GatewayConnection, OrganizationProduction } from '@/lib/api/types';
import { ProductionActivation } from '@/components/gateways/production-activation';
import { useEscapeClose } from '@/hooks/use-escape-close';

export type GatewayDefinition = {
    provider: GatewayConnection['provider'];
    name: string;
    description: string;
    initials: string;
    color: string;
    logo?: string;
    logoFill?: boolean;
    methods: string[];
};

/** Estado do modo Produção da empresa, para o modal decidir se pede a ativação. */
export type ProductionContext = {
    production: OrganizationProduction;
    organizationVersion: number;
};

export function GatewayConnectCard({
    gateway,
    productionContext,
}: {
    gateway: GatewayDefinition;
    productionContext?: ProductionContext;
}) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [created, setCreated] = useState<GatewayConnection>();
    const [environment, setEnvironment] = useState('sandbox');
    const [production, setProduction] = useState(productionContext?.production);
    // O gateway de teste só existe em sandbox; os reais pedem a ativação antes de ir para produção.
    const sandboxOnly = gateway.provider === 'mock';
    const blockedByActivation =
        environment === 'production' && production !== undefined && !production.ready;

    useEscapeClose(open || Boolean(created), () => {
        if (created) setCreated(undefined);
        else if (!loading) setOpen(false);
    });

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);
        const response = await fetch('/api/gateways', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload(gateway.provider, new FormData(event.currentTarget))),
        });
        const body = (await response.json()) as { data?: GatewayConnection; detail?: string };
        setLoading(false);
        if (!response.ok || !body.data) {
            showToast({
                tone: 'error',
                description: body.detail ?? 'Não foi possível conectar o gateway.',
            });
            return;
        }
        setOpen(false);
        setCreated(body.data);
        router.refresh();
    }

    return (
        <>
            <Button
                type="button"
                aria-label={`Conectar ${gateway.name}`}
                onClick={() => setOpen(true)}
                className="gateway-hover-card group flex min-h-20 w-full items-center gap-2.5 rounded-xl border border-white/80 bg-white/38 p-3 text-left hover:shadow-[0_12px_30px_rgba(66,57,128,.07)]"
            >
                <GatewayMark
                    initials={gateway.initials}
                    color={gateway.color}
                    logo={gateway.logo}
                    logoFill={gateway.logoFill}
                />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold">{gateway.name}</span>
                    <span className="mt-1 block truncate text-[10px] leading-4 text-muted">
                        {gateway.description}
                    </span>
                </span>
            </Button>

            {open &&
                createPortal(
                    <div
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget && !loading) setOpen(false);
                        }}
                        className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-[#111111]/18 p-4 ui-overlay"
                    >
                        <form
                            onSubmit={submit}
                            className="modal-surface modal-form-layout glass-panel my-6 w-full max-w-2xl rounded-[28px] p-5 shadow-[0_32px_100px_rgba(37,31,76,.22)] sm:p-7"
                        >
                            <div className="flex items-start justify-between gap-5">
                                <div>
                                    <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-brand-strong">
                                        Integração de pagamentos
                                    </p>
                                    <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">
                                        Conectar {gateway.name}
                                    </h2>
                                    <p className="mt-1.5 text-[13px] text-muted">
                                        Informe as credenciais fornecidas pelo gateway.
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="icon"
                                    aria-label="Fechar"
                                    disabled={loading}
                                    onClick={() => setOpen(false)}
                                >
                                    <Icon name="close" className="size-4" />
                                </Button>
                            </div>
                            <div className="mt-7 grid gap-4 sm:grid-cols-2">
                                <Field
                                    name="name"
                                    label="Nome"
                                    defaultValue={providerName(gateway.provider)}
                                />
                                <label className="text-[13px] font-semibold">
                                    Ambiente
                                    <div className="mt-2">
                                        <CustomSelect
                                            name="environment"
                                            value={environment}
                                            onValueChange={setEnvironment}
                                            options={
                                                sandboxOnly
                                                    ? [{ value: 'sandbox', label: 'Sandbox' }]
                                                    : [
                                                          { value: 'sandbox', label: 'Sandbox' },
                                                          {
                                                              value: 'production',
                                                              label: 'Produção',
                                                          },
                                                      ]
                                            }
                                        />
                                    </div>
                                </label>
                                {blockedByActivation && productionContext && production && (
                                    <ProductionActivation
                                        production={production}
                                        organizationVersion={productionContext.organizationVersion}
                                        onActivated={(next) => {
                                            setProduction(next);
                                            router.refresh();
                                        }}
                                    />
                                )}
                                {environment === 'production' && !blockedByActivation && (
                                    <p className="rounded-2xl border border-brand/15 bg-brand-soft/60 p-3.5 text-[12px] leading-5 text-muted sm:col-span-2">
                                        <b className="text-foreground">Migração zero risco:</b> você
                                        pode usar o Astro só para novos planos e assinaturas. As
                                        assinaturas que já existem continuam rodando normalmente
                                        neste gateway, sem mudança.
                                    </p>
                                )}
                                <GatewayFields provider={gateway.provider} />
                            </div>
                            <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={loading}
                                    onClick={() => setOpen(false)}
                                >
                                    Cancelar
                                </Button>
                                <Button variant="primary" disabled={loading || blockedByActivation}>
                                    {loading ? 'Validando...' : 'Conectar gateway'}
                                </Button>
                            </div>
                        </form>
                    </div>,
                    document.body,
                )}

            {created &&
                createPortal(
                    <div
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) setCreated(undefined);
                        }}
                        className="fixed inset-0 z-[110] grid place-items-center bg-[#111111]/18 p-4 ui-overlay"
                    >
                        <section
                            role="alertdialog"
                            aria-modal="true"
                            className="modal-surface glass-panel w-full max-w-lg rounded-[26px] p-6 shadow-[0_32px_100px_rgba(37,31,76,.24)]"
                        >
                            <span className="grid size-11 place-items-center rounded-2xl bg-[#e8f7f1] text-success">
                                <Icon name="check" />
                            </span>
                            <h3 className="mt-5 text-xl font-semibold">Gateway conectado</h3>
                            {created.webhookConfigured ? (
                                <p className="mt-2 text-[13px] leading-5 text-muted">
                                    Tudo pronto. O Astro já cadastrou o webhook na sua conta e vai
                                    receber as confirmações de pagamento, estornos e assinaturas
                                    automaticamente.
                                </p>
                            ) : (
                                <>
                                    <p className="mt-2 text-[13px] leading-5 text-muted">
                                        Copie agora os dados do webhook. O segredo não será exibido
                                        novamente.
                                    </p>
                                    <Secret label="Endpoint" value={created.webhookUrl ?? ''} />
                                    {created.webhookSecret && (
                                        <Secret label="Segredo" value={created.webhookSecret} />
                                    )}
                                </>
                            )}
                            <ol className="mt-4 list-decimal empty:hidden space-y-1.5 pl-5 text-[12px] leading-5 text-muted">
                                {webhookSetupSteps(gateway.provider, created.webhookConfigured).map(
                                    (step) => (
                                        <li key={step}>{step}</li>
                                    ),
                                )}
                            </ol>
                            <div className="mt-6 flex justify-end">
                                <Button
                                    type="button"
                                    variant="primary"
                                    onClick={() => setCreated(undefined)}
                                >
                                    Concluir
                                </Button>
                            </div>
                        </section>
                    </div>,
                    document.body,
                )}
        </>
    );
}

export function GatewayEditModal({
    gateway,
    connection,
    open,
    close,
}: {
    gateway: GatewayDefinition;
    connection: GatewayConnection;
    open: boolean;
    close: () => void;
}) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    useEscapeClose(open, () => {
        if (!loading) close();
    });
    if (!open) return null;

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);
        const form = new FormData(event.currentTarget);
        const response = await fetch(`/api/gateways/${connection.id}`, {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(
                editPayload(connection.provider, form, connection.publicConfiguration),
            ),
        });
        const body = (await response.json()) as { detail?: string };
        setLoading(false);
        if (!response.ok) {
            showToast({
                tone: 'error',
                description: body.detail ?? 'Não foi possível atualizar o gateway.',
            });
            return;
        }
        close();
        showToast({
            tone: 'success',
            title: 'Gateway atualizado',
            description: 'A configuração do gateway foi salva.',
        });
        router.refresh();
    }

    return createPortal(
        <div
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !loading) close();
            }}
            className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-[#111111]/18 p-4 ui-overlay"
        >
            <form
                onSubmit={submit}
                className="modal-surface modal-form-layout glass-panel my-6 w-full max-w-2xl rounded-[28px] p-5 shadow-[0_32px_100px_rgba(37,31,76,.22)] sm:p-7"
            >
                <div className="flex items-start justify-between gap-5">
                    <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-brand-strong">
                            Integração de pagamentos
                        </p>
                        <h2 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">
                            Configurar {gateway.name}
                        </h2>
                        <p className="mt-1.5 text-[13px] text-muted">
                            Atualize a identificação e, se necessário, substitua as credenciais.
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="icon"
                        aria-label="Fechar"
                        disabled={loading}
                        onClick={close}
                    >
                        <Icon name="close" className="size-4" />
                    </Button>
                </div>
                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                    <Field name="name" label="Nome" defaultValue={gatewayDisplayName(connection)} />
                    <label className="text-[13px] font-semibold">
                        Ambiente
                        <div className="mt-2">
                            <CustomSelect
                                name="environment"
                                value={connection.environment}
                                disabled
                                options={[
                                    { value: 'sandbox', label: 'Sandbox' },
                                    { value: 'production', label: 'Produção' },
                                ]}
                            />
                        </div>
                    </label>
                    <GatewayFields provider={connection.provider} connection={connection} />
                </div>
                <p className="mt-4 text-[11px] text-muted">
                    Deixe as credenciais em branco para manter as atuais.
                </p>
                <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="secondary" disabled={loading} onClick={close}>
                        Cancelar
                    </Button>
                    <Button variant="primary" disabled={loading}>
                        {loading ? 'Salvando...' : 'Salvar configuração'}
                    </Button>
                </div>
            </form>
        </div>,
        document.body,
    );
}

function GatewayFields({
    provider,
    connection,
}: {
    provider: GatewayConnection['provider'];
    connection?: GatewayConnection;
}) {
    const optional = Boolean(connection);
    if (provider === 'stripe')
        return (
            <>
                {/* O webhook é criado pelo Astro na conta Stripe: só as chaves são pedidas. */}
                <Field name="secretKey" label="Secret key" secret required={!optional} />
                {/* Sem ela o checkout não mostra o cartão. O produto das assinaturas na
                    Stripe é criado pelo Astro, espelhando o produto do catálogo. */}
                <Field
                    name="publishableKey"
                    label="Publishable key (pk_...)"
                    defaultValue={stringConfig(connection, 'publishableKey')}
                    required={!optional}
                />
            </>
        );
    if (provider === 'mercado_pago')
        return (
            <>
                {/* As notificações chegam pela URL que o Astro envia em cada cobrança. */}
                <Field name="accessToken" label="Access token" secret required={!optional} />
                <Field
                    name="publicKey"
                    label="Public key (necessária para cartão no checkout)"
                    defaultValue={stringConfig(connection, 'publicKey')}
                    required={false}
                />
                {/* As notificações chegam pela URL que o Astro envia em cada cobrança.
                    Nada a cadastrar no painel do Mercado Pago. */}
                <Field
                    name="subscriptionBackUrl"
                    label="Página de retorno das assinaturas (opcional, HTTPS)"
                    defaultValue={stringConfig(connection, 'subscriptionBackUrl')}
                    required={false}
                />
            </>
        );
    if (provider === 'abacate_pay')
        return (
            <>
                <Field name="apiKey" label="API key" secret required={!optional} />
                <Field name="webhookSecret" label="Webhook secret" secret required={!optional} />
            </>
        );
    if (provider === 'asaas')
        return (
            <>
                {/* Só a chave: o Astro gera o token e cadastra o webhook no Asaas sozinho. */}
                <Field name="apiKey" label="Chave de API ($aact_...)" secret required={!optional} />
            </>
        );
    if (provider === 'paypal')
        return (
            <>
                <Field name="clientId" label="Client ID" required={!optional} />
                {/* O webhook é cadastrado pelo Astro no app do PayPal. */}
                <Field name="clientSecret" label="Client secret" secret required={!optional} />
                <Field
                    name="returnUrl"
                    label="Página de retorno após o pagamento (HTTPS)"
                    defaultValue={stringConfig(connection, 'returnUrl')}
                />
            </>
        );
    return (
        <>
            <Field name="apiKey" label="API key" defaultValue="development" required={false} />
            <label className="text-[13px] font-semibold">
                Cenário
                <div className="mt-2">
                    <CustomSelect
                        name="scenario"
                        defaultValue={stringConfig(connection, 'scenario') ?? 'approve'}
                        options={[
                            { value: 'approve', label: 'Aprovar' },
                            { value: 'pending', label: 'Pendente' },
                            { value: 'decline', label: 'Recusar' },
                            { value: 'timeout', label: 'Timeout' },
                        ]}
                    />
                </div>
            </label>
        </>
    );
}

function Field({
    name,
    label,
    secret = false,
    defaultValue,
    required = true,
}: {
    name: string;
    label: string;
    secret?: boolean;
    defaultValue?: string;
    required?: boolean;
}) {
    return (
        <label className="text-[13px] font-semibold">
            {label}
            <input
                name={name}
                type={secret ? 'password' : 'text'}
                required={required}
                defaultValue={defaultValue}
                placeholder={
                    !required && defaultValue === undefined
                        ? 'Salva · deixe em branco para manter'
                        : undefined
                }
                className="mt-2 h-11 w-full rounded-xl border border-border bg-[var(--control-bg)] px-3.5 font-normal outline-none transition focus:border-brand/70 focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--brand)_14%,transparent)]"
            />
        </label>
    );
}

function Secret({ label, value }: { label: string; value: string }) {
    return (
        <div className="mt-4">
            <p className="text-[12px] font-semibold">{label}</p>
            <code className="mt-2 block overflow-x-auto rounded-xl bg-[#f4f4f4] p-3 text-[12px]">
                {value}
            </code>
        </div>
    );
}

/** Nomes que as conexões de teste recebiam por padrão antes de virarem "AstroTest". */
const legacyMockNames = new Set([
    '',
    'mock',
    'ambiente de testes',
    'ambiente de teste',
    'astrotest',
]);

/** Nome dado pelo lojista; conexões de teste com o nome antigo padrão aparecem como AstroTest. */
export function gatewayDisplayName(connection: Pick<GatewayConnection, 'provider' | 'name'>) {
    const name = connection.name.trim();
    if (connection.provider === 'mock' && legacyMockNames.has(name.toLocaleLowerCase('pt-BR')))
        return 'AstroTest';
    return name || providerName(connection.provider);
}

function providerName(provider: string) {
    return provider === 'mock'
        ? 'AstroTest'
        : provider === 'mercado_pago'
          ? 'Mercado Pago'
          : provider === 'abacate_pay'
            ? 'AbacatePay'
            : provider === 'paypal'
              ? 'PayPal'
              : provider[0]?.toUpperCase() + provider.slice(1);
}

function payload(provider: GatewayConnection['provider'], form: FormData) {
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const credentials: Record<string, unknown> = {};
    const publicConfiguration: Record<string, unknown> = {};
    if (provider === 'stripe') {
        credentials.secretKey = value('secretKey');
        publicConfiguration.publishableKey = value('publishableKey');
    }
    if (provider === 'mercado_pago') {
        credentials.accessToken = value('accessToken');
        // Sem a public key a conexão fica só com Pix; com ela, o checkout aceita cartão.
        publicConfiguration.publicKey = value('publicKey');
        publicConfiguration.subscriptionBackUrl = value('subscriptionBackUrl');
    }
    if (provider === 'abacate_pay') {
        credentials.apiKey = value('apiKey');
        credentials.webhookSecret = value('webhookSecret');
        publicConfiguration.paymentExpirationSeconds = 3600;
    }
    if (provider === 'asaas') credentials.apiKey = value('apiKey');
    if (provider === 'paypal') {
        credentials.clientId = value('clientId');
        credentials.clientSecret = value('clientSecret');
        publicConfiguration.returnUrl = value('returnUrl');
    }
    if (provider === 'mock') {
        credentials.apiKey = value('apiKey') || 'development';
        credentials.scenario = value('scenario') || 'approve';
        // Cópia pública do cenário: as credenciais não voltam ao navegador, e sem ela a edição
        // mostraria sempre "Aprovar".
        publicConfiguration.scenario = credentials.scenario;
    }
    return {
        provider,
        name: value('name'),
        environment: value('environment'),
        credentials,
        publicConfiguration,
    };
}

function editPayload(
    provider: GatewayConnection['provider'],
    form: FormData,
    currentConfiguration: Record<string, unknown>,
) {
    const next = payload(provider, form);
    const primaryKey = {
        stripe: 'secretKey',
        mercado_pago: 'accessToken',
        abacate_pay: 'apiKey',
        asaas: 'apiKey',
        paypal: 'clientSecret',
        mock: 'apiKey',
    }[provider];
    // O AstroTest não tem segredo real: o cenário mora nas credenciais e precisa ir sempre.
    const replaceCredentials = provider === 'mock' || next.credentials[primaryKey] !== '';
    return {
        name: next.name,
        publicConfiguration: { ...currentConfiguration, ...next.publicConfiguration },
        credentials: replaceCredentials
            ? Object.fromEntries(
                  Object.entries(next.credentials).filter(([, value]) => value !== ''),
              )
            : {},
    };
}

function stringConfig(connection: GatewayConnection | undefined, key: string) {
    const value = connection?.publicConfiguration[key];
    return typeof value === 'string' ? value : undefined;
}

/** Onde cadastrar o endpoint em cada provider: é o passo em que o lojista mais trava. */
function webhookSetupSteps(
    provider: GatewayConnection['provider'],
    webhookConfigured = false,
): string[] {
    if (webhookConfigured) {
        if (provider === 'asaas')
            return [
                'Para cobrar no checkout, deixe o campo de CPF/CNPJ visível: o Asaas exige o documento.',
            ];
        if (provider === 'mercado_pago')
            return [
                'Para aceitar cartão no checkout, copie a Public key em Suas integrações → Credenciais e informe na conexão.',
            ];
        return [];
    }
    switch (provider) {
        case 'stripe':
            return [
                'Na Stripe, abra Desenvolvedores → Webhooks → Adicionar endpoint e cole o endereço acima.',
                'Assine payment_intent.*, charge.refunded, charge.dispute.created, customer.subscription.* e invoice.paid/payment_failed.',
            ];
        case 'mercado_pago':
            return [
                'No Mercado Pago, abra Suas integrações → Webhooks e cole o endereço acima.',
                'Ative os eventos de Pagamentos e de Planos e assinaturas.',
                'Para aceitar cartão no checkout, copie a Public key em Suas integrações → Credenciais e informe na conexão.',
            ];
        case 'abacate_pay':
            return [
                'Na AbacatePay, crie um webhook com o endereço acima e o mesmo segredo informado aqui.',
                'Assine transparent.completed e transparent.refunded.',
            ];
        case 'asaas':
            return [
                'No Asaas, abra Integrações → Webhooks → Adicionar e cole o endereço acima.',
                'Em "Token de autenticação", use o mesmo token informado aqui.',
                'Ative os eventos de Cobranças e de Assinaturas, com fila sequencial.',
                'Para cobrar no checkout, deixe o campo de CPF/CNPJ visível: o Asaas exige o documento.',
            ];
        case 'paypal':
            return [
                'No PayPal Developer, abra o app → Webhooks → Add webhook e cole o endereço acima.',
                'Assine PAYMENT.CAPTURE.*, CHECKOUT.ORDER.APPROVED, BILLING.SUBSCRIPTION.*, PAYMENT.SALE.COMPLETED e CUSTOMER.DISPUTE.CREATED.',
                'Copie o Webhook ID gerado e salve-o nesta conexão.',
            ];
        default:
            return ['O ambiente de testes não precisa de webhook externo.'];
    }
}
