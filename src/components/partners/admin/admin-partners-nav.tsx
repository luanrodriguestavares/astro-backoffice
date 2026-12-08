import Link from 'next/link';

const tabs = [
    { href: '/admin/partners', label: 'Parceiros' },
    { href: '/admin/partners/payouts', label: 'Saques' },
    { href: '/admin/partners/commissions', label: 'Comissões' },
    { href: '/admin/partners/badges', label: 'Insígnias' },
    { href: '/admin/partners/materials', label: 'Materiais' },
    { href: '/admin/partners/settings', label: 'Regras e termos' },
];

export function AdminPartnersNav({ current }: { current: string }) {
    return (
        <nav className="mb-6 flex gap-1 overflow-x-auto rounded-full border border-border bg-surface/60 p-1">
            {tabs.map((tab) => (
                <Link
                    key={tab.href}
                    href={tab.href}
                    className={`whitespace-nowrap rounded-full px-4 py-2 text-[12px] font-semibold transition ${tab.href === current ? 'bg-brand text-brand-contrast' : 'text-muted hover:text-foreground'}`}
                >
                    {tab.label}
                </Link>
            ))}
        </nav>
    );
}
