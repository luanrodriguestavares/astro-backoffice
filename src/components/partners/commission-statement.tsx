'use client';

import { useMemo, useState } from 'react';

import { commissionKindLabel, money, percent, shortDate } from '@/lib/partners/format';
import type { PartnerCommission } from '@/lib/partners/types';

import { Panel, PartnerEmpty, Pill, tableClass } from './partner-ui';

const filters = [
    { value: 'all', label: 'Tudo' },
    { value: 'pending', label: 'Em liberação' },
    { value: 'available', label: 'Liberadas' },
    { value: 'reversal', label: 'Reversões' },
    { value: 'adjustment', label: 'Ajustes' },
] as const;

export function CommissionStatement({ items }: { items: PartnerCommission[] }) {
    const [filter, setFilter] = useState<(typeof filters)[number]['value']>('all');
    const visible = useMemo(
        () =>
            items.filter((item) =>
                filter === 'all'
                    ? true
                    : filter === 'pending' || filter === 'available'
                      ? item.status === filter && item.kind === 'commission'
                      : item.kind === filter,
            ),
        [filter, items],
    );
    const total = visible.reduce((sum, item) => sum + item.amountMinor, 0);
    return (
        <Panel
            title="Extrato"
            description={`${String(visible.length)} lançamentos · ${money(total)}`}
            actions={
                <div className="flex flex-wrap gap-1 rounded-full border border-border p-1">
                    {filters.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            onClick={() => setFilter(item.value)}
                            aria-pressed={filter === item.value}
                            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${filter === item.value ? 'bg-foreground text-background' : 'text-muted hover:text-foreground'}`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            }
        >
            {visible.length === 0 ? (
                <PartnerEmpty
                    icon="coins"
                    title={
                        items.length === 0
                            ? 'Seu extrato começa na primeira venda'
                            : 'Nada neste filtro'
                    }
                    description={
                        items.length === 0
                            ? 'Cada mensalidade paga por uma empresa indicada vira um lançamento aqui, com a data em que fica disponível para saque.'
                            : 'Troque o filtro para ver os outros lançamentos.'
                    }
                />
            ) : (
                <div className="overflow-x-auto">
                    <table className={tableClass}>
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Lançamento</th>
                                <th>Cliente</th>
                                <th>Base</th>
                                <th>Situação</th>
                                <th className="text-right">Valor</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visible.map((item) => (
                                <tr key={item.id}>
                                    <td className="whitespace-nowrap">
                                        {shortDate(item.occurredAt)}
                                    </td>
                                    <td>
                                        <span className="font-semibold">
                                            {commissionKindLabel[item.kind]}
                                        </span>
                                        <span className="block text-[11px] text-muted">
                                            {item.description ?? '—'}
                                        </span>
                                    </td>
                                    <td>{item.client ?? '—'}</td>
                                    <td className="whitespace-nowrap text-muted">
                                        {item.kind === 'adjustment'
                                            ? '—'
                                            : `${money(item.baseAmountMinor)} × ${percent(item.rateBps)}`}
                                    </td>
                                    <td>
                                        {item.status === 'pending' ? (
                                            <Pill tone="warning">
                                                Libera em {shortDate(item.availableAt)}
                                            </Pill>
                                        ) : (
                                            <Pill tone="success">Liberada</Pill>
                                        )}
                                    </td>
                                    <td
                                        className={`text-right font-semibold tabular-nums ${item.amountMinor < 0 ? 'text-danger' : ''}`}
                                    >
                                        {money(item.amountMinor)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Panel>
    );
}
