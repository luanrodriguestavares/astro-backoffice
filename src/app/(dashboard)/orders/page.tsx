import { PageHeader } from '@/components/ui/page-header';
import { SummaryCard, money } from '@/components/ui/resource-table';
import { OrdersTable, type OrderRow } from '@/components/orders/orders-table';
import { apiFetch } from '@/lib/api/server';
import { currentPermissions } from '@/lib/auth/permissions';
import type { Customer, Payment } from '@/lib/api/types';
import { isLive } from '@/lib/payments/environment';

export default async function OrdersPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; focus?: string }>;
}) {
    const { q = '', focus } = await searchParams;
    const permissions = await currentPermissions();
    const [orders, customers, payments] = await Promise.all([
        apiFetch<OrderRow[]>('/api/v1/orders'),
        permissions.has('products.read')
            ? apiFetch<Customer[]>('/api/v1/customers')
            : Promise.resolve([]),
        apiFetch<Payment[]>('/api/v1/payments'),
    ]);
    const currency = orders[0]?.currency ?? 'BRL';
    // Pedidos pagos em gateway de teste ficam fora dos indicadores (seguem na lista).
    const testOrders = new Set(
        payments.filter((payment) => !isLive(payment)).map((payment) => payment.orderId),
    );
    const liveOrders = orders.filter((order) => !testOrders.has(order.id));
    const total = liveOrders.reduce((sum, order) => sum + order.totalMinor, 0);
    const paid = liveOrders.reduce((sum, order) => sum + order.paidMinor, 0);
    const outstanding = liveOrders.reduce(
        (sum, order) => sum + Math.max(0, order.totalMinor - order.paidMinor),
        0,
    );
    const discounts = liveOrders.reduce((sum, order) => sum + order.discountMinor, 0);
    const refunded = liveOrders.reduce((sum, order) => sum + order.refundedMinor, 0);
    const completed = liveOrders.filter(
        (order) => order.paidMinor >= order.totalMinor && order.totalMinor > 0,
    ).length;

    return (
        <>
            <PageHeader
                eyebrow="Vendas"
                title="Pedidos"
                description="Entenda o que foi comprado, por quem e a situação comercial de cada venda."
            />
            <section
                data-tour="page-summary"
                className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            >
                <SummaryCard
                    label="Valor dos pedidos"
                    value={money(total, currency)}
                    detail={`${orders.length} pedidos realizados`}
                    icon="cart"
                />
                <SummaryCard
                    label="Pedidos pagos"
                    value={percentage(orders.length ? completed / orders.length : 0)}
                    detail={`${completed} pagos integralmente`}
                    icon="check"
                />
                <SummaryCard
                    label="Saldo a receber"
                    value={money(outstanding, currency)}
                    detail={`${money(paid, currency)} já recebidos`}
                    icon="clock"
                />
                <SummaryCard
                    label="Descontos concedidos"
                    value={money(discounts, currency)}
                    detail={`${money(refunded, currency)} reembolsados`}
                    icon="tag"
                />
            </section>
            <OrdersTable
                key={`${q}:${focus ?? ''}`}
                orders={orders}
                customers={customers}
                payments={payments}
                initialQuery={q}
                highlightedOrderId={focus}
            />
        </>
    );
}

function percentage(value: number) {
    return new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 }).format(
        value,
    );
}
