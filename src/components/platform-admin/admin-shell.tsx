'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

import { Brand } from '@/components/brand';
import { HeaderSearch, type HeaderSearchDestination } from '@/components/layout/header-search';
import { NavigationPending } from '@/components/layout/navigation-pending';
import { ProfileMenu } from '@/components/layout/profile-menu';
import { ShellActionsProvider } from '@/components/layout/shell-actions';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { ScrollThumb } from '@/components/ui/scroll-thumb';
import type { CurrentUser } from '@/lib/api/types';

export type ConsoleNavItem = {
    label: string;
    href: string;
    icon: IconName;
    exact?: boolean;
};

export type ConsoleNavGroup = {
    label: string;
    icon: IconName;
    items: ConsoleNavItem[];
};

export interface ConsoleConfig {
    home: string;
    navLabel: string;
    groupLabel: string;
    contextTitle: string;
    contextSubtitle: string;
    contextIcon: IconName;
    logoutAction: string;
    navigation: ConsoleNavItem[];
    navigationGroups?: ConsoleNavGroup[];
    showContext?: boolean;
    search?: {
        destinations: HeaderSearchDestination[];
        placeholder: string;
    };
    /** Atalho extra no rodapé da navegação (ex.: voltar ao painel da loja). */
    footerLink?: { label: string; href: string; icon: IconName };
}

/** Mesma preferência de tema do painel do lojista: trocar em um vale para o outro. */
const themeKey = 'astro-dashboard-theme';
const themeEvent = 'astro-dashboard-theme-change';

const navigation: ConsoleNavItem[] = [
    { label: 'Visão geral', href: '/admin', icon: 'home', exact: true },
    { label: 'Empresas', href: '/admin/organizations', icon: 'box' },
    { label: 'Usuários', href: '/admin/users', icon: 'users' },
    { label: 'Planos e limites', href: '/admin/plans', icon: 'card' },
    { label: 'Prospecção', href: '/admin/prospecting', icon: 'search' },
    { label: 'Astro Partners', href: '/admin/partners', icon: 'star' },
    { label: 'Roadmap', href: '/admin/roadmap', icon: 'layout' },
    { label: 'Auditoria', href: '/admin/audit', icon: 'file' },
];

function subscribe(onChange: () => void) {
    window.addEventListener('storage', onChange);
    window.addEventListener(themeEvent, onChange);
    return () => {
        window.removeEventListener('storage', onChange);
        window.removeEventListener(themeEvent, onChange);
    };
}

function clientTheme(): 'light' | 'dark' {
    return window.localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark';
}

function serverTheme(): 'light' {
    return 'light';
}

const adminConsole: ConsoleConfig = {
    home: '/admin',
    navLabel: 'Administração da plataforma',
    groupLabel: 'Operação Astro',
    contextTitle: 'Super admin',
    contextSubtitle: 'Console da plataforma',
    contextIcon: 'settings',
    logoutAction: '/api/auth/admin-logout',
    navigation,
};

export function AdminShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
    return (
        <ConsoleShell user={user} config={adminConsole}>
            {children}
        </ConsoleShell>
    );
}

