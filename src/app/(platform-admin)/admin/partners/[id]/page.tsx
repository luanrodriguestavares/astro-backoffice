import Link from 'next/link';

import { AdminAction } from '@/components/partners/admin/admin-action';
import {
    BadgeMedal,
    Panel,
    PartnerEmpty,
    Pill,
    tableClass,
} from '@/components/partners/partner-ui';
import { AdminMetric } from '@/components/platform-admin/admin-ui';
import { Icon } from '@/components/ui/icon';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import {
    commissionKindLabel,
    money,
    partnerStatusLabel,
    partnerStatusTone,
    payoutLabel,
    percent,
    shortDate,
    subscriptionLabel,
} from '@/lib/partners/format';
import type { AdminPartnerDetail } from '@/lib/partners/types';

const reasonField = {
    name: 'reason',
    label: 'Motivo (fica na auditoria)',
    type: 'textarea' as const,
    required: true,
};

export default async function AdminPartnerPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const detail = await apiFetch<AdminPartnerDetail>(
        `/api/v1/admin/partners/${encodeURIComponent(id)}`,
    );
    const { partner, terms, customTerms, balance } = detail;
    const base = `/${encodeURIComponent(id)}`;
    const statusAction = (
        status: 'active' | 'rejected' | 'suspended',
        label: string,
        tone: 'primary' | 'secondary' | 'danger',
        description: string,
    ) => (
        <AdminAction
            label={label}
            title={label}
            description={description}
            tone={tone}
            size="md"
            path={`${base}/status`}
            fields={[reasonField]}
            extra={{ status }}
        />
    );
    return (
        <div className="astro-themed-page">
            <Link
                href="/admin/partners"
                className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted hover:text-foreground"
            >
                <Icon name="arrow-right" className="size-3.5 rotate-180" />
                Parceiros
            </Link>
            <PageHeader
                eyebrow={
                    <Pill tone={partnerStatusTone[partner.status]}>
                        {partnerStatusLabel[partner.status]}
                    </Pill>
                }
                title={partner.displayName}
                description={`${partner.handle ? `@${partner.handle} · ` : ''}${partner.email ?? ''} · ${partner.area}${partner.city ? ` · ${partner.city}` : ''}`}
                actions={
                    <div className="flex flex-wrap gap-2">
                        {partner.status === 'pending' && (
                            <>
                                {statusAction(
                                    'active',
                                    'Aprovar',
                                    'primary',
                                    'Gera o @handle e o primeiro código, congela as condições atuais e avisa por e-mail.',
                                )}
                                {statusAction(
                                    'rejected',
                                    'Recusar',
                                    'danger',
                                    'A pessoa vê o motivo no painel e recebe um e-mail.',
                                )}
                            </>
                        )}
                        {partner.status === 'active' &&
                            statusAction(
                                'suspended',
                                'Suspender',
                                'danger',
                                'Novas comissões param enquanto a parceria estiver suspensa.',
                            )}
                        {(partner.status === 'suspended' || partner.status === 'rejected') &&
                            statusAction(
                                'active',
                                'Reativar',
                                'primary',
                                'Volta a gerar comissões a partir dos próximos pagamentos.',
                            )}
                    </div>
                }
            />

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <AdminMetric
                    label="Comissão total"
                    value={money(balance.earnedMinor)}
                    detail={`Categoria ${detail.category}`}
                    icon="coins"
                />
                <AdminMetric
                    label="Em liberação"
                    value={money(balance.pendingMinor)}
                    detail={`${String(terms.holdDays)} dias após cada pagamento`}
                    icon="clock"
                    tone="warning"
                />
                <AdminMetric
                    label="Disponível"
                    value={money(balance.availableMinor)}
                    detail={`${money(balance.reservedMinor)} reservado em saque`}
                    icon="check"
                    tone="success"
                />
                <AdminMetric
                    label="Já pago"
                    value={money(balance.paidMinor)}
                    detail={`${String(detail.payouts.filter((p) => p.status === 'paid').length)} saques pagos`}
                    icon="card"
                />
            </div>

            <div className="mt-5 grid gap-5 xl:grid-cols-2">
                <Panel
                    title="Condições comerciais"
                    description="Vazio = segue a regra global. Mudanças valem para os próximos pagamentos."
                    actions={
                        <AdminAction
                            label="Editar"
                            icon="edit"
                            title="Condições deste parceiro"
                            description="Deixe em branco para usar a regra global. O que já foi gerado não muda."
                            method="PUT"
                            path={`${base}/terms`}
                            fields={[
                                {
                                    name: 'commissionBps',
                                    label: 'Comissão',
                                    type: 'percent',
                                    defaultValue: customTerms.commissionBps,
                                },
                                {
                                    name: 'discountBps',
                                    label: 'Desconto do indicado',
                                    type: 'percent',
                                    defaultValue: customTerms.discountBps,
                                },
                                {
                                    name: 'discountMonths',
                                    label: 'Meses com desconto',
                                    type: 'number',
                                    defaultValue: customTerms.discountMonths,
                                },
                                {
                                    name: 'holdDays',
                                    label: 'Dias até liberar',
                                    type: 'number',
                                    defaultValue: customTerms.holdDays,
                                },
                                {
                                    name: 'minPayoutMinor',
                                    label: 'Saque mínimo',
                                    type: 'money',
                                    defaultValue: customTerms.minPayoutMinor,
                                },
                                reasonField,
                            ]}
                        />
                    }
                >
                    <dl className="grid grid-cols-2 gap-4 p-5 text-[12.5px] sm:grid-cols-3 sm:p-6">
                        <Term
                            label="Comissão"
                            value={percent(terms.commissionBps)}
                            custom={customTerms.commissionBps !== null}
                        />
                        <Term
                            label="Desconto do indicado"
                            value={`${percent(terms.discountBps)} · ${String(terms.discountMonths)} meses`}
                            custom={
                                customTerms.discountBps !== null ||
                                customTerms.discountMonths !== null
                            }
                        />
                        <Term
                            label="Liberação"
                            value={`${String(terms.holdDays)} dias`}
                            custom={customTerms.holdDays !== null}
                        />
                        <Term
                            label="Saque mínimo"
                            value={money(terms.minPayoutMinor)}
                            custom={customTerms.minPayoutMinor !== null}
                        />
                        <Term
                            label="Termos aceitos"
                            value={
                                detail.termsAcceptances[0]
                                    ? `v${detail.termsAcceptances[0].version}`
                                    : '—'
                            }
                        />
                        <Term
                            label="Pix"
                            value={
                                partner.pixKey
                                    ? `${partner.pixKeyType ?? ''} · ${partner.pixKey}`
                                    : 'Não cadastrado'
                            }
                        />
                    </dl>
                </Panel>

                <Panel
                    title="Inscrição"
                    actions={
                        <AdminAction
                            label="Ajuste manual"
                            icon="coins"
                            title="Lançar ajuste"
                            description="Crédito (positivo) ou débito (negativo) no extrato do parceiro. Fica auditado e visível para ele."
                            path={`${base}/adjustments`}
                            fields={[
                                {
                                    name: 'amountMinor',
                                    label: 'Valor',
                                    type: 'money',
                                    required: true,
                                    hint: 'Use sinal de menos para débito. Ex.: -25,00',
                                },
                                { name: 'description', label: 'Descrição', required: true },
                            ]}
                        />
                    }
                >
                    <dl className="grid gap-3 p-5 text-[12.5px] sm:p-6">
                        <Term label="Público" value={partner.audience ?? '—'} />
                        <Term label="WhatsApp" value={partner.phone ?? '—'} />
                        <Term
                            label="Redes"
                            value={Object.values(partner.social).join(' · ') || '—'}
                        />
                        <Term
                            label="Inscrito em"
                            value={`${shortDate(partner.createdAt)}${partner.approvedAt ? ` · aprovado em ${shortDate(partner.approvedAt)}` : ''}`}
                        />
                        {partner.reviewNote && (
                            <Term label="Última nota da análise" value={partner.reviewNote} />
                        )}
                    </dl>
                </Panel>
            </div>

            <Panel
                title="Códigos"
                className="mt-5"
                actions={
                    <AdminAction
                        label="Novo código"
                        icon="plus"
                        title="Criar código"
                        path={`${base}/codes`}
                        fields={[
                            {
                                name: 'code',
                                label: 'Código',
                                required: true,
                                placeholder: 'PARCEIRO10',
                            },
                            { name: 'campaign', label: 'Campanha' },
                        ]}
                        dropEmpty
                    />
                }
            >
                {detail.codes.length === 0 ? (
                    <PartnerEmpty
                        icon="link"
                        title="Sem códigos"
                        description="O primeiro código é criado na aprovação."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Código</th>
                                    <th>Campanha</th>
                                    <th>Visitas</th>
                                    <th>Status</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {detail.codes.map((code) => (
                                    <tr key={code.id}>
                                        <td className="font-mono font-semibold">{code.code}</td>
                                        <td className="text-muted">{code.campaign ?? '—'}</td>
                                        <td>{code.visits}</td>
                                        <td>
                                            <Pill
                                                tone={
                                                    code.status === 'active' ? 'success' : 'neutral'
                                                }
                                            >
                                                {code.status === 'active' ? 'Ativo' : 'Arquivado'}
                                            </Pill>
                                        </td>
                                        <td className="text-right">
                                            <AdminAction
                                                label={
                                                    code.status === 'active'
                                                        ? 'Arquivar'
                                                        : 'Reativar'
                                                }
                                                title={`${code.status === 'active' ? 'Arquivar' : 'Reativar'} ${code.code}`}
                                                description="Indicações já feitas continuam com o parceiro."
                                                path={`/codes/${encodeURIComponent(code.id)}/status`}
                                                extra={{
                                                    status:
                                                        code.status === 'active'
                                                            ? 'archived'
                                                            : 'active',
                                                }}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>

            <Panel
                title="Empresas indicadas"
                description="A indicação pertence à empresa. Correções exigem motivo e ficam na auditoria."
                className="mt-5"
                actions={
                    <AdminAction
                        label="Vincular empresa"
                        icon="plus"
                        title="Vincular empresa a este parceiro"
                        description="Use só para corrigir uma indicação perdida. Empresas já indicadas por outro parceiro são recusadas."
                        path={`${base}/referrals`}
                        fields={[
                            {
                                name: 'organizationId',
                                label: 'ID da organização (org_…)',
                                required: true,
                            },
                            reasonField,
                        ]}
                    />
                }
            >
                {detail.referrals.length === 0 ? (
                    <PartnerEmpty
                        icon="users"
                        title="Nenhuma empresa indicada"
                        description="Empresas que se cadastrarem com um código deste parceiro aparecem aqui."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Empresa</th>
                                    <th>Plano</th>
                                    <th>Assinatura</th>
                                    <th>Origem</th>
                                    <th>Comissão gerada</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {detail.referrals.map((referral) => (
                                    <tr key={referral.id}>
                                        <td>
                                            <span className="font-medium">
                                                {referral.organization}
                                            </span>
                                            <span className="block font-mono text-[10.5px] text-muted">
                                                {referral.organizationId}
                                            </span>
                                        </td>
                                        <td>{referral.plan ?? '—'}</td>
                                        <td>
                                            {subscriptionLabel[
                                                referral.subscriptionStatus ?? 'not_paying'
                                            ] ?? referral.subscriptionStatus}
                                        </td>
                                        <td className="text-muted">
                                            {referral.source === 'admin'
                                                ? 'Vínculo manual'
                                                : 'Cadastro'}{' '}
                                            · {shortDate(referral.createdAt)}
                                        </td>
                                        <td>{money(referral.commissionMinor)}</td>
                                        <td className="text-right">
                                            {referral.commissionMinor === 0 && (
                                                <AdminAction
                                                    label="Desvincular"
                                                    tone="danger"
                                                    title={`Desvincular ${referral.organization}`}
                                                    description="Só é possível enquanto a indicação não gerou comissões."
                                                    path={`/referrals/${encodeURIComponent(referral.id)}/detach`}
                                                    fields={[reasonField]}
                                                />
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>

            <Panel
                title="Extrato"
                description="Lançamentos são imutáveis: correções entram como reversão ou ajuste."
                className="mt-5"
            >
                {detail.commissions.length === 0 ? (
                    <PartnerEmpty
                        icon="coins"
                        title="Sem lançamentos"
                        description="Comissões surgem quando uma empresa indicada paga a mensalidade do Astro."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Data</th>
                                    <th>Tipo</th>
                                    <th>Descrição</th>
                                    <th>Base</th>
                                    <th>Taxa</th>
                                    <th>Valor</th>
                                    <th>Libera em</th>
                                </tr>
                            </thead>
                            <tbody>
                                {detail.commissions.map((entry) => (
                                    <tr key={entry.id}>
                                        <td>{shortDate(entry.occurredAt)}</td>
                                        <td>{commissionKindLabel[entry.kind] ?? entry.kind}</td>
                                        <td className="text-muted">{entry.description ?? '—'}</td>
                                        <td>
                                            {entry.baseAmountMinor
                                                ? money(entry.baseAmountMinor)
                                                : '—'}
                                        </td>
                                        <td>{entry.rateBps ? percent(entry.rateBps) : '—'}</td>
                                        <td
                                            className={`font-semibold ${entry.amountMinor < 0 ? 'text-danger' : ''}`}
                                        >
                                            {money(entry.amountMinor)}
                                        </td>
                                        <td className="text-muted">
                                            {shortDate(entry.availableAt)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Panel>

            <div className="mt-5 grid gap-5 xl:grid-cols-2">
                <Panel title="Saques">
                    {detail.payouts.length === 0 ? (
                        <PartnerEmpty
                            icon="card"
                            title="Nenhum saque"
                            description="Pedidos de saque aparecem aqui e na aba Saques."
                        />
                    ) : (
                        <ul className="divide-y divide-border">
                            {detail.payouts.map((payout) => (
                                <li
                                    key={payout.id}
                                    className="flex items-center justify-between px-5 py-3 text-[12.5px]"
                                >
                                    <span>
                                        {money(payout.amountMinor)}{' '}
                                        <span className="text-muted">
                                            · {shortDate(payout.requestedAt)}
                                        </span>
                                    </span>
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
                                </li>
                            ))}
                        </ul>
                    )}
                </Panel>
                <Panel
                    title="Insígnias"
                    description="Conceder ou revogar manualmente fica registrado na auditoria."
                >
                    <ul className="divide-y divide-border">
                        {detail.badges.map((badge) => (
                            <li key={badge.code} className="flex items-center gap-3 px-5 py-2.5">
                                <BadgeMedal
                                    name={badge.name}
                                    code={badge.code}
                                    rarity={badge.rarity}
                                    imageUrl={badge.imageUrl}
                                    earned={badge.earned}
                                    size="sm"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[12.5px] font-semibold">
                                        {badge.name}
                                    </span>
                                    <span className="block truncate text-[11px] text-muted">
                                        {badge.earned
                                            ? `Desde ${shortDate(badge.awardedAt)}`
                                            : badge.criteria}
                                    </span>
                                </span>
                                <AdminAction
                                    label={badge.earned ? 'Revogar' : 'Conceder'}
                                    tone={badge.earned ? 'danger' : 'secondary'}
                                    title={`${badge.earned ? 'Revogar' : 'Conceder'} “${badge.name}”`}
                                    path={`${base}/badges/${encodeURIComponent(badge.code)}`}
                                    fields={[{ name: 'note', label: 'Motivo', required: true }]}
                                    extra={{ action: badge.earned ? 'revoke' : 'grant' }}
                                />
                            </li>
                        ))}
                    </ul>
                </Panel>
            </div>
        </div>
    );
}

function Term({
    label,
    value,
    custom = false,
}: {
    label: string;
    value: string;
    custom?: boolean;
}) {
    return (
        <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-[.08em] text-muted">
                {label}
                {custom && <span className="ml-1.5 text-brand-strong">· personalizado</span>}
            </dt>
            <dd className="mt-1 break-words">{value}</dd>
        </div>
    );
}
