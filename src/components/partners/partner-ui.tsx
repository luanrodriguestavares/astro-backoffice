import Link from 'next/link';

import { Icon, type IconName } from '@/components/ui/icon';
import { rarityLabel } from '@/lib/partners/format';
import type { BadgeRarity } from '@/lib/partners/types';

/**
 * Insígnia em CSS: hexágono com aro metálico pela raridade, emblema do tipo de conquista e o
 * nível (5, 10, 1k…). Quando houver arte definitiva, basta preencher `imageUrl` no admin.
 */
const emblems: [RegExp, IconName][] = [
    [/^founder/, 'star'],
    [/^first_sale/, 'bolt'],
    [/^clients_/, 'users'],
    [/^earnings_/, 'coins'],
    [/^high_volume/, 'chart'],
    [/^enterprise/, 'layers'],
    [/^tenure_/, 'clock'],
    [/^retention/, 'heart'],
    [/^contributor/, 'gift'],
];

function badgeTier(code: string) {
    const match = /_(\d+)(k|y)?$/.exec(code);
    if (!match) return undefined;
    return match[2] === 'y' ? `${match[1] ?? ''}a` : `${match[1] ?? ''}${match[2] ?? ''}`;
}

export function BadgeMedal({
    name,
    code = '',
    rarity,
    imageUrl,
    earned = true,
    size = 'md',
}: {
    name: string;
    code?: string;
    rarity: BadgeRarity;
    imageUrl?: string | null;
    earned?: boolean;
    size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
    const emblem = emblems.find(([pattern]) => pattern.test(code))?.[1] ?? 'star';
    const tier = size === 'sm' ? undefined : badgeTier(code);
    return (
        <span
            role="img"
            aria-label={`${name} · ${rarityLabel[rarity]}${earned ? '' : ' · bloqueada'}`}
            className="partner-medal"
            data-rarity={rarity}
            data-size={size}
            data-locked={earned ? undefined : ''}
        >
            <span className="partner-medal-rim" aria-hidden="true">
                <span className="partner-medal-face">
                    {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- arte enviada pelo admin
                        <img src={imageUrl} alt="" />
                    ) : (
                        <Icon name={emblem} className="partner-medal-emblem" />
                    )}
                </span>
            </span>
            {tier && !imageUrl && (
                <span className="partner-medal-tier" aria-hidden="true">
                    {tier}
                </span>
            )}
            {!earned && (
                <span className="partner-medal-lock" aria-hidden="true">
                    <Icon name="lock" className="size-[55%]" />
                </span>
            )}
        </span>
    );
}

export function PartnerEmpty({
    icon,
    title,
    description,
    action,
}: {
    icon: IconName;
    title: string;
    description: string;
    action?: { label: string; href: string };
}) {
    return (
        <div className="grid min-h-64 place-items-center px-6 py-12 text-center">
            <div className="max-w-sm">
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
                    <Icon name={icon} className="size-5" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold tracking-[-.02em]">{title}</h3>
                <p className="mt-1.5 text-[12.5px] leading-5 text-muted">{description}</p>
                {action && (
                    <Link
                        href={action.href}
                        className="mt-5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-strong"
                    >
                        {action.label}
                        <Icon name="arrow-right" className="size-3" />
                    </Link>
                )}
            </div>
        </div>
    );
}

export function Panel({
    title,
    description,
    actions,
    children,
    className = '',
}: {
    title?: string;
    description?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <section
            className={`partner-panel glass-panel overflow-hidden rounded-[26px] ${className}`}
        >
            {(title ?? actions) && (
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
                    <div>
                        {title && <h2 className="text-sm font-semibold">{title}</h2>}
                        {description && (
                            <p className="mt-1 text-[11.5px] text-muted">{description}</p>
                        )}
                    </div>
                    {actions}
                </header>
            )}
            {children}
        </section>
    );
}

export function Pill({
    tone,
    children,
}: {
    tone: 'success' | 'warning' | 'danger' | 'neutral' | 'brand';
    children: React.ReactNode;
}) {
    const tones = {
        success: 'bg-success/10 text-success',
        warning: 'bg-warning/10 text-warning',
        danger: 'bg-danger/10 text-danger',
        neutral: 'bg-surface-muted text-muted',
        brand: 'bg-brand-soft text-brand-strong',
    };
    return (
        <span
            className={`inline-flex min-h-6 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${tones[tone]}`}
        >
            {children}
        </span>
    );
}

export const tableClass =
    'w-full min-w-[640px] text-left text-[12px] [&_td]:px-5 [&_td]:py-3.5 [&_th]:px-5 [&_th]:py-3 [&_th]:text-[10px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-[.08em] [&_th]:text-muted [&_tbody_tr]:border-t [&_tbody_tr]:border-border';
