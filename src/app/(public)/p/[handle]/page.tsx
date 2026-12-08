import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import '@/components/partners/partners.css';

import { BadgeMedal } from '@/components/partners/partner-ui';
import { PartnerSeal } from '@/components/partners/partner-seal';
import { Brand } from '@/components/brand';
import { Icon } from '@/components/ui/icon';
import { apiFetch, AstroApiError } from '@/lib/api/server';
import { percent, rarityLabel, shortDate } from '@/lib/partners/format';
import type { PublicPartner } from '@/lib/partners/types';

const socialLabels: Record<string, string> = {
    instagram: 'Instagram',
    linkedin: 'LinkedIn',
    youtube: 'YouTube',
    tiktok: 'TikTok',
    x: 'X',
    website: 'Site',
};

async function loadPartner(handle: string) {
    try {
        return await apiFetch<PublicPartner>(
            `/api/v1/partners/public/profiles/${encodeURIComponent(handle)}`,
        );
    } catch (error) {
        if (error instanceof AstroApiError && error.problem.status === 404) notFound();
        throw error;
    }
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ handle: string }>;
}): Promise<Metadata> {
    const partner = await loadPartner((await params).handle);
    return {
        title: `${partner.displayName} · Parceiro oficial Astro`,
        description: partner.headline ?? `${partner.displayName} é parceiro oficial do Astro.`,
    };
}

