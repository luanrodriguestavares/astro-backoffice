'use client';

import { useState } from 'react';

import { showToast } from '@/components/ui/toast';
import { partnerRequest } from '@/lib/partners/client';
import { money, rarityLabel, shortDate } from '@/lib/partners/format';
import type { PartnerBadge } from '@/lib/partners/types';

import { BadgeMedal } from './partner-ui';

export function BadgeGallery({ items, featured }: { items: PartnerBadge[]; featured: string[] }) {
    const [selected, setSelected] = useState(featured);
    const groups = [
        { title: 'Conquistadas', badges: items.filter((badge) => badge.earned) },
        { title: 'A conquistar', badges: items.filter((badge) => !badge.earned) },
    ];

    async function toggle(code: string) {
        const next = selected.includes(code)
            ? selected.filter((item) => item !== code)
            : [...selected, code];
        if (next.length > 3) {
            showToast({ tone: 'warning', description: 'Destaque até três insígnias.' });
            return;
        }
        const previous = selected;
        setSelected(next);
        try {
            await partnerRequest('/api/partners/profile', {
                method: 'PATCH',
                body: JSON.stringify({ featuredBadges: next }),
            });
        } catch (error) {
            setSelected(previous);
            showToast({ tone: 'error', description: (error as Error).message });
        }
    }

    const earnedCount = groups[0]?.badges.length ?? 0;
    const rarities = (['common', 'rare', 'epic', 'legendary'] as const).map((rarity) => ({
        rarity,
        earned: items.filter((badge) => badge.earned && badge.rarity === rarity).length,
        total: items.filter((badge) => badge.rarity === rarity).length,
    }));

    return (
        <div className="space-y-9">
            <section className="glass-panel grid gap-6 rounded-[26px] p-6 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted">
                        Sua coleção
                    </p>
                    <p className="mt-2 text-[34px] font-semibold leading-none tracking-[-.05em]">
                        {earnedCount}
                        <span className="text-[18px] text-muted"> / {items.length}</span>
                    </p>
                    <div className="mt-4 h-2 max-w-md overflow-hidden rounded-full bg-surface-muted">
                        <div
                            className="h-full rounded-full bg-brand"
                            style={{
                                width: `${String(items.length ? (earnedCount / items.length) * 100 : 0)}%`,
                            }}
                        />
                    </div>
                    <p className="mt-3 text-[12px] text-muted">
                        Toque em “Destacar” para mostrar até três insígnias no seu perfil público (
                        {selected.length}/3).
                    </p>
                </div>
                <ul className="grid grid-cols-4 gap-3">
                    {rarities.map((item) => (
                        <li
                            key={item.rarity}
                            className="flex flex-col items-center gap-2 text-center"
                        >
                            <BadgeMedal
                                name={rarityLabel[item.rarity]}
                                rarity={item.rarity}
                                earned={item.earned > 0}
                                size="sm"
                            />
                            <span className="text-[10.5px] font-semibold">
                                {rarityLabel[item.rarity]}
                            </span>
                            <span className="-mt-1.5 text-[10.5px] text-muted">
                                {item.earned}/{item.total}
                            </span>
                        </li>
                    ))}
                </ul>
            </section>

            {groups.map((group) =>
                group.badges.length === 0 ? null : (
                    <section key={group.title}>
                        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[.14em] text-muted">
                            {group.title} · {group.badges.length}
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                            {group.badges.map((badge) => {
                                const isFeatured = selected.includes(badge.code);
                                const progress = badge.progress;
                                const ratio = progress
                                    ? Math.min(1, progress.current / Math.max(progress.goal, 1))
                                    : 0;
                                return (
                                    <article
                                        key={badge.code}
                                        data-rarity={badge.rarity}
                                        data-locked={badge.earned ? undefined : ''}
                                        className={`partner-badge-card glass-panel flex flex-col overflow-hidden rounded-[24px] transition ${isFeatured ? 'ring-2 ring-brand/60' : ''}`}
                                    >
                                        <div className="partner-badge-stage relative grid h-40 place-items-center">
                                            <span className="absolute left-4 top-4 rounded-full bg-surface/80 px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[.1em] text-muted backdrop-blur">
                                                {rarityLabel[badge.rarity]}
                                            </span>
                                            {isFeatured && (
                                                <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-[9.5px] font-semibold text-brand-contrast">
                                                    ★ No perfil
                                                </span>
                                            )}
                                            <BadgeMedal
                                                name={badge.name}
                                                code={badge.code}
                                                rarity={badge.rarity}
                                                imageUrl={badge.imageUrl}
                                                earned={badge.earned}
                                                size="lg"
                                            />
                                        </div>
                                        <div className="flex flex-1 flex-col p-5 pt-4">
                                            <h3 className="text-[14px] font-semibold leading-5 tracking-[-.01em]">
                                                {badge.name}
                                            </h3>
                                            <p className="mt-1 flex-1 text-[12px] leading-5 text-muted">
                                                {badge.earned ? badge.description : badge.criteria}
                                            </p>
                                            {badge.earned ? (
                                                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                                                    <span className="text-[11px] text-muted">
                                                        Conquistada em {shortDate(badge.awardedAt)}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => void toggle(badge.code)}
                                                        aria-pressed={isFeatured}
                                                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${isFeatured ? 'bg-brand text-brand-contrast' : 'border border-border text-muted hover:text-foreground'}`}
                                                    >
                                                        {isFeatured ? 'Destacada' : 'Destacar'}
                                                    </button>
                                                </div>
                                            ) : progress ? (
                                                <div className="mt-4 border-t border-border pt-3">
                                                    <div className="flex justify-between text-[10.5px] text-muted">
                                                        <span>Progresso</span>
                                                        <span className="font-semibold text-foreground">
                                                            {badge.rule === 'earnings'
                                                                ? `${money(progress.current)} de ${money(progress.goal)}`
                                                                : `${String(progress.current)} de ${String(progress.goal)}`}
                                                        </span>
                                                    </div>
                                                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                                                        <div
                                                            className="h-full rounded-full bg-brand"
                                                            style={{
                                                                width: `${String(ratio * 100)}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="mt-4 border-t border-border pt-3 text-[10.5px] text-muted">
                                                    Concedida pela equipe Astro
                                                </p>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </section>
                ),
            )}
        </div>
    );
}