/** Shell dos consoles fora do painel da loja: admin da plataforma e Astro Partners. */
export function ConsoleShell({
    user,
    config,
    children,
}: {
    user: CurrentUser;
    config: ConsoleConfig;
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const theme = useSyncExternalStore(subscribe, clientTheme, serverTheme);
    const dark = theme === 'dark';
    const scrollArea = useRef<HTMLDivElement>(null);
    const reduceMotion = useReducedMotion();
    const activeGroup =
        config.navigationGroups?.find((group) =>
            group.items.some((item) => matchesPath(pathname, item)),
        )?.label ?? null;
    const [expandedGroup, setExpandedGroup] = useState<string | null>(activeGroup);
    const [previousActiveGroup, setPreviousActiveGroup] = useState(activeGroup);
    if (activeGroup !== previousActiveGroup) {
        setPreviousActiveGroup(activeGroup);
        if (activeGroup !== null) setExpandedGroup(activeGroup);
    }

    useEffect(() => {
        document.documentElement.classList.toggle('astro-dark-portals', dark);
        document.documentElement.classList.toggle('dashboard-dark', dark);
        return () => {
            document.documentElement.classList.remove('astro-dark-portals');
            document.documentElement.classList.remove('dashboard-dark');
        };
    }, [dark]);

    function toggleTheme() {
        window.localStorage.setItem(themeKey, dark ? 'light' : 'dark');
        window.dispatchEvent(new Event(themeEvent));
    }

    return (
        <div
            className={`admin-shell astro-shell relative min-h-screen transition-[grid-template-columns] duration-200 ease-out lg:grid lg:h-screen lg:overflow-hidden ${dark ? 'dashboard-dark' : ''} ${collapsed ? 'lg:grid-cols-[76px_1fr]' : 'lg:grid-cols-[248px_1fr]'}`}
        >
            {mobileOpen && (
                <Button
                    type="button"
                    aria-label="Fechar menu"
                    className="fixed inset-0 z-30 bg-[#111111]/20 ui-overlay lg:hidden"
                    onClick={() => setMobileOpen(false)}
                />
            )}
            <aside
                className={`astro-sidebar fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col px-4 py-5 transition-[transform,padding] duration-200 ease-out max-lg:border-r max-lg:border-border max-lg:bg-surface/96 max-lg:shadow-[18px_0_50px_rgb(16_18_20_/_8%)] max-lg:backdrop-blur-md lg:sticky lg:top-0 lg:h-screen lg:w-auto ${collapsed ? 'lg:px-2.5' : ''} ${
                    mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                }`}
            >
                <Button
                    type="button"
                    aria-label={collapsed ? 'Expandir sidebar' : 'Recolher sidebar'}
                    aria-expanded={!collapsed}
                    title={collapsed ? 'Expandir sidebar' : 'Recolher sidebar'}
                    className="sidebar-collapse-control shell-header-control absolute -right-3 top-[50px] z-10 hidden size-7 place-items-center rounded-full text-muted shadow-[0_8px_22px_color-mix(in_srgb,var(--brand)_10%,transparent)] transition hover:scale-105 hover:text-brand lg:grid"
                    onClick={() => setCollapsed((value) => !value)}
                >
                    <Icon
                        name="arrow-right"
                        className={`size-3 transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`}
                    />
                </Button>
                <div
                    className={`relative -mx-4 -mt-5 flex h-16 items-center justify-center px-5 ${collapsed ? 'lg:-mx-2.5 lg:px-2.5' : ''}`}
                >
                    <span className="lg:hidden">
                        <Brand href={config.home} />
                    </span>
                    <span className="hidden lg:inline-flex">
                        <Brand href={config.home} compact={collapsed} />
                    </span>
                    <Button
                        type="button"
                        aria-label="Fechar menu"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-2 text-muted transition hover:bg-white/10 hover:text-foreground lg:hidden"
                        onClick={() => setMobileOpen(false)}
                    >
                        <Icon name="close" />
                    </Button>
                </div>

                {config.showContext !== false && (
                    <div
                        className={`organization-card relative mt-7 rounded-[20px] p-2 transition-all duration-200 ${collapsed ? 'lg:rounded-2xl lg:px-1' : ''}`}
                    >
                        <div
                            className={`flex items-center gap-2.5 px-1 py-0.5 ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
                        >
                            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-foreground">
                                <Icon name={config.contextIcon} className="size-4" />
                            </span>
                            <span className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
                                <span className="shell-organization-name block truncate text-xs font-semibold text-[#1a1a1a]">
                                    {config.contextTitle}
                                </span>
                                <span className="mt-0.5 block truncate text-[10px] text-muted">
                                    {config.contextSubtitle}
                                </span>
                            </span>
                        </div>
                    </div>
                )}

                <nav
                    className={`${config.showContext === false ? 'mt-7' : 'mt-5'} min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 [scrollbar-width:none]`}
                    aria-label={config.navLabel}
                >
                    {config.navigationGroups ? (
                        config.navigationGroups.map((group) => (
                            <ConsoleNavigationGroup
                                key={group.label}
                                label={group.label}
                                icon={group.icon}
                                expanded={collapsed || expandedGroup === group.label}
                                containsActive={activeGroup === group.label}
                                collapsed={collapsed}
                                onToggle={() =>
                                    setExpandedGroup((current) =>
                                        current === group.label ? null : group.label,
                                    )
                                }
                            >
                                {group.items.map((item) => (
                                    <ConsoleNavigationItem
                                        key={item.href}
                                        item={item}
                                        active={matchesPath(pathname, item)}
                                        collapsed={collapsed}
                                        reduceMotion={Boolean(reduceMotion)}
                                        onClick={() => setMobileOpen(false)}
                                    />
                                ))}
                            </ConsoleNavigationGroup>
                        ))
                    ) : (
                        <>
                            <p
                                className={`shell-nav-group flex h-10 items-center px-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted/80 ${collapsed ? 'lg:hidden' : ''}`}
                            >
                                {config.groupLabel}
                            </p>
                            {config.navigation.map((item) => (
                                <ConsoleNavigationItem
                                    key={item.href}
                                    item={item}
                                    active={matchesPath(pathname, item)}
                                    collapsed={collapsed}
                                    reduceMotion={Boolean(reduceMotion)}
                                    onClick={() => setMobileOpen(false)}
                                />
                            ))}
                        </>
                    )}
                </nav>

                <div className="shell-sidebar-footer mt-3 border-t border-border/70 pt-3">
                    {config.footerLink && (
                        <Link
                            href={config.footerLink.href}
                            title={collapsed ? config.footerLink.label : undefined}
                            className={`mb-2 flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-medium text-muted transition hover:bg-foreground/[0.04] hover:text-foreground ${collapsed ? 'lg:justify-center lg:gap-0 lg:px-2' : ''}`}
                        >
                            <Icon name={config.footerLink.icon} className="size-[16px]" />
                            <span className={collapsed ? 'lg:hidden' : ''}>
                                {config.footerLink.label}
                            </span>
                        </Link>
                    )}
                    <ProfileMenu
                        user={user}
                        contextLabel={config.contextTitle}
                        logoutAction={config.logoutAction}
                        placement="sidebar"
                        collapsed={collapsed}
                        theme={{ dark, onToggle: toggleTheme }}
                    />
                </div>
            </aside>

            <div className="astro-shell-panel relative z-10 min-w-0 lg:h-screen lg:overflow-hidden lg:rounded-l-[24px]">
                <AmbientBackground />
                <ScrollThumb target={scrollArea} />
                <div
                    ref={scrollArea}
                    className="astro-shell-scroll relative lg:h-full lg:overflow-y-auto"
                >
                    <header className="astro-topbar sticky top-0 z-20 flex h-16 items-center gap-3 bg-gradient-to-b from-background/95 via-background/75 to-transparent px-4 backdrop-blur-xl sm:px-6 lg:hidden">
                        <Button
                            type="button"
                            aria-label="Abrir menu"
                            className="glass-panel-soft rounded-xl p-2.5 text-muted"
                            onClick={() => setMobileOpen(true)}
                        >
                            <Icon name="menu" />
                        </Button>
                        <span className="brand-on-light">
                            <Brand tone="dark" href={config.home} />
                        </span>
                        <span className="brand-on-dark">
                            <Brand href={config.home} />
                        </span>
                    </header>
                    <main className="relative isolate mx-auto w-full max-w-[1540px] px-4 pb-10 pt-3 sm:px-6 sm:pt-5 lg:px-10 lg:pb-14 lg:pt-8">
                        <div aria-hidden="true" className="dashboard-page-decor">
                            <span />
                            <span />
                            <span />
                        </div>
                        <ShellActionsProvider
                            actions={
                                config.search ? (
                                    <span data-tour="global-search">
                                        <HeaderSearch
                                            dark={dark}
                                            billingAccess={{ active: true, features: [] }}
                                            fullPermissionAccess
                                            destinations={config.search.destinations}
                                            remoteSearch={false}
                                            placeholder={config.search.placeholder}
                                        />
                                    </span>
                                ) : null
                            }
                        >
                            <NavigationPending>
                                <motion.div
                                    key={pathname}
                                    initial={reduceMotion ? false : { opacity: 0, y: 7 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: reduceMotion ? 0 : 0.24,
                                        ease: [0.2, 0.8, 0.2, 1],
                                    }}
                                >
                                    {children}
                                </motion.div>
                            </NavigationPending>
                        </ShellActionsProvider>
                    </main>
                </div>
            </div>
        </div>
    );
}

const consoleNavTransition = { duration: 0.22, ease: [0.4, 0, 0.2, 1] } as const;

function ConsoleNavigationGroup({
    label,
    icon,
    expanded,
    containsActive,
    collapsed,
    onToggle,
    children,
}: {
    label: string;
    icon: IconName;
    expanded: boolean;
    containsActive: boolean;
    collapsed: boolean;
    onToggle(): void;
    children: React.ReactNode;
}) {
    const reduceMotion = useReducedMotion();
    const transition = reduceMotion ? { duration: 0 } : consoleNavTransition;
    return (
        <div className="astro-nav-group" data-collapsed={collapsed}>
            <Button
                type="button"
                aria-expanded={expanded}
                onClick={onToggle}
                className={`shell-nav-group group flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[10px] font-semibold uppercase tracking-[0.1em] text-muted/80 transition-colors hover:bg-foreground/[0.04] hover:text-foreground ${collapsed ? 'lg:hidden' : ''}`}
            >
                <Icon name={icon} className="size-[16px] shrink-0" />
                <span className="flex-1 truncate">{label}</span>
                {containsActive && !expanded && (
                    <span className="astro-nav-active-dot size-1 rounded-full bg-brand" />
                )}
                <motion.span animate={{ rotate: expanded ? 0 : -90 }} transition={transition}>
                    <Icon name="chevron-down" className="size-3" />
                </motion.span>
            </Button>
            <AnimatePresence initial={false}>
                {expanded && (
                    <motion.div
                        className="overflow-hidden"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={transition}
                    >
                        <div
                            className={`space-y-0.5 pb-1.5 pt-0.5 ${collapsed ? 'lg:ml-0 lg:border-l-0 lg:pl-0' : 'ml-[19.5px] border-l border-border pl-2'}`}
                        >
                            {children}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function ConsoleNavigationItem({
    item,
    active,
    collapsed,
    reduceMotion,
    onClick,
}: {
    item: ConsoleNavItem;
    active: boolean;
    collapsed: boolean;
    reduceMotion: boolean;
    onClick(): void;
}) {
    return (
        <motion.div initial="rest" animate="rest" whileHover={reduceMotion ? undefined : 'hover'}>
            <Link
                href={item.href}
                onClick={onClick}
                data-active={active}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={`astro-nav-item group relative flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-medium text-muted transition-[background-color,color,box-shadow] duration-200 hover:bg-foreground/[0.04] hover:text-foreground ${collapsed ? 'lg:justify-center lg:gap-0 lg:px-2' : ''}`}
            >
                <motion.span
                    className="grid shrink-0 place-items-center"
                    variants={{
                        rest: { y: 0, rotate: 0, scale: 1 },
                        hover: { y: -1, rotate: -3, scale: 1.04 },
                    }}
                    transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                >
                    <Icon
                        name={item.icon}
                        className={`size-[16px] ${active ? 'text-brand' : 'text-muted'}`}
                    />
                </motion.span>
                <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
            </Link>
        </motion.div>
    );
}

function matchesPath(pathname: string, item: ConsoleNavItem) {
    return pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
}

function AmbientBackground() {
    return (
        <div
            className="astro-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden lg:absolute"
            aria-hidden="true"
        >
            <div className="absolute -right-48 -top-56 size-[620px] rounded-full bg-brand opacity-[0.055] blur-[90px]" />
            <div className="absolute -bottom-52 left-[24%] size-[520px] rounded-full bg-brand opacity-[0.035] blur-[100px]" />
        </div>
    );
}
