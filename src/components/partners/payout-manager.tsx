'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { showToast } from '@/components/ui/toast';
import { partnerRequest } from '@/lib/partners/client';
import { money, payoutLabel, shortDate } from '@/lib/partners/format';
import type { PartnerPayouts } from '@/lib/partners/types';

import { Panel, PartnerEmpty, Pill, tableClass } from './partner-ui';

export function PayoutManager({ initial }: { initial: PartnerPayouts }) {
    const [data, setData] = useState(initial);
    const [busy, setBusy] = useState(false);
    const { balance } = data;
    const open = data.items.find((item) => item.status === 'requested');
    const canRequest =
        data.pixKey !== null &&
        open === undefined &&
        balance.availableMinor > 0 &&
        balance.availableMinor >= data.minPayoutMinor;

    async function reload() {
        setData(await partnerRequest<PartnerPayouts>('/api/partners/payouts'));
    }

    async function request(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const value = Number(
            String(new FormData(event.currentTarget).get('amount') ?? '0').replace(',', '.'),
        );
        setBusy(true);
        try {
            await partnerRequest('/api/partners/payouts', {
                method: 'POST',
                body: JSON.stringify({ amountMinor: Math.round(value * 100) }),
            });
            await reload();
            showToast({
                tone: 'success',
                title: 'Saque solicitado',
                description: 'O valor ficou reservado até o pagamento.',
            });
        } catch (error) {
            showToast({ tone: 'error', description: (error as Error).message });
        } finally {
            setBusy(false);
        }
    }

    async function cancel(id: string) {
        try {
            await partnerRequest(`/api/partners/payouts/${id}/cancel`, { method: 'POST' });
            await reload();
        } catch (error) {
            showToast({ tone: 'error', description: (error as Error).message });
        }
    }

    return (
        <div className="grid gap-5 xl:grid-cols-[minmax(320px,.55fr)_minmax(0,1.45fr)]">
            <aside className="space-y-5">
                <article className="partner-balance rounded-[26px] p-6">
                    <p className="partner-muted text-[11px]">Disponível para saque</p>
                    <p className="mt-2 text-[38px] font-semibold leading-none tracking-[-.06em]">
                        {money(Math.max(balance.availableMinor, 0))}
                    </p>
                    {balance.availableMinor < 0 && (
                        <p className="mt-2 text-[11.5px] text-[#ffb4b4]">
                            Há {money(-balance.availableMinor)} de estornos a compensar nos próximos
                            ganhos.
                        </p>
                    )}
                    <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-[11px]">
                        <div>
                            <dt className="partner-muted">Em liberação</dt>
                            <dd className="mt-1 text-[14px] font-semibold">
                                {money(balance.pendingMinor)}
                            </dd>
                        </div>
                        <div>
                            <dt className="partner-muted">Reservado em saque</dt>
                            <dd className="mt-1 text-[14px] font-semibold">
                                {money(balance.reservedMinor)}
                            </dd>
                        </div>
                    </dl>
                </article>
                <Panel title="Pedir saque">
                    <div className="p-5">
                        {data.pixKey === null ? (
                            <p className="text-[12.5px] leading-5 text-muted">
                                Cadastre sua chave Pix em{' '}
                                <Link
                                    href="/partners/profile#pix"
                                    className="font-semibold text-brand-strong"
                                >
                                    Meu perfil
                                </Link>{' '}
                                para pedir saques.
                            </p>
                        ) : (
                            <form onSubmit={request} className="space-y-3">
                                <p className="text-[11.5px] text-muted">
                                    Pix para{' '}
                                    <strong className="text-foreground">{data.pixKey}</strong>.
                                    {data.minPayoutMinor > 0
                                        ? `Mínimo de ${money(data.minPayoutMinor)}.`
                                        : 'Saque qualquer valor disponível.'}
                                </p>
                                <div className="ui-control-frame flex h-11 items-center overflow-hidden">
                                    <span className="pl-4 text-[13px] text-muted">R$</span>
                                    <input
                                        name="amount"
                                        required
                                        inputMode="decimal"
                                        defaultValue={(Math.max(balance.availableMinor, 0) / 100)
                                            .toFixed(2)
                                            .replace('.', ',')}
                                        className="h-full min-w-0 flex-1 bg-transparent px-2 text-[14px] font-semibold outline-none"
                                    />
                                </div>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    disabled={!canRequest || busy}
                                    className="w-full"
                                >
                                    {open ? 'Já há um saque em andamento' : 'Solicitar saque'}
                                </Button>
                            </form>
                        )}
                    </div>
                </Panel>
            </aside>
            <Panel title="Histórico">
                {data.items.length === 0 ? (
                    <PartnerEmpty
                        icon="card"
                        title="Nenhum saque ainda"
                        description="Quando o primeiro saldo for liberado, peça o saque ao lado. Cada pedido fica registrado aqui com o comprovante."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className={tableClass}>
                            <thead>
                                <tr>
                                    <th>Pedido</th>
                                    <th>Chave Pix</th>
                                    <th>Situação</th>
                                    <th className="text-right">Valor</th>
                                    <th />
                                </tr>
                            </thead>
                            <tbody>
                                {data.items.map((item) => (
                                    <tr key={item.id}>
                                        <td>
                                            {shortDate(item.requestedAt)}
                                            {item.decidedAt && (
                                                <span className="block text-[11px] text-muted">
                                                    Decidido em {shortDate(item.decidedAt)}
                                                </span>
                                            )}
                                        </td>
                                        <td className="max-w-48 truncate text-muted">
                                            {item.pixKey}
                                        </td>
                                        <td>
                                            <Pill
                                                tone={
                                                    item.status === 'paid'
                                                        ? 'success'
                                                        : item.status === 'requested'
                                                          ? 'warning'
                                                          : 'neutral'
                                                }
                                            >
                                                {payoutLabel[item.status]}
                                            </Pill>
                                            {item.note && (
                                                <span className="mt-1 block text-[11px] text-muted">
                                                    {item.note}
                                                </span>
                                            )}
                                        </td>
                                        <td className="text-right font-semibold tabular-nums">
                                            {money(item.amountMinor)}
                                        </td>
                                        <td className="text-right">
                                            {item.status === 'requested' && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    onClick={() => void cancel(item.id)}
                                                >
                                                    Cancelar
                                                </Button>
                                            )}
                                            {item.receiptUrl && (
                                                <a
                                                    href={item.receiptUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-strong"
                                                >
                                                    Comprovante
                                                    <Icon name="arrow-right" className="size-3" />
                                                </a>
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
