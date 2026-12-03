'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { Brand } from '@/components/brand';
import { ProfileMenu } from '@/components/layout/profile-menu';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { ThemeSwitch } from '@/components/ui/theme-switch';
import type { CurrentUser } from '@/lib/api/types';

type AdminNavItem = {
    label: string;
    href: string;
    icon: IconName;
    exact?: boolean;
    badge?: string;
};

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

export function AdminShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);
    const theme = useSyncExternalStore(subscribe, clientTheme, () => 'light');
    const dark = theme === 'dark';

    useEffect(() => {
        document.documentElement.classList.toggle('astro-dark-portals', dark);
        document.documentElement.classList.toggle('dashboard-dark', dark);
        return () => {
            document.documentElement.classList.remove('astro-dark-portals');
            document.documentElement.classList.remove('dashboard-dark');
        };
    }, [dark]);

    function toggleTheme() {
        const next = dark ? 'light' : 'dark';
        window.localStorage.setItem(themeKey, next);
        window.dispatchEvent(new Event(themeEvent));
    }

    return (
        <div
            className={`admin-shell astro-shell min-h-screen lg:grid lg:grid-cols-[280px_1fr] ${dark ? 'dashboard-dark' : ''}`}
        >
            <AmbientBackground />
            {mobileOpen && (
                <Button
                    aria-label="Fechar menu"
                    className="fixed inset-0 z-30 bg-[#111111]/35 ui-overlay lg:hidden"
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
                        aria-label="Fechar menu"
                        className="absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-muted hover:bg-surface-muted lg:hidden"
                        onClick={() => setMobileOpen(false)}
                    >
                        <Icon name="close" className="size-4" />
                    </Button>
                </div>

                <div className="mt-5 rounded-[20px] border border-brand/12 bg-brand-soft/60 p-3.5">
                    <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-xl bg-brand text-brand-contrast shadow-[0_8px_24px_color-mix(in_srgb,var(--brand)_20%,transparent)]">
                            <Icon name="settings" className="size-4" />
                        </span>
                        <div className="min-w-0">
                            <p className="text-[9px] font-semibold uppercase tracking-[.16em] text-brand-strong">
                                Plataforma
                            </p>
                            <p className="mt-0.5 truncate text-[12px] font-semibold">Super admin</p>
                        </div>
                    </div>
                </div>

                <nav className="mt-6 flex-1 space-y-1" aria-label="Administração da plataforma">
                    <p className="shell-nav-group mb-2 px-3 text-[10px] font-semibold uppercase tracking-[.1em] text-muted/80">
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
                                className={`group flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-medium transition ${
                                    active
                                        ? 'bg-brand-soft text-brand-strong shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--brand)_8%,transparent)]'
                                        : 'text-muted hover:bg-surface-muted hover:text-foreground'
                                }`}
                            >
                                <Icon
                                    name={item.icon}
                                    className={`size-4 ${active ? 'text-brand' : 'text-muted'}`}
                                />
                                <span>{item.label}</span>
                                {item.badge && (
                                    <span className="ml-auto rounded-full bg-brand-soft px-2 py-1 text-[8px] font-semibold text-brand-strong">
                                        {item.badge}
                                    </span>
                                )}
                                {active && (
                                    <span className="ml-auto size-1 rounded-full bg-brand" />
                                )}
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
                    />
                </div>
            </aside>

            <div className="astro-shell-panel relative z-10 min-w-0 lg:h-screen lg:overflow-hidden lg:rounded-l-[24px]">
                <AmbientBackground />
                <header className="astro-topbar sticky top-0 z-20 flex h-16 items-center gap-3 bg-gradient-to-b from-background/95 via-background/75 to-transparent px-4 backdrop-blur-xl sm:px-6 lg:px-9">
                    <Button
                        aria-label="Abrir menu"
                        className="glass-panel-soft grid size-10 place-items-center rounded-xl text-muted lg:hidden"
                        onClick={() => setMobileOpen(true)}
                    >
                        <Icon name="menu" className="size-4" />
                    </Button>
                    <div className="brand-on-light">
                        <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-brand-strong">
                            Console da plataforma
                        </p>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                        <ThemeSwitch dark={dark} onToggle={toggleTheme} />
                    </div>
                </header>
                <main className="astro-shell-scroll relative mx-auto w-full max-w-[1540px] px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-8">
                    {children}
                </main>
            </div>
        </div>
    );
}

function AmbientBackground() {
    return (
        <div
            className="astro-ambient pointer-events-none fixed inset-0 z-0 overflow-hidden"
            aria-hidden="true"
        >
            <div className="absolute -right-48 -top-56 size-[620px] rounded-full bg-brand opacity-[0.055] blur-[90px]" />
            <div className="absolute -bottom-52 left-[24%] size-[520px] rounded-full bg-brand opacity-[0.035] blur-[100px]" />
        </div>
    );
}