export default async function PublicPartnerPage({
    params,
}: {
    params: Promise<{ handle: string }>;
}) {
    const partner = await loadPartner((await params).handle);
    const signup = partner.code ? `/register?ref=${encodeURIComponent(partner.code)}` : '/register';
    const socials = Object.entries(partner.social).filter(([, value]) => value);
    const firstName = partner.displayName.split(/\s+/)[0];
    const facts = [
        partner.category && { label: 'Categoria', value: partner.category },
        partner.joinedAt && { label: 'Parceiro desde', value: shortDate(partner.joinedAt) },
        partner.badges.length > 0 && {
            label: 'Em destaque',
            value: `${String(partner.badges.length)} ${partner.badges.length === 1 ? 'insígnia' : 'insígnias'}`,
        },
    ].filter((fact): fact is { label: string; value: string } => Boolean(fact));
    return (
        <main className="partner-public-page astro-light-scope relative min-h-screen overflow-hidden bg-[#f3f5f3] px-4 py-7 text-[#101214] sm:py-12">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-48 -top-48 size-[520px] rounded-full bg-[#2ee37f]/10 blur-[100px]"
            />
            <div className="relative mx-auto max-w-5xl">
                <header className="flex items-center justify-between px-1">
                    <Brand tone="dark" href="/" />
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.14em] text-[#5d6166] shadow-[0_6px_24px_rgb(35_58_45_/_8%)] backdrop-blur-xl">
                        <span className="size-1.5 rounded-full bg-[#2ee37f]" /> Astro Partners
                    </span>
                </header>

                <section data-variant="final" className="aurora-block mt-8 p-7 sm:p-10 lg:p-12">
                    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(290px,.75fr)] lg:items-center">
                        <div>
                            <div className="flex items-center gap-5">
                                <span className="relative shrink-0">
                                    <span className="block rounded-[30px] bg-gradient-to-br from-[#2ee37f] via-[#0f4d2c] to-[#2ee37f]/40 p-[2px]">
                                        {partner.avatarUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element -- foto enviada pelo parceiro
                                            <img
                                                src={partner.avatarUrl}
                                                alt=""
                                                className="size-24 rounded-[28px] object-cover sm:size-28"
                                            />
                                        ) : (
                                            <span className="grid size-24 place-items-center rounded-[28px] bg-[#0b1a12] font-[family-name:var(--font-display)] text-[38px] font-semibold text-[#2ee37f] sm:size-28">
                                                {partner.displayName.slice(0, 1).toUpperCase()}
                                            </span>
                                        )}
                                    </span>
                                    {partner.verified && (
                                        <span
                                            title="Perfil verificado pelo Astro"
                                            className="absolute -bottom-1.5 -right-1.5 grid size-8 place-items-center rounded-full border-[3px] border-[#0b1a12] bg-[#2ee37f] text-[#04170c]"
                                        >
                                            <Icon name="check" className="size-4" />
                                        </span>
                                    )}
                                </span>
                                <div className="min-w-0">
                                    <p className="aurora-eyebrow">Parceiro oficial Astro</p>
                                    <h1 className="mt-2 font-[family-name:var(--font-display)] text-[32px] font-semibold leading-[1.05] tracking-[-.045em] text-[#f4f4f4] sm:text-[44px]">
                                        {partner.displayName}
                                    </h1>
                                    {partner.handle && (
                                        <p className="mt-1.5 text-[12.5px] text-[#9fb0a6]">
                                            @{partner.handle} · {partner.area}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <p className="mt-7 max-w-xl text-[15.5px] leading-7 text-[#d2ddd6]">
                                {partner.headline ??
                                    `${partner.displayName} ajuda negócios digitais a vender com uma estrutura de pagamentos própria.`}
                            </p>
                            {facts.length > 0 && (
                                <dl className="mt-8 grid max-w-xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-3">
                                    {facts.map((fact) => (
                                        <div
                                            key={fact.label}
                                            className="bg-[#07130d]/55 px-4 py-3.5"
                                        >
                                            <dt className="text-[9.5px] font-semibold uppercase tracking-[.14em] text-[#8fa298]">
                                                {fact.label}
                                            </dt>
                                            <dd className="mt-1 text-[13.5px] font-semibold text-[#f4f4f4]">
                                                {fact.value}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                        </div>

                        <aside className="partner-public-benefit relative rounded-[26px] p-6">
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <p className="aurora-eyebrow">Indicação de {firstName}</p>
                                    <p className="mt-3 font-[family-name:var(--font-display)] text-[46px] font-semibold leading-none tracking-[-.055em] text-[#2ee37f]">
                                        {percent(partner.discountBps)}
                                    </p>
                                    <p className="mt-2 text-[12.5px] leading-5 text-[#c4d2ca]">
                                        de desconto nos {partner.discountMonths} primeiros meses
                                        pagos do Astro.
                                    </p>
                                </div>
                                <PartnerSeal size="sm" />
                            </div>
                            {partner.code && (
                                <div className="relative mt-5 flex items-center justify-between rounded-2xl border border-dashed border-[#2ee37f]/40 bg-black/25 px-4 py-3">
                                    <span className="text-[10px] uppercase tracking-[.16em] text-[#8fa298]">
                                        Código
                                    </span>
                                    <span className="font-mono text-[15px] font-semibold tracking-[.1em] text-[#6fe6a0]">
                                        {partner.code}
                                    </span>
                                </div>
                            )}
                            <a href={signup} className="aurora-cta mt-5 w-full">
                                Criar minha conta com desconto
                                <Icon name="arrow-right" className="size-4" />
                            </a>
                            <p className="mt-3 text-center text-[10.5px] text-[#8fa298]">
                                O desconto é aplicado automaticamente no cadastro.
                            </p>
                        </aside>
                    </div>
                </section>

                {partner.badges.length > 0 && (
                    <section className="mt-5">
                        <p className="mb-3 px-1 text-[10px] font-semibold uppercase tracking-[.14em] text-[#5d6166]">
                            Conquistas em destaque
                        </p>
                        <div className="grid gap-3 sm:grid-cols-3">
                            {partner.badges.map((badge) => (
                                <article
                                    key={badge.code}
                                    data-rarity={badge.rarity}
                                    className="partner-badge-card partner-public-card glass-panel overflow-hidden rounded-[24px]"
                                >
                                    <div className="partner-badge-stage grid h-36 place-items-center">
                                        <BadgeMedal
                                            name={badge.name}
                                            code={badge.code}
                                            rarity={badge.rarity}
                                            imageUrl={badge.imageUrl}
                                            size="lg"
                                        />
                                    </div>
                                    <div className="px-5 pb-5 pt-3 text-center">
                                        <p className="text-[13.5px] font-semibold">{badge.name}</p>
                                        <p className="mt-0.5 text-[10.5px] uppercase tracking-[.12em] text-[#777d79]">
                                            {rarityLabel[badge.rarity]}
                                        </p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </section>
                )}

                <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
                    <section className="partner-public-card partner-panel glass-panel rounded-[28px] p-6 sm:p-8">
                        <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#187b46]">
                            Sobre {firstName}
                        </p>
                        <p
                            className={`mt-4 whitespace-pre-line text-[14px] leading-7 ${partner.bio ? 'text-[#2b2e31]' : 'text-[#5d6166]'}`}
                        >
                            {partner.bio ??
                                `${partner.displayName} é parceiro oficial do Astro e ajuda operações digitais a vender com uma estrutura de pagamentos própria, com vários gateways e checkout no seu domínio.`}
                        </p>
                        {socials.length > 0 && (
                            <div className="mt-7 border-t border-[#e6e9e7] pt-5">
                                <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-[#5d6166]">
                                    Onde encontrar
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {socials.map(([key, value]) => (
                                        <a
                                            key={key}
                                            href={socialHref(key, value)}
                                            target="_blank"
                                            rel="noopener noreferrer nofollow"
                                            className="ui-button inline-flex items-center gap-2 rounded-full bg-[#eef3f0] px-3.5 py-2 text-[12px] font-semibold text-[#2b2e31] transition hover:-translate-y-px hover:bg-[#e0f5e8]"
                                        >
                                            {socialLabels[key] ?? key}
                                            <Icon name="arrow-up" className="size-3 rotate-45" />
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>
                    <aside className="partner-public-card partner-panel glass-panel flex flex-col rounded-[28px] p-6 sm:p-7">
                        <div className="flex items-center gap-3">
                            <span className="grid size-10 place-items-center rounded-2xl bg-[#e6f9ee] text-[#187b46]">
                                <Icon name="shield" className="size-4" />
                            </span>
                            <h2 className="text-[16px] font-semibold tracking-[-.02em]">
                                Parceria verificada
                            </h2>
                        </div>
                        <p className="mt-3 text-[12.5px] leading-5 text-[#5d6166]">
                            O benefício é aplicado pelo próprio Astro durante o cadastro. Nenhum
                            pagamento é solicitado fora da plataforma.
                        </p>
                        <dl className="mt-5 space-y-2 text-[11.5px]">
                            <div className="flex justify-between gap-3 rounded-xl bg-[#f3f6f4] px-3.5 py-3">
                                <dt className="text-[#777d79]">Identificador</dt>
                                <dd className="font-mono text-[10px] font-semibold">
                                    {partner.id}
                                </dd>
                            </div>
                        </dl>
                        {partner.handle && (
                            <a
                                href={`/p/${partner.handle}/certificado`}
                                className="mt-5 inline-flex items-center justify-between gap-2 rounded-2xl border border-[#dfe7e2] px-4 py-3 text-[12.5px] font-semibold text-[#187b46] transition hover:bg-[#f1f8f4]"
                            >
                                Ver certificado de parceria
                                <Icon name="arrow-right" className="size-3.5" />
                            </a>
                        )}
                    </aside>
                </div>
                <p className="mt-8 text-center text-[11px] text-[#8a8f94]">
                    Parceria verificada pelo Astro. O Astro nunca pede pagamentos por parceiros fora
                    da plataforma.
                </p>
            </div>
        </main>
    );
}

function socialHref(key: string, value: string) {
    if (/^https?:\/\//i.test(value)) return value;
    const handle = value.replace(/^@/, '');
    const bases: Record<string, string> = {
        instagram: 'https://instagram.com/',
        tiktok: 'https://tiktok.com/@',
        x: 'https://x.com/',
        youtube: 'https://youtube.com/@',
        linkedin: 'https://',
        website: 'https://',
    };
    return `${bases[key] ?? 'https://'}${handle}`;
}
