import { redirect } from 'next/navigation';

import '@/components/partners/partners.css';

import { PartnerGate } from '@/components/partners/partner-gate';
import { ConsoleShell, type ConsoleConfig } from '@/components/platform-admin/admin-shell';
import { apiFetch, AstroApiError } from '@/lib/api/server';
import type { CurrentUser } from '@/lib/api/types';
import type { PartnerAccount } from '@/lib/partners/types';

const activeNavigation: ConsoleConfig['navigation'] = [
    { label: 'Visão geral', href: '/partners', icon: 'home', exact: true },
    { label: 'Minhas indicações', href: '/partners/referrals', icon: 'users' },
    { label: 'Links e códigos', href: '/partners/links', icon: 'link' },
    { label: 'Comissões', href: '/partners/commissions', icon: 'coins' },
    { label: 'Saques', href: '/partners/payouts', icon: 'card' },
    { label: 'Insígnias', href: '/partners/badges', icon: 'star' },
    { label: 'Materiais', href: '/partners/materials', icon: 'folder' },
    { label: 'Meu perfil', href: '/partners/profile', icon: 'user' },
];

const activeNavigationGroups: NonNullable<ConsoleConfig['navigationGroups']> = [
    {
        label: 'Painel',
        icon: 'bolt',
        items: activeNavigation.slice(0, 1),
    },
    {
        label: 'Resultados',
        icon: 'chart',
        items: [activeNavigation[1]!, activeNavigation[3]!, activeNavigation[4]!],
    },
    {
        label: 'Divulgação',
        icon: 'link',
        items: [activeNavigation[2]!, activeNavigation[5]!, activeNavigation[6]!],
    },
    {
        label: 'Conta',
        icon: 'user',
        items: [activeNavigation[7]!],
    },
];

const partnerSearchDestinations = activeNavigation.map((item) => ({
    ...item,
    group: 'Astro Partners',
    keywords:
        item.href === '/partners'
            ? 'início dashboard receita saldo desempenho'
            : item.label.toLocaleLowerCase('pt-BR'),
}));

export default async function PartnersLayout({ children }: { children: React.ReactNode }) {
    const { user, account, hasOrganization } = await partnerContext();
    const partner = account.partner;
    const active = partner?.status === 'active';
    const config: ConsoleConfig = {
        home: '/partners',
        navLabel: 'Astro Partners',
        groupLabel: 'Astro Partners',
        contextTitle: partner?.displayName ?? 'Astro Partners',
        contextSubtitle: active
            ? `Parceiro oficial${partner.handle ? ` · @${partner.handle}` : ''}`
            : 'Programa de parceiros',
        contextIcon: 'star',
        showContext: false,
        logoutAction: '/api/auth/logout',
        navigation: active
            ? activeNavigation
            : [{ label: 'Minha inscrição', href: '/partners', icon: 'note', exact: true }],
        ...(active ? { navigationGroups: activeNavigationGroups } : {}),
        ...(active
            ? {
                  search: {
                      destinations: partnerSearchDestinations,
                      placeholder: 'Buscar no Astro Partners...',
                  },
              }
            : {}),
        ...(hasOrganization
            ? { footerLink: { label: 'Painel da loja', href: '/dashboard', icon: 'box' as const } }
            : {}),
    };
    return (
        <ConsoleShell user={user} config={config}>
            {active ? children : <PartnerGate account={account} />}
        </ConsoleShell>
    );
}

async function partnerContext() {
    try {
        const [user, account, organizations] = await Promise.all([
            apiFetch<CurrentUser>('/api/v1/auth/me'),
            apiFetch<PartnerAccount>('/api/v1/partners/me'),
            apiFetch<unknown[]>('/api/v1/organizations').catch(() => []),
        ]);
        return { user, account, hasOrganization: organizations.length > 0 };
    } catch (error) {
        if (error instanceof AstroApiError && error.problem.status === 401)
            redirect('/login?expired=1&next=/partners');
        if (error instanceof AstroApiError && error.problem.code === 'EMAIL_VERIFICATION_REQUIRED')
            redirect('/verify-email');
        throw error;
    }
}
