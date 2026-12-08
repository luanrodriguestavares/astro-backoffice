import Link from 'next/link';

import { AdminPartnersNav } from '@/components/partners/admin/admin-partners-nav';
import { Panel, PartnerEmpty, Pill, tableClass } from '@/components/partners/partner-ui';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import { commissionKindLabel, money, percent, shortDate } from '@/lib/partners/format';
import type { AdminCommissionRow } from '@/lib/partners/types';

export default async function AdminPartnerCommissionsPage({
    searchParams,
}: {
    searchParams: Promise<{ kind?: string }>;
}) {
    const { kind } = await searchParams;
    const rows = await apiFetch<AdminCommissionRow[]>(
        `/api/v1/admin/partners/commissions${kind ? `?kind=${encodeURIComponent(kind)}` : ''}`,
    );
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Auditoria de comissões"
                description="Todos os lançamentos do programa. Cada pagamento confirmado gera no máximo uma comissão; estornos e chargebacks entram como reversão."
            />
            <AdminPartnersNav current="/admin/partners/commissions" />
            <Panel
                title="Lançamentos"
                actions={
                    <div className="flex gap-1">
                        {[
                            ['', 'Todos'],
                            ['commission', 'Comissões'],
                            ['reversal', 'Reversões'],
                            ['adjustment', 'Ajustes'],
                        ].map(([value, label]) => (
                            <Link
                                key={value}
                                href={`/admin/partners/commissions${value ? `?kind=${value}` : ''}`}
                                className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${(kind ?? '') === value ? 'bg-surface-muted text-foreground' : 'text-muted'}`}
                            >
                                {label}
                            </Link>
                        ))}
                    </div>
                }
            >
                {rows.length === 0 ? (
                    <PartnerEmpty
                        icon="coins"
                        title="Sem lançamentos"
                        description="Comissões aparecem quando empresas indicadas pagam a mensalidade do Astro."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Data</th>
                                    <th>Parceiro</th>
                                    <th>Tipo</th>
                                    <th>Plano</th>
                                    <th>Base</th>
                                    <th>Taxa</th>
                                    <th>Valor</th>
                                    <th>Situação</th>
                                    <th>Pagamento</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => (
                                    <tr key={row.id}>
                                        <td>{shortDate(row.occurredAt)}</td>
                                        <td>
                                            <Link
                                                href={`/admin/partners/${row.partnerId}`}
                                                className="font-medium hover:text-brand-strong"
                                            >
                                                {row.partnerName}
                                            </Link>
                                        </td>
                                        <td>{commissionKindLabel[row.kind] ?? row.kind}</td>
                                        <td className="text-muted">{row.planCode ?? '—'}</td>
                                        <td>
                                            {row.baseAmountMinor ? money(row.baseAmountMinor) : '—'}
                                        </td>
                                        <td>{row.rateBps ? percent(row.rateBps) : '—'}</td>
                                        <td
                                            className={`font-semibold ${row.amountMinor < 0 ? 'text-danger' : ''}`}
                                        >
                                            {money(row.amountMinor)}
                                        </td>
                                        <td>
                                            <Pill
                                                tone={
                                                    row.status === 'available'
                                                        ? 'success'
                                                        : 'warning'
                                                }
                                            >
                                                {row.status === 'available'
                                                    ? 'Liberada'
                                                    : `Libera ${shortDate(row.availableAt)}`}
                                            </Pill>
                                        </td>
                                        <td className="font-mono text-[10.5px] text-muted">
                                            {row.providerPaymentId ?? row.description ?? '—'}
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
