import { PaymentsTable } from '@/components/payments/payments-table';
import { PageHeader } from '@/components/ui/page-header';
import { SummaryCard } from '@/components/ui/resource-table';
import { apiFetchIfAllowed } from '@/lib/api/batched';
import { apiFetch } from '@/lib/api/server';
import { currentPermissions } from '@/lib/auth/permissions';
import type { Customer, GatewayConnection, Payment, Refund } from '@/lib/api/types';
import { isLive } from '@/lib/payments/environment';

const successfulStatuses = ['approved', 'paid', 'captured', 'succeeded'];

export default async function PaymentsPage({
    searchParams,
}: {
    searchParams: Promise<{ payment?: string; q?: string; focus?: string }>;
}) {
    const { payment, q = '', focus } = await searchParams;
    const highlightedPaymentId = focus ?? payment;
    // Tudo numa leva só; as permissões decidem depois o que entra na tela.
    const [permissions, allPayments, allCustomers, allGateways, refunds] = await Promise.all([
        currentPermissions(),
        apiFetch<Payment[]>('/api/v1/payments'),
        apiFetchIfAllowed<Customer[]>('/api/v1/customers', []),
        apiFetchIfAllowed<GatewayConnection[]>('/api/v1/gateway-connections', []),
        apiFetch<Refund[]>('/api/v1/refunds').catch(() => [] as Refund[]),
    ]);
    const customers = permissions.has('products.read') ? allCustomers : [];
    const gateways = permissions.has('gateway_connections.manage') ? allGateways : [];
    const currency = allPayments[0]?.currency ?? 'BRL';
    // Os indicadores contam só a operação real; a lista abaixo mostra também os testes.
    const payments = allPayments.filter(isLive);
    const approved = payments.filter((payment) => successfulStatuses.includes(payment.status));
    const received = approved.reduce((sum, payment) => sum + payment.capturedMinor, 0);
    const refunded = payments.reduce((sum, payment) => sum + payment.refundedMinor, 0);
    const pending = payments.filter((payment) =>
        ['pending', 'processing', 'authorized'].includes(payment.status),
    );
    const failed = payments.filter((payment) =>
        ['rejected', 'failed', 'canceled'].includes(payment.status),
    );

    return (
        <>
            <PageHeader
                eyebrow="Financeiro"
                title="Vendas e pagamentos"
                description="Acompanhe as transações processadas pelos gateways conectados."
            />
            <section
                data-tour="page-summary"
                className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            >
                <SummaryCard
                    label="Volume recebido"
                    value={money(received, currency)}
                    detail={`${approved.length} pagamentos aprovados`}
                    icon="card"
                />
                <SummaryCard
                    label="Taxa de aprovação"
                    value={percentage(payments.length ? approved.length / payments.length : 0)}
                    detail={`${payments.length} tentativas processadas`}
                    icon="chart"
                />
                <SummaryCard
                    label="Em processamento"
                    value={String(pending.length)}
                    detail={money(
                        pending.reduce((sum, payment) => sum + payment.amountMinor, 0),
                        currency,
                    )}
                    icon="clock"
                />
                <SummaryCard
                    label="Falhas e devoluções"
                    value={String(failed.length)}
                    detail={`${money(refunded, currency)} reembolsados`}
                    icon="refund"
                />
            </section>
            <PaymentsTable
                key={`${q}:${highlightedPaymentId ?? ''}`}
                payments={allPayments}
                customers={customers}
                gateways={gateways}
                highlightedPaymentId={highlightedPaymentId}
                initialQuery={q}
                canRefund={permissions.has('payments.refund')}
                refunds={refunds}
            />
        </>
    );
}

function money(value: number, currency: string) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(value / 100);
}

function percentage(value: number) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'percent',
        maximumFractionDigits: 1,
    }).format(value);
}
