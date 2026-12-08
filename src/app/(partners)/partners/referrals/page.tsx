import { Panel, PartnerEmpty, Pill, tableClass } from '@/components/partners/partner-ui';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import { money, shortDate, subscriptionLabel } from '@/lib/partners/format';
import type { PartnerReferral } from '@/lib/partners/types';

export const metadata = { title: 'Minhas indicações' };

export default async function PartnerReferralsPage() {
    const referrals = await apiFetch<PartnerReferral[]>('/api/v1/partners/me/referrals');
    const paying = referrals.filter((item) => item.subscriptionStatus === 'active').length;
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Minhas indicações"
                description="Empresas que entraram pelo seu código. Por privacidade, mostramos só o início do nome e nenhum dado de cadastro ou de vendas."
            />
            <Panel
                title={`${String(referrals.length)} ${referrals.length === 1 ? 'empresa indicada' : 'empresas indicadas'}`}
                description={`${String(paying)} pagando o Astro hoje.`}
            >
                {referrals.length === 0 ? (
                    <PartnerEmpty
                        icon="users"
                        title="Nenhuma indicação ainda"
                        description="Assim que uma empresa criar a conta pelo seu link ou código, ela aparece aqui com o plano e a situação da assinatura."
                        action={{ label: 'Pegar meu link', href: '/partners/links' }}
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Empresa</th>
                                    <th>Plano</th>
                                    <th>Situação</th>
                                    <th>Indicada em</th>
                                    <th>Primeiro pagamento</th>
                                    <th className="text-right">Comissão gerada</th>
                                </tr>
                            </thead>
                            <tbody>
                                {referrals.map((referral) => (
                                    <tr key={referral.id}>
                                        <td>
                                            <span className="font-semibold">{referral.name}</span>
                                            {referral.code && (
                                                <span className="ml-2 font-mono text-[10.5px] text-muted">
                                                    {referral.code}
                                                </span>
                                            )}
                                        </td>
                                        <td>{referral.plan ?? '—'}</td>
                                        <td>
                                            <Pill tone={statusTone(referral.subscriptionStatus)}>
                                                {subscriptionLabel[
                                                    referral.subscriptionStatus ?? ''
                                                ] ?? 'Sem assinatura'}
                                            </Pill>
                                        </td>
                                        <td>{shortDate(referral.referredAt)}</td>
                                        <td>{shortDate(referral.firstPaymentAt)}</td>
                                        <td className="text-right font-semibold tabular-nums">
                                            {money(referral.commissionMinor)}
                                            <span className="block text-[10.5px] font-normal text-muted">
                                                {referral.payments}{' '}
                                                {referral.payments === 1
                                                    ? 'pagamento'
                                                    : 'pagamentos'}
                                            </span>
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

function statusTone(status: string | null) {
    if (status === 'active') return 'success' as const;
    if (status === 'past_due' || status === 'pending') return 'warning' as const;
    if (status === 'canceled') return 'danger' as const;
    return 'neutral' as const;
}
