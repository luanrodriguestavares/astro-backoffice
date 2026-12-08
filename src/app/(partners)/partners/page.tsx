import Link from 'next/link';

import { BadgeUnlock } from '@/components/partners/badge-unlock';
import { CopyButton } from '@/components/partners/copy-button';
import { BadgeMedal, Panel, PartnerEmpty } from '@/components/partners/partner-ui';
import { Icon } from '@/components/ui/icon';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { landingPublicUrl } from '@/lib/api/config';
import { apiFetch } from '@/lib/api/server';
import { money, monthLabel, percent, referralLink, shortDate } from '@/lib/partners/format';
import type { PartnerOverview } from '@/lib/partners/types';

export default async function PartnerOverviewPage() {
    const overview = await apiFetch<PartnerOverview>('/api/v1/partners/me/overview');
    const { balance, terms, category } = overview;
    const link = overview.primaryCode
        ? referralLink(landingPublicUrl(), overview.primaryCode)
        : null;
    const firstName = overview.partner.displayName.split(/\s+/)[0] ?? overview.partner.displayName;
    const peak = Math.max(1, ...overview.months.map((month) => month.amountMinor));
    const isNew = overview.referrals === 0;

    return (
        <div className="astro-themed-page">
            <BadgeUnlock badges={overview.unseenBadges} />
            <PageHeader
                eyebrow={`Astro Partners · ${category.name}`}
                title={isNew ? `Boas-vindas, ${firstName}.` : `Olá, ${firstName}.`}
                description={
                    isNew
                        ? 'Sua parceria está ativa. Compartilhe seu link e acompanhe aqui cada empresa que entrar pelo seu código.'
                        : 'Sua receita recorrente, suas indicações e o que está para ser liberado.'
                }
            />

            {isNew && link && (
                <WelcomeSteps link={link} code={overview.primaryCode ?? ''} terms={terms} />
            )}

            <section className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                <article
                    data-variant="final"
                    className="aurora-block grid gap-7 p-6 sm:p-8 xl:grid-cols-[minmax(0,1fr)_minmax(220px,.72fr)] xl:items-end"
                >
                    <div>
                        <p className="aurora-eyebrow">Receita recorrente estimada</p>
                        <p className="mt-4 text-[40px] font-semibold leading-none tracking-[-.06em] text-[#f4f4f4] sm:text-[46px]">
                            {money(overview.recurringMinor)}
                            <span className="aurora-accent ml-1 text-[14px] font-medium tracking-normal">
                                /mês
                            </span>
                        </p>
                        <p className="mt-4 max-w-sm text-[12.5px] leading-5 text-[#c4d2ca]">
                            {percent(terms.commissionBps)} da mensalidade de{' '}
                            {overview.activeClients}{' '}
                            {overview.activeClients === 1 ? 'cliente ativo' : 'clientes ativos'},
                            enquanto continuarem pagando.
                        </p>
                        <Link href="/partners/payouts" className="aurora-cta mt-6">
                            Sacar por Pix
                            <Icon name="arrow-right" className="size-4 -rotate-45" />
                        </Link>
                    </div>
                    <dl className="partner-aurora-surface space-y-1 rounded-[22px] p-2">
                        <BalanceItem label="Disponível" value={money(balance.availableMinor)} />
                        <BalanceItem label="Em liberação" value={money(balance.pendingMinor)} />
                        <BalanceItem label="Já recebido" value={money(balance.paidMinor)} />
                    </dl>
                </article>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <StatCard
                        label="Indicações"
                        value={String(overview.referrals)}
                        detail={`${overview.visits} visitas nos seus links`}
                        icon="link"
                        href="/partners/referrals"
                        sparkline={overview.months.map((month) => month.amountMinor)}
                    />
                    <StatCard
                        label="Conversões"
                        value={String(overview.conversions)}
                        detail="Empresas que já pagaram"
                        icon="check-circle"
                        href="/partners/referrals"
                        tone="success"
                    />
                    <StatCard
                        label="Clientes ativos"
                        value={String(overview.activeClients)}
                        detail="Pagando o Astro hoje"
                        icon="users"
                        href="/partners/referrals"
                    />
                    <StatCard
                        label="Comissões acumuladas"
                        value={money(balance.earnedMinor)}
                        detail="Líquidas de estornos"
                        icon="coins"
                        href="/partners/commissions"
                        tone="success"
                    />
                </div>
            </section>

            <section className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,.6fr)]">
                <Panel
                    title="Comissões por mês"
                    description="Últimos 12 meses, já descontadas as reversões."
                >
                    {overview.months.every((month) => month.amountMinor === 0) ? (
                        <PartnerEmpty
                            icon="chart"
                            title="Seu gráfico começa na primeira venda"
                            description="Quando uma empresa indicada pagar o primeiro plano, a comissão aparece aqui mês a mês."
                        />
                    ) : (
                        <div className="flex h-60 items-end gap-2 px-5 pb-5 pt-8 sm:px-6">
                            {overview.months.map((month, index) => (
                                <div
                                    key={month.month}
                                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                                >
                                    <div
                                        title={`${monthLabel(month.month)}: ${money(month.amountMinor)}`}
                                        className="partner-bar w-full max-w-9 rounded-t-lg"
                                        style={{
                                            height: `${Math.max(2, (Math.max(month.amountMinor, 0) / peak) * 100)}%`,
                                            animationDelay: `${index * 40}ms`,
                                        }}
                                    />
                                    <span className="text-[10px] capitalize text-muted">
                                        {monthLabel(month.month)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </Panel>

                <aside className="space-y-5">
                    <Panel title="Sua categoria">
                        <div className="p-5 sm:p-6">
                            <p className="text-[26px] font-semibold tracking-[-.05em]">
                                {category.name}
                            </p>
                            {category.next ? (
                                <p className="mt-1 text-[12px] text-muted">
                                    Faltam {category.next.missing}{' '}
                                    {category.next.missing === 1
                                        ? 'cliente ativo'
                                        : 'clientes ativos'}{' '}
                                    para{' '}
                                    <strong className="text-foreground">
                                        {category.next.name}
                                    </strong>
                                    .
                                </p>
                            ) : (
                                <p className="mt-1 text-[12px] text-muted">
                                    Você está na categoria mais alta.
                                </p>
                            )}
                        </div>
                    </Panel>
                    <Panel
                        title="Conquistas recentes"
                        actions={
                            <Link
                                href="/partners/badges"
                                className="text-[11px] font-semibold text-brand-strong"
                            >
                                Ver todas
                            </Link>
                        }
                    >
                        {overview.recentBadges.length === 0 ? (
                            <p className="px-6 py-8 text-center text-[12px] text-muted">
                                Suas insígnias aparecem aqui conforme você conquista.
                            </p>
                        ) : (
                            <ul className="divide-y divide-border">
                                {overview.recentBadges.map((badge) => (
                                    <li
                                        key={badge.code}
                                        className="flex items-center gap-3 px-5 py-3.5"
                                    >
                                        <BadgeMedal
                                            name={badge.name}
                                            code={badge.code}
                                            rarity={badge.rarity}
                                            imageUrl={badge.imageUrl}
                                            size="sm"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[12.5px] font-semibold">
                                                {badge.name}
                                            </span>
                                            <span className="block text-[11px] text-muted">
                                                {shortDate(badge.awardedAt)}
                                            </span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Panel>
                    {link && !isNew && (
                        <Panel title="Seu link principal">
                            <div className="flex items-center gap-2 p-5">
                                <code className="min-w-0 flex-1 truncate rounded-xl bg-surface-muted px-3 py-2 text-[11.5px]">
                                    {link}
                                </code>
                                <CopyButton value={link} label="Copiar link" />
                            </div>
                        </Panel>
                    )}
                </aside>
            </section>
        </div>
    );
}

function BalanceItem({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex min-w-0 items-center justify-between gap-4 rounded-[14px] bg-black/10 px-3 py-3.5">
            <dt className="text-[11px] text-[#9fb0a6]">{label}</dt>
            <dd className="truncate text-[14px] font-semibold tracking-[-.03em] text-[#f4f4f4]">
                {value}
            </dd>
        </div>
    );
}

function WelcomeSteps({
    link,
    code,
    terms,
}: {
    link: string;
    code: string;
    terms: PartnerOverview['terms'];
}) {
    const steps = [
        {
            title: 'Compartilhe seu link',
            text: `Quem entra por ele ganha ${percent(terms.discountBps)} nos ${String(terms.discountMonths)} primeiros meses pagos.`,
        },
        {
            title: 'A empresa cria a conta',
            text: `O código ${code} fica gravado na empresa, mesmo que ela troque de plano ou de responsável.`,
        },
        {
            title: 'Você recebe todo mês',
            text: `${percent(terms.commissionBps)} de cada mensalidade paga, liberados ${String(terms.holdDays)} dias depois.`,
        },
    ];
    return (
        <section
            data-variant="final"
            className="aurora-block mb-5 grid gap-9 p-7 sm:p-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)] lg:items-end lg:p-12"
        >
            <div>
                <p className="aurora-eyebrow">Primeiros passos · 3 etapas</p>
                <h2 className="mt-5 text-[32px] leading-[1.04] text-[#f4f4f4] sm:text-[42px]">
                    Seu código já está pronto.
                    <br />
                    <span className="aurora-accent">Agora faça a indicação acontecer.</span>
                </h2>
                <p className="mt-6 max-w-md text-[13px] leading-6 text-[#c4d2ca]">
                    Compartilhe seu link. O Astro reconhece quem chegou por você e acompanha cada
                    comissão automaticamente.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-4">
                    <CopyButton value={link} label="Copiar meu link" aurora />
                    <Link
                        href="/partners/links"
                        className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#c4d2ca] transition hover:text-white"
                    >
                        QR Code e campanhas
                        <Icon name="arrow-right" className="size-3.5" />
                    </Link>
                </div>
            </div>
            <ol className="partner-aurora-surface rounded-[22px] p-2">
                {steps.map((step, index) => (
                    <PartnerSetupStep
                        key={step.title}
                        index={index + 1}
                        title={step.title}
                        detail={step.text}
                    />
                ))}
            </ol>
        </section>
    );
}

function PartnerSetupStep({
    index,
    title,
    detail,
}: {
    index: number;
    title: string;
    detail: string;
}) {
    return (
        <li className="flex items-center gap-3.5 rounded-[16px] px-4 py-3.5 transition hover:bg-white/[.06]">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#183d28]/80 text-[10px] font-semibold tabular-nums text-[#9fe2bb] shadow-[inset_0_0_18px_rgb(46_227_127_/_8%)]">
                {String(index).padStart(2, '0')}
            </span>
            <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-[#f4f4f4]">{title}</span>
                <span className="mt-0.5 block text-[11px] leading-4 text-[#9fb0a6]">{detail}</span>
            </span>
        </li>
    );
}
