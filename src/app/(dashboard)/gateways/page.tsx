import { GatewayCenter } from '@/components/gateways/gateway-center';
import type { GatewayDefinition } from '@/components/gateways/gateway-connect-card';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { apiFetch } from '@/lib/api/server';
import { currentPermissions } from '@/lib/auth/permissions';
import type { GatewayConnection, Organization, Payment } from '@/lib/api/types';
import { isLive } from '@/lib/payments/environment';

const gateways: GatewayDefinition[] = [
    {
        provider: 'stripe',
        name: 'Stripe',
        description: 'Cartões, Pix e assinaturas recorrentes.',
        initials: 'S',
        color: 'bg-[#635bff]',
        logo: '/gateways/stripe.png',
        logoFill: true,
        methods: ['Cartão', 'Pix', 'Recorrência'],
    },
    {
        provider: 'mercado_pago',
        name: 'Mercado Pago',
        description:
            'Pix e cartão transparentes no seu checkout, com parcelamento. Assinaturas na página do Mercado Pago.',
        initials: 'MP',
        color: 'bg-[#009ee3]',
        logo: '/gateways/mercado-pago.png',
        methods: ['Cartão', 'Pix', 'Recorrência'],
    },
    {
        provider: 'abacate_pay',
        name: 'AbacatePay',
        description: 'Checkout transparente para Pix e boleto.',
        initials: 'A',
        color: 'bg-[#79b943]',
        logo: '/gateways/abacate-pay.png',
        methods: ['Pix', 'Boleto'],
    },
    {
        provider: 'asaas',
        name: 'Asaas',
        description: 'Pix, boleto e cartão no próprio checkout, com assinaturas.',
        initials: 'AS',
        color: 'bg-[#0030b9]',
        logo: '/gateways/asaas.png',
        logoFill: true,
        methods: ['Pix', 'Boleto', 'Cartão', 'Recorrência'],
    },
    {
        provider: 'paypal',
        name: 'PayPal',
        description: 'Pagamento e assinatura aprovados na conta PayPal do comprador.',
        initials: 'PP',
        color: 'bg-[#003087]',
        logo: '/gateways/paypal.png',
        methods: ['Cartão', 'Carteira PayPal', 'Recorrência'],
    },
    {
        provider: 'mock',
        name: 'AstroTest',
        description: 'Simule pagamentos antes de entrar em produção.',
        initials: 'A',
        color: 'bg-[#141414]',
        logo: '/astro-mark.svg',
        logoFill: true,
        methods: ['Sandbox', 'Testes'],
    },
];

/**
 * Gateways abertos para novas conexões, na mesma variável que a API confere
 * (`GATEWAY_PROVIDERS_ENABLED`). Sem a variável, mostra todos, como em desenvolvimento.
 */
function availableGateways() {
    const enabled = process.env.GATEWAY_PROVIDERS_ENABLED?.split(',')
        .map((provider) => provider.trim())
        .filter(Boolean);
    const abacatePayEnabled = process.env.ABACATE_PAY_ENABLED === 'true';
    const featureEnabled = gateways.filter(
        (gateway) => gateway.provider !== 'abacate_pay' || abacatePayEnabled,
    );
    if (enabled === undefined || enabled.length === 0) return featureEnabled;
    // O AstroTest (sandbox) fica sempre disponível: não movimenta dinheiro real.
    return featureEnabled.filter(
        (gateway) => gateway.provider === 'mock' || enabled.includes(gateway.provider),
    );
}

export default async function GatewaysPage() {
    const permissions = await currentPermissions();
    const canReadPayments = permissions.has('payments.read');
    const [connections, payments, organization] = await Promise.all([
        apiFetch<GatewayConnection[]>('/api/v1/gateway-connections'),
        canReadPayments ? apiFetch<Payment[]>('/api/v1/payments') : Promise.resolve([]),
        apiFetch<Organization>('/api/v1/organizations/current').catch(() => undefined),
    ]);
    const productionContext =
        organization?.production && organization.version !== undefined
            ? { production: organization.production, organizationVersion: organization.version }
            : undefined;

    const active = connections.filter((connection) => connection.status === 'active');
    const livePayments = payments.filter(isLive);
    const current = period(livePayments, 0);
    const previous = period(livePayments, 30);
    const currency = payments[0]?.currency ?? 'BRL';

    return (
        <>
            <PageHeader
                eyebrow="Desenvolvedores"
                title="Gateways"
                description="Conecte e gerencie seus provedores de pagamento em um só lugar."
            />

            <section
                data-tour="page-summary"
                aria-label="Indicadores dos gateways"
                className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
            >
                {canReadPayments && (
                    <StatCard
                        label="Gateways conectados"
                        value={String(active.length)}
                        detail={`${connections.length} configurações no total`}
                        icon="plug"
                        href="#gateways-conectados"
                    />
                )}
                {canReadPayments && (
                    <StatCard
                        label="Transações (30 dias)"
                        value={formatNumber(current.total)}
                        detail="Tentativas processadas"
                        icon="chart"
                        href="/payments"
                        change={variation(current.total, previous.total)}
                    />
                )}
                {canReadPayments && (
                    <StatCard
                        label="Volume processado"
                        value={money(current.volume, currency)}
                        detail="Pagamentos aprovados"
                        icon="card"
                        href="/payments"
                        tone="success"
                        change={variation(current.volume, previous.volume)}
                    />
                )}
                <StatCard
                    label="Taxa de aprovação"
                    value={percentage(current.rate)}
                    detail="Média dos últimos 30 dias"
                    icon="check"
                    href="/payments"
                    tone="warning"
                    change={(current.rate - previous.rate) * 100}
                />
            </section>

            <div data-tour="page-primary">
                <GatewayCenter
                    connections={connections}
                    payments={payments}
                    gateways={availableGateways()}
                    canReadPayments={canReadPayments}
                    productionContext={productionContext}
                />
            </div>
        </>
    );
}

const successful = new Set(['approved', 'paid', 'captured', 'succeeded']);

function period(payments: Payment[], offset: number) {
    const end = Date.now() - offset * 86_400_000;
    const start = end - 30 * 86_400_000;
    const selected = payments.filter((item) => {
        const time = new Date(item.createdAt).getTime();
        return time >= start && time < end;
    });
    const approved = selected.filter((item) => successful.has(item.status));

    return {
        total: selected.length,
        volume: approved.reduce((sum, item) => sum + (item.capturedMinor || item.amountMinor), 0),
        rate: selected.length ? approved.length / selected.length : 0,
    };
}

function variation(current: number, previous: number) {
    if (!previous) return current ? 100 : null;
    return ((current - previous) / previous) * 100;
}

function money(value: number, currency: string) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency,
    }).format(value / 100);
}

function percentage(value: number) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'percent',
        maximumFractionDigits: 1,
    }).format(value);
}

function formatNumber(value: number) {
    return new Intl.NumberFormat('pt-BR').format(value);
}
