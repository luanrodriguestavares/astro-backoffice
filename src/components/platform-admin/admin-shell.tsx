'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Brand } from '@/components/brand';
import { NavigationPending } from '@/components/layout/navigation-pending';
import { ProfileMenu } from '@/components/layout/profile-menu';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { ScrollThumb } from '@/components/ui/scroll-thumb';
import type { CurrentUser } from '@/lib/api/types';

type AdminNavItem = {
    label: string;
    href: string;
    icon: IconName;
    exact?: boolean;
};

/** Mesma preferência de tema do painel do lojista: trocar em um vale para o outro. */
const themeKey = 'astro-dashboard-theme';
const themeEvent = 'astro-dashboard-theme-change';

const navigation: AdminNavItem[] = [
    { label: 'Visão geral', href: '/admin', icon: 'home', exact: true },
    { label: 'Empresas', href: '/admin/organizations', icon: 'box' },
    { label: 'Usuários', href: '/admin/users', icon: 'users' },
    { label: 'Planos e limites', href: '/admin/plans', icon: 'card' },
    { label: 'Prospecção', href: '/admin/prospecting', icon: 'search' },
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

export function AdminShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);
    const theme = useSyncExternalStore(subscribe, clientTheme, serverTheme);
    const dark = theme === 'dark';
    const scrollArea = useRef<HTMLDivElement>(null);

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
            className={`admin-shell astro-shell relative min-h-screen lg:grid lg:h-screen lg:grid-cols-[248px_1fr] lg:overflow-hidden ${dark ? 'dashboard-dark' : ''}`}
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
                className={`astro-sidebar fixed inset-y-0 left-0 z-40 flex w-[280px] flex-col px-4 py-5 transition-[transform,padding] duration-200 ease-out max-lg:border-r max-lg:border-border max-lg:bg-surface/96 max-lg:shadow-[18px_0_50px_rgb(16_18_20_/_8%)] max-lg:backdrop-blur-md lg:sticky lg:top-0 lg:h-screen lg:w-auto ${
                    mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
                }`}
            >
                <div className="relative -mx-4 -mt-5 flex h-16 items-center justify-center px-5">
                    <Brand href="/admin" />
                    <Button
                        type="button"
                        aria-label="Fechar menu"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-xl p-2 text-muted transition hover:bg-white/10 hover:text-foreground lg:hidden"
                        onClick={() => setMobileOpen(false)}
                    >
                        <Icon name="close" />
                    </Button>
                </div>

                {/* Mesmo cartão do seletor de workspace do painel, fixo em "Super admin". */}
                <div className="organization-card relative mt-7 rounded-[20px] p-2">
                    <div className="flex items-center gap-2.5 px-1 py-0.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-foreground">
                            <Icon name="settings" className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="shell-organization-name block truncate text-xs font-semibold text-[#1a1a1a]">
                                Super admin
                            </span>
                            <span className="mt-0.5 block truncate text-[10px] text-muted">
                                Console da plataforma
                            </span>
                        </span>
                    </div>
                </div>

                <nav
                    className="mt-5 min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1 [scrollbar-width:none]"
                    aria-label="Administração da plataforma"
                >
                    <p className="shell-nav-group flex h-10 items-center px-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted/80">
                        Operação Astro
                    </p>
                    {navigation.map((item) => {
                        const active =
                            pathname === item.href ||
                            (!item.exact && pathname.startsWith(`${item.href}/`));
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileOpen(false)}
                                data-active={active}
                                className="astro-nav-item group relative flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-medium text-muted transition-[background-color,color,box-shadow] duration-200 hover:bg-foreground/[0.04] hover:text-foreground"
                            >
                                <Icon
                                    name={item.icon}
                                    className={`size-[16px] shrink-0 ${active ? 'text-brand' : 'text-muted'}`}
                                />
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="shell-sidebar-footer mt-3 border-t border-border/70 pt-3">
                    <ProfileMenu
                        user={user}
                        contextLabel="Super admin"
                        logoutAction="/api/auth/admin-logout"
                        placement="sidebar"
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
                            <Brand tone="dark" href="/admin" />
                        </span>
                        <span className="brand-on-dark">
                            <Brand href="/admin" />
                        </span>
                    </header>
                    <main className="relative isolate mx-auto w-full max-w-[1540px] px-4 pb-10 pt-3 sm:px-6 sm:pt-5 lg:px-10 lg:pb-14 lg:pt-8">
                        <div aria-hidden="true" className="dashboard-page-decor">
                            <span />
                            <span />
                            <span />
                        </div>
                        <NavigationPending>{children}</NavigationPending>
                    </main>
                </div>
            </div>
        </div>
    );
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
