import type { BadgeRarity, PartnerStatus } from './types';

export const REFERRAL_COOKIE = 'astro_ref';

export function money(minor: number) {
    return (minor / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function percent(bps: number) {
    const value = bps / 100;
    return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

export function shortDate(value: string | null) {
    if (!value) return '—';
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(value));
}

export function monthLabel(month: string) {
    const [year, index] = month.split('-').map(Number);
    return new Intl.DateTimeFormat('pt-BR', { month: 'short' })
        .format(new Date(Date.UTC(year ?? 2026, (index ?? 1) - 1, 15)))
        .replace('.', '');
}

export function normalizeReferralCode(value: string | null | undefined) {
    const code = (value ?? '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9-]/g, '');
    return /^[A-Z0-9][A-Z0-9-]{2,31}$/.test(code) ? code : undefined;
}

export const rarityLabel: Record<BadgeRarity, string> = {
    common: 'Comum',
    rare: 'Rara',
    epic: 'Épica',
    legendary: 'Lendária',
};

export const subscriptionLabel: Record<string, string> = {
    not_paying: 'Ainda não pagou',
    active: 'Pagando',
    trialing: 'Período gratuito',
    pending: 'Aguardando pagamento',
    past_due: 'Pagamento atrasado',
    canceled: 'Cancelou',
};

export const payoutLabel: Record<string, string> = {
    requested: 'Aguardando pagamento',
    paid: 'Pago',
    rejected: 'Recusado',
    canceled: 'Cancelado',
};

export const commissionKindLabel: Record<string, string> = {
    commission: 'Comissão',
    reversal: 'Reversão',
    adjustment: 'Ajuste',
};

/** Link de indicação: começa na landing, que guarda o código até o cadastro. */
export function referralLink(landingUrl: string, code: string) {
    return `${landingUrl.replace(/\/$/, '')}/?ref=${encodeURIComponent(code)}`;
}

export const partnerStatusLabel: Record<PartnerStatus, string> = {
    pending: 'Em análise',
    active: 'Ativo',
    rejected: 'Recusado',
    suspended: 'Suspenso',
};

export const partnerStatusTone = {
    pending: 'warning',
    active: 'success',
    rejected: 'neutral',
    suspended: 'danger',
} as const satisfies Record<PartnerStatus, string>;
