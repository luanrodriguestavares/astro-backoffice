/** Contratos do Astro Partners (API /api/v1/partners). Valores em centavos. */

export type PartnerStatus = 'pending' | 'active' | 'rejected' | 'suspended';

export interface PartnerVisibility {
    bio: boolean;
    social: boolean;
    category: boolean;
    badges: boolean;
    joinedAt: boolean;
}

export interface PartnerProfile {
    id: string;
    status: PartnerStatus;
    handle: string | null;
    displayName: string;
    headline: string | null;
    bio: string | null;
    avatarUrl: string | null;
    area: string;
    audience: string | null;
    phone: string | null;
    city: string | null;
    social: Record<string, string>;
    visibility: PartnerVisibility;
    featuredBadges: string[];
    pixKeyType: 'cpf' | 'cnpj' | 'email' | 'phone' | 'random' | null;
    pixKey: string | null;
    reviewNote: string | null;
    approvedAt: string | null;
    createdAt: string;
    termsVersion: string;
    termsAcceptedAt: string;
}

export interface PartnerProgram {
    termsVersion: string;
    termsText: string;
    commissionBps: number;
    discountBps: number;
    discountMonths: number;
    holdDays: number;
    minPayoutMinor: number;
    plans?: { code: string; name: string; priceMinor: number; pricingType: 'fixed' | 'custom' }[];
}

export interface PartnerAccount {
    partner: PartnerProfile | null;
    program: PartnerProgram;
}

export interface PartnerBalance {
    earnedMinor: number;
    pendingMinor: number;
    availableMinor: number;
    reservedMinor: number;
    paidMinor: number;
}

export interface PartnerTerms {
    commissionBps: number;
    discountBps: number;
    discountMonths: number;
    holdDays: number;
    minPayoutMinor: number;
}

export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface PartnerBadge {
    code: string;
    name: string;
    description: string;
    criteria: string;
    rarity: BadgeRarity;
    rule: string;
    threshold: number | null;
    imageUrl: string | null;
    earned: boolean;
    awardedAt: string | null;
    seenAt: string | null;
    progress?: { current: number; goal: number } | null;
}

export interface PartnerOverview {
    partner: PartnerProfile;
    terms: PartnerTerms;
    balance: PartnerBalance;
    recurringMinor: number;
    referrals: number;
    conversions: number;
    activeClients: number;
    visits: number;
    category: { code: string; name: string; next: { name: string; missing: number } | null };
    months: { month: string; amountMinor: number; clients: number }[];
    primaryCode: string | null;
    recentBadges: PartnerBadge[];
    unseenBadges: PartnerBadge[];
}

export interface PartnerReferral {
    id: string;
    name: string;
    code: string | null;
    plan: string | null;
    subscriptionStatus: string | null;
    referredAt: string;
    firstPaymentAt: string | null;
    payments: number;
    commissionMinor: number;
}

export interface PartnerCode {
    id: string;
    code: string;
    campaign: string | null;
    status: 'active' | 'archived';
    visits: number;
    signups: number;
    conversions: number;
    createdAt: string;
}

export interface PartnerCommission {
    id: string;
    kind: 'commission' | 'reversal' | 'adjustment';
    status: 'pending' | 'available';
    client: string | null;
    planCode: string | null;
    baseAmountMinor: number;
    rateBps: number;
    amountMinor: number;
    description: string | null;
    occurredAt: string;
    availableAt: string;
}

export interface PartnerPayout {
    id: string;
    amountMinor: number;
    status: 'requested' | 'paid' | 'rejected' | 'canceled';
    pixKeyType: string;
    pixKey: string;
    receiptUrl: string | null;
    note: string | null;
    requestedAt: string;
    decidedAt: string | null;
}

export interface PartnerPayouts {
    balance: PartnerBalance;
    minPayoutMinor: number;
    pixKeyType: string | null;
    pixKey: string | null;
    items: PartnerPayout[];
}

