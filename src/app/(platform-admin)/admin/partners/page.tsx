import Link from 'next/link';

import { AdminAction } from '@/components/partners/admin/admin-action';
import { AdminPartnersNav } from '@/components/partners/admin/admin-partners-nav';
import { Panel, PartnerEmpty, Pill, tableClass } from '@/components/partners/partner-ui';
import { AdminMetric } from '@/components/platform-admin/admin-ui';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import {
    money,
    partnerStatusLabel,
    partnerStatusTone as statusTone,
    shortDate,
} from '@/lib/partners/format';
import type { AdminPartnerRow, AdminPartnersOverview } from '@/lib/partners/types';

export default async function AdminPartnersPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string; search?: string }>;
}) {
    const { status, search } = await searchParams;
    const query = new URLSearchParams();
    if (status) query.set('status', status);
    if (search) query.set('search', search);
    const [overview, partners] = await Promise.all([
        apiFetch<AdminPartnersOverview>('/api/v1/admin/partners/overview'),
        apiFetch<AdminPartnerRow[]>(`/api/v1/admin/partners?${query.toString()}`),
    ]);
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Programa de parceiros"
                description="Aprove parceiros, acompanhe indicações, receita gerada, comissões e saques."
                actions={
                    <AdminAction
                        size="md"
                        tone="primary"
                        icon="plus"
                        label="Cadastrar parceiro"
                        title="Cadastrar parceiro"
                        description="A pessoa precisa ter uma conta no Astro. O cadastro entra em análise; aprove em seguida."
                        path=""
                        fields={[
                            {
                                name: 'email',
                                label: 'E-mail da conta',
                                type: 'email',
                                required: true,
                            },
                            { name: 'displayName', label: 'Nome público', required: true },
                            { name: 'area', label: 'Área de atuação', required: true },
                            { name: 'city', label: 'Cidade' },
                        ]}
                        dropEmpty
                    />
                }
            />
            <AdminPartnersNav current="/admin/partners" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <AdminMetric
                    label="Parceiros ativos"
                    value={overview.partners.active}
                    detail={`${String(overview.partners.pending)} em análise · ${String(overview.partners.suspended)} suspensos`}
                    icon="star"
                    tone={overview.partners.pending > 0 ? 'warning' : 'brand'}
                />
                <AdminMetric
                    label="Empresas indicadas"
                    value={overview.referrals}
                    detail={`${String(overview.conversions)} já pagaram · ${String(overview.activeClients)} pagando hoje`}
                    icon="users"
                />
                <AdminMetric
                    label="Receita das indicações"
                    value={money(overview.revenueMinor)}
                    detail="Mensalidades pagas por empresas indicadas"
                    icon="chart"
                    tone="success"
                />
                <AdminMetric
                    label="Comissões"
                    value={money(overview.commissions.earnedMinor)}
                    detail={`${money(overview.commissions.availableMinor)} disponível · ${String(overview.openPayouts)} saques abertos`}
                    icon="coins"
                    tone={overview.openPayouts > 0 ? 'warning' : 'brand'}
                />
            </div>

            {overview.byPlan.length > 0 && (
                <Panel title="Indicações por plano" className="mt-5">
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Plano</th>
                                    <th>Empresas</th>
                                    <th>Receita gerada</th>
                                </tr>
                            </thead>
                            <tbody>
                                {overview.byPlan.map((row) => (
                                    <tr key={row.plan}>
                                        <td className="font-medium">{row.plan}</td>
                                        <td>{row.clients}</td>
                                        <td>{money(row.revenueMinor)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Panel>
            )}

            <Panel
                title="Parceiros"
                className="mt-5"
                actions={
                    <form className="flex flex-wrap gap-2">
                        <select
                            name="status"
                            defaultValue={status ?? ''}
                            className="h-9 rounded-full border border-border bg-[var(--control-bg)] px-3 text-[12px]"
                        >
                            <option value="">Todos</option>
                            {Object.entries(partnerStatusLabel).map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                        <input
                            name="search"
                            defaultValue={search ?? ''}
                            placeholder="Nome, @handle ou e-mail"
                            className="h-9 w-52 rounded-full border border-border bg-[var(--control-bg)] px-3 text-[12px]"
                        />
                        <button className="h-9 rounded-full bg-surface-muted px-4 text-[12px] font-semibold">
                            Filtrar
                        </button>
                    </form>
                }
            >
                {partners.length === 0 ? (
                    <PartnerEmpty
                        icon="star"
                        title="Nenhum parceiro aqui"
                        description="Inscrições feitas pela página do Astro Partners aparecem nesta lista para análise."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Parceiro</th>
                                    <th>Status</th>
                                    <th>Área</th>
                                    <th>Indicações</th>
                                    <th>Comissões</th>
                                    <th>Inscrição</th>
                                </tr>
                            </thead>
                            <tbody>
                                {partners.map((partner) => (
                                    <tr key={partner.id}>
                                        <td>
                                            <Link
                                                href={`/admin/partners/${partner.id}`}
                                                className="font-semibold hover:text-brand-strong"
                                            >
                                                {partner.displayName}
                                            </Link>
                                            <span className="block text-[11px] text-muted">
                                                {partner.handle ? `@${partner.handle} · ` : ''}
                                                {partner.email}
                                            </span>
                                        </td>
                                        <td>
                                            <Pill tone={statusTone[partner.status]}>
                                                {partnerStatusLabel[partner.status]}
                                            </Pill>
                                        </td>
                                        <td className="text-muted">{partner.area}</td>
                                        <td>{partner.referrals}</td>
                                        <td>{money(partner.earnedMinor)}</td>
                                        <td className="text-muted">
                                            {shortDate(partner.createdAt)}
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
