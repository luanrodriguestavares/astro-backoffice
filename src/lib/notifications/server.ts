import 'server-only';

import { apiFetch } from '@/lib/api/server';
import type {
    Checkout,
    Organization,
    Payment,
    Product,
    Refund,
    Subscription,
} from '@/lib/api/types';
import type { NotificationItem } from '@/lib/notifications/types';

const approvedPaymentStatuses = new Set(['approved', 'paid', 'captured', 'succeeded']);
const completedRefundStatuses = new Set(['completed', 'succeeded', 'approved']);
const limitedFeatures = [
    {
        feature: 'catalog.active_products',
        label: 'Produtos ativos',
        href: '/products',
        permission: 'products.read',
    },
    {
        feature: 'checkout.published',
        label: 'Checkouts publicados',
        href: '/checkouts',
        permission: 'products.read',
    },
    {
        feature: 'commerce.sales_volume_minor',
        label: 'Vendas do ciclo (faixa do plano)',
        href: '/settings',
        permission: 'payments.read',
    },
    {
        feature: 'subscriptions.active',
        label: 'Assinaturas ativas',
        href: '/subscriptions',
        permission: 'subscriptions.read',
    },
    {
        feature: 'gateways.connected',
        label: 'Gateways conectados',
        href: '/gateways',
        permission: 'gateway_connections.manage',
    },
    {
        feature: 'workspace.members',
        label: 'Usuários no workspace',
        href: '/team',
        permission: 'members.manage',
    },
] as const;

/** Total aprovado hoje (fuso de São Paulo), para o resumo da bandeja do Astro Desktop. */
export interface ReceivedToday {
    amountMinor: number;
    currency: string;
    count: number;
}

export async function getRecentNotifications(limit = 30) {
    return (await getNotificationFeed(limit)).items;
}

export async function getNotificationFeed(
    limit = 30,
): Promise<{ items: NotificationItem[]; receivedToday?: ReceivedToday }> {
    const organization = await safelyOne(() =>
        apiFetch<Organization>('/api/v1/organizations/current'),
    );
    const permissions = new Set(organization?.permissions ?? []);
    const can = (permission: string) => permissions.has(permission);
    let paymentsLoaded = false;
    const [payments, subscriptions, refunds, checkouts, products, planUsage] = await Promise.all([
        can('payments.read')
            ? apiFetch<Payment[]>('/api/v1/payments').then(
                  (value) => {
                      paymentsLoaded = true;
                      return value;
                  },
                  () => [] as Payment[],
              )
            : [],
        can('subscriptions.read')
            ? safely(() => apiFetch<Subscription[]>('/api/v1/subscriptions'))
            : [],
        can('payments.read') ? safely(() => apiFetch<Refund[]>('/api/v1/refunds')) : [],
        can('products.read') ? safely(() => apiFetch<Checkout[]>('/api/v1/checkouts')) : [],
        can('products.read') ? safely(() => apiFetch<Product[]>('/api/v1/products?limit=100')) : [],
        Promise.all(
            limitedFeatures
                .filter(({ permission }) => can(permission))
                .map(async (definition) => ({
                    ...definition,
                    status: await safelyOne(() =>
                        apiFetch<PlanFeatureStatus>(
                            `/api/v1/platform/features/${encodeURIComponent(definition.feature)}`,
                        ),
                    ),
                })),
        ),
    ]);

    const items: NotificationItem[] = [];

    for (const payment of payments) {
        if (!approvedPaymentStatuses.has(payment.status)) continue;
        items.push({
            id: `payment-${payment.id}`,
            title: 'Pagamento aprovado',
            description: `${money(payment.amountMinor, payment.currency)} recebido · Pedido ${payment.orderId ?? payment.id}`,
            createdAt: payment.approvedAt ?? payment.createdAt,
            href: '/payments',
            icon: 'check',
            tone: 'success',
        });
    }

    for (const subscription of subscriptions) {
        items.push({
            id: `subscription-${subscription.id}`,
            title: 'Nova assinatura',
            description: `${money(subscription.amountMinor, subscription.currency)} por ciclo · Assinatura ${subscription.id}`,
            createdAt: subscription.createdAt,
            href: '/subscriptions',
            icon: 'repeat',
            tone: 'brand',
        });
    }

    for (const refund of refunds) {
        if (!completedRefundStatuses.has(refund.status)) continue;
        items.push({
            id: `refund-${refund.id}`,
            title: 'Reembolso processado',
            description: `${money(refund.amountMinor, refund.currency)} reembolsado · Pagamento ${refund.paymentId}`,
            createdAt: refund.completedAt ?? refund.createdAt,
            href: '/refunds',
            icon: 'refund',
            tone: 'warning',
        });
    }

    for (const checkout of checkouts) {
        items.push({
            id: `checkout-${checkout.id}-${checkout.updatedAt}`,
            title: checkout.status === 'published' ? 'Checkout publicado' : 'Checkout atualizado',
            description: checkout.name,
            createdAt: checkout.updatedAt,
            href: `/checkouts/${checkout.id}`,
            icon: 'layout',
            tone: 'brand',
        });
    }

    for (const product of products) {
        items.push({
            id: `product-${product.id}-${product.updatedAt}`,
            title: 'Produto atualizado',
            description: product.name,
            createdAt: product.updatedAt,
            href: '/products',
            icon: 'box',
            tone: 'brand',
        });
    }

    for (const usage of planUsage) {
        if (
            usage.status === undefined ||
            usage.status.limit === null ||
            (!usage.status.nearingLimit && usage.status.remaining !== 0)
        )
            continue;
        const reached = usage.status.remaining === 0;
        items.push({
            id: `plan-limit-${usage.feature}-${usage.status.used}-${usage.status.limit}-${reached ? 'reached' : 'near'}`,
            title: reached ? 'Limite do plano atingido' : 'Você está perto do limite',
            description: `${usage.label}: ${formatUsage(usage.feature, usage.status.used)} de ${formatUsage(usage.feature, usage.status.limit)} utilizados.`,
            createdAt: new Date().toISOString(),
            href: usage.href,
            icon: reached ? 'bell' : 'bolt',
            tone: 'warning',
        });
    }

    const sorted = items
        .sort(
            (left, right) =>
                new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
        )
        .slice(0, Math.max(1, Math.min(limit, 50)));
    return {
        items: sorted,
        // Sem permissão de pagamentos (ou com a consulta falhando) não há resumo: a bandeja
        // mantém o último valor em vez de mostrar zero.
        ...(can('payments.read') && paymentsLoaded
            ? { receivedToday: receivedToday(payments) }
            : {}),
    };
}