export interface PartnerMaterial {
    id: string;
    title: string;
    description: string | null;
    category: string;
    kind: 'link' | 'file' | 'video' | 'text';
    url: string | null;
    body: string | null;
    published: boolean;
    sortOrder: number;
    updatedAt: string;
}

export interface PublicPartner {
    id: string;
    handle: string | null;
    displayName: string;
    headline: string | null;
    avatarUrl: string | null;
    area: string;
    bio: string | null;
    social: Record<string, string>;
    category: string | null;
    joinedAt: string | null;
    badges: { code: string; name: string; rarity: BadgeRarity; imageUrl: string | null }[];
    verified: boolean;
    code: string | null;
    discountBps: number;
    discountMonths: number;
}

export interface ReferralPreview {
    valid: boolean;
    code?: string;
    partnerName?: string;
    handle?: string | null;
    discountBps?: number;
    discountMonths?: number;
}

/* ---------- Admin (/api/v1/admin/partners) ---------- */

export interface AdminPartnersOverview {
    partners: Record<PartnerStatus, number>;
    referrals: number;
    conversions: number;
    activeClients: number;
    revenueMinor: number;
    commissions: PartnerBalance;
    openPayouts: number;
    byPlan: { plan: string; clients: number; revenueMinor: number }[];
}

export interface AdminPartnerRow {
    id: string;
    status: PartnerStatus;
    displayName: string;
    handle: string | null;
    email: string | null;
    area: string;
    referrals: number;
    earnedMinor: number;
    createdAt: string;
    approvedAt: string | null;
}

export interface AdminPartnerDetail {
    partner: PartnerProfile & { email: string | null };
    terms: PartnerTerms;
    customTerms: { [K in keyof PartnerTerms]: number | null };
    category: string;
    balance: PartnerBalance;
    codes: { id: string; code: string; campaign: string | null; status: string; visits: number }[];
    referrals: {
        id: string;
        organizationId: string;
        organization: string;
        plan: string | null;
        subscriptionStatus: string | null;
        source: string;
        createdAt: string | null;
        commissionMinor: number;
    }[];
    commissions: {
        id: string;
        kind: string;
        amountMinor: number;
        baseAmountMinor: number;
        rateBps: number;
        description: string | null;
        occurredAt: string;
        availableAt: string;
    }[];
    payouts: { id: string; amountMinor: number; status: string; requestedAt: string }[];
    badges: PartnerBadge[];
    termsAcceptances: { version: string; acceptedAt: string }[];
}

export interface AdminCommissionRow {
    id: string;
    partnerId: string;
    partnerName: string;
    kind: string;
    status: 'pending' | 'available';
    planCode: string | null;
    baseAmountMinor: number;
    rateBps: number;
    amountMinor: number;
    providerPaymentId: string | null;
    description: string | null;
    occurredAt: string;
    availableAt: string;
}

export interface AdminPayoutRow {
    id: string;
    partnerId: string;
    partnerName: string;
    amountMinor: number;
    status: string;
    pixKeyType: string | null;
    pixKey: string | null;
    receiptUrl: string | null;
    note: string | null;
    requestedAt: string;
    decidedAt: string | null;
}

export interface AdminBadgeRow {
    code: string;
    name: string;
    description: string;
    criteria: string;
    rarity: BadgeRarity;
    rule: string;
    threshold: number | null;
    imageUrl: string | null;
    active: boolean;
    sortOrder: number;
}

export interface AdminMaterialRow {
    id: string;
    title: string;
    description: string | null;
    category: string;
    kind: 'link' | 'file' | 'video' | 'text';
    url: string | null;
    body: string | null;
    published: boolean;
    sortOrder: number;
    updatedAt: string;
}

export interface AdminPartnerSettings extends PartnerTerms {
    founderUntil: string | null;
    termsVersion: string;
    termsText: string;
    categories: { code: string; name: string; minClients: number }[];
    updatedAt: string;
}
