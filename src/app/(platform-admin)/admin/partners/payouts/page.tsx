import Link from 'next/link';

import { AdminAction } from '@/components/partners/admin/admin-action';
import { AdminPartnersNav } from '@/components/partners/admin/admin-partners-nav';
import { Panel, PartnerEmpty, Pill, tableClass } from '@/components/partners/partner-ui';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import { money, payoutLabel, shortDate } from '@/lib/partners/format';
import type { AdminPayoutRow } from '@/lib/partners/types';

export default async function AdminPartnerPayoutsPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string }>;
}) {
    const { status = 'requested' } = await searchParams;
    const payouts = await apiFetch<AdminPayoutRow[]>(
        `/api/v1/admin/partners/payouts${status === 'all' ? '' : `?status=${encodeURIComponent(status)}`}`,
    );
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Saques"
                description="Pague por Pix fora do Astro e registre o comprovante aqui. Recusar devolve o valor ao saldo do parceiro."
            />
            <AdminPartnersNav current="/admin/partners/payouts" />
            <Panel
                actions={
                    <div className="flex gap-1">
                        {[
                            ['requested', 'Abertos'],
                            ['paid', 'Pagos'],
                            ['rejected', 'Recusados'],
                            ['all', 'Todos'],
                        ].map(([value, label]) => (
                            <Link
                                key={value}
                                href={`/admin/partners/payouts?status=${value}`}
                                className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${status === value ? 'bg-surface-muted text-foreground' : 'text-muted'}`}
                            >
                                {label}
                            </Link>
                        ))}
                    </div>
                }
                title="Pedidos de saque"
            >
                {payouts.length === 0 ? (
                    <PartnerEmpty
                        icon="card"
                        title="Nada por aqui"
                        description="Quando um parceiro pedir saque, o pedido aparece nesta lista."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Parceiro</th>
                                    <th>Valor</th>
                                    <th>Chave Pix</th>
                                    <th>Pedido</th>
                                    <th>Status</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {payouts.map((payout) => (
                                    <tr key={payout.id}>
                                        <td>
                                            <Link
                                                href={`/admin/partners/${payout.partnerId}`}
                                                className="font-semibold hover:text-brand-strong"
                                            >
                                                {payout.partnerName}
                                            </Link>
                                        </td>
                                        <td className="font-semibold">
                                            {money(payout.amountMinor)}
                                        </td>
                                        <td className="font-mono text-[11.5px]">
                                            {payout.pixKey
                                                ? `${payout.pixKeyType ?? ''} · ${payout.pixKey}`
                                                : '—'}
                                        </td>
                                        <td className="text-muted">
                                            {shortDate(payout.requestedAt)}
                                        </td>
                                        <td>
                                            <Pill
                                                tone={
                                                    payout.status === 'paid'
                                                        ? 'success'
                                                        : payout.status === 'requested'
                                                          ? 'warning'
                                                          : 'neutral'
                                                }
                                            >
                                                {payoutLabel[payout.status] ?? payout.status}
                                            </Pill>
                                            {payout.receiptUrl && (
                                                <a
                                                    href={payout.receiptUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="ml-2 text-[11px] font-semibold text-brand-strong"
                                                >
                                                    Comprovante
                                                </a>
                                            )}
                                        </td>
                                        <td className="text-right">
                                            {payout.status === 'requested' && (
                                                <span className="inline-flex gap-1.5">
                                                    <AdminAction
                                                        label="Marcar pago"
                                                        tone="primary"
                                                        title={`Pagamento de ${money(payout.amountMinor)} para ${payout.partnerName}`}
                                                        description="Faça o Pix para a chave mostrada e registre o comprovante. O parceiro é avisado por e-mail."
                                                        path={`/payouts/${encodeURIComponent(payout.id)}/decision`}
                                                        fields={[
                                                            {
                                                                name: 'receiptUrl',
                                                                label: 'Link do comprovante',
                                                                type: 'url',
                                                                required: true,
                                                            },
                                                            { name: 'note', label: 'Observação' },
                                                        ]}
                                                        extra={{ status: 'paid' }}
                                                        dropEmpty
                                                    />
                                                    <AdminAction
                                                        label="Recusar"
                                                        tone="danger"
                                                        title="Recusar saque"
                                                        description="O valor volta ao saldo disponível do parceiro."
                                                        path={`/payouts/${encodeURIComponent(payout.id)}/decision`}
                                                        fields={[
                                                            {
                                                                name: 'note',
                                                                label: 'Motivo (o parceiro vê)',
                                                                required: true,
                                                            },
                                                        ]}
                                                        extra={{ status: 'rejected' }}
                                                    />
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>
        </div>
    );
}