/** Pagamentos aprovados hoje no fuso de São Paulo, já descontados os reembolsos. */
function receivedToday(payments: Payment[]): ReceivedToday {
    const today = saoPauloDay(new Date());
    const approved = payments.filter(
        (payment) =>
            (approvedPaymentStatuses.has(payment.status) ||
                payment.status === 'partially_refunded') &&
            saoPauloDay(new Date(payment.approvedAt ?? payment.createdAt)) === today,
    );
    // Moeda principal do dia (normalmente BRL): somar moedas diferentes não faz sentido.
    const currency =
        approved.find((payment) => payment.currency === 'BRL')?.currency ??
        approved[0]?.currency ??
        'BRL';
    const sameCurrency = approved.filter((payment) => payment.currency === currency);
    return {
        amountMinor: sameCurrency.reduce(
            (sum, payment) => sum + Math.max(0, payment.amountMinor - payment.refundedMinor),
            0,
        ),
        currency,
        count: sameCurrency.length,
    };
}

function saoPauloDay(value: Date) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(value);
}

function money(amountMinor: number, currency: string) {
    try {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(
            amountMinor / 100,
        );
    } catch {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
            amountMinor / 100,
        );
    }
}

interface PlanFeatureStatus {
    feature: string;
    enabled: boolean;
    limit: number | null;
    used: number;
    remaining: number | null;
    usagePercent: number | null;
    nearingLimit: boolean;
}

function formatUsage(feature: string, value: number): string {
    if (feature !== 'media.storage_bytes') return String(value);
    const gibibytes = value / 1_073_741_824;
    return `${gibibytes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`;
}

async function safely<T>(request: () => Promise<T[]>): Promise<T[]> {
    try {
        return await request();
    } catch {
        return [];
    }
}

async function safelyOne<T>(request: () => Promise<T>): Promise<T | undefined> {
    try {
        return await request();
    } catch {
        return undefined;
    }
}
