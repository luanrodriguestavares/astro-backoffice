import { Panel, PartnerEmpty } from '@/components/partners/partner-ui';
import { Icon, type IconName } from '@/components/ui/icon';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import type { PartnerMaterial } from '@/lib/partners/types';

export const metadata = { title: 'Materiais comerciais' };

const kindIcon: Record<PartnerMaterial['kind'], IconName> = {
    link: 'link',
    file: 'download',
    video: 'play',
    text: 'note',
};

export default async function PartnerMaterialsPage() {
    const materials = await apiFetch<PartnerMaterial[]>('/api/v1/partners/me/materials');
    const categories = [...new Set(materials.map((item) => item.category))];
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Materiais comerciais"
                description="Apresentações, argumentos e modelos para divulgar o Astro com segurança e consistência."
            />
            {materials.length === 0 ? (
                <Panel>
                    <PartnerEmpty
                        icon="folder"
                        title="A biblioteca está sendo preparada"
                        description="A equipe Astro publica aqui os materiais oficiais de divulgação. Você é avisado quando novos materiais chegarem."
                    />
                </Panel>
            ) : (
                <div className="space-y-8">
                    {categories.map((category) => (
                        <section key={category}>
                            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[.14em] text-muted">
                                {category}
                            </h2>
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                                {materials
                                    .filter((item) => item.category === category)
                                    .map((item) => (
                                        <article
                                            key={item.id}
                                            className="glass-panel flex flex-col rounded-[24px] p-5"
                                        >
                                            <span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
                                                <Icon
                                                    name={kindIcon[item.kind]}
                                                    className="size-4"
                                                />
                                            </span>
                                            <h3 className="mt-4 text-[14px] font-semibold">
                                                {item.title}
                                            </h3>
                                            {item.description && (
                                                <p className="mt-1 text-[12px] leading-5 text-muted">
                                                    {item.description}
                                                </p>
                                            )}
                                            {item.kind === 'text' && item.body && (
                                                <p className="mt-3 max-h-48 overflow-y-auto whitespace-pre-line rounded-2xl bg-surface-muted/60 p-3 text-[12px] leading-5">
                                                    {item.body}
                                                </p>
                                            )}
                                            {item.url && (
                                                <a
                                                    href={item.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[12px] font-semibold text-brand-strong"
                                                >
                                                    {item.kind === 'file'
                                                        ? 'Baixar'
                                                        : item.kind === 'video'
                                                          ? 'Assistir'
                                                          : 'Abrir'}
                                                    <Icon name="arrow-right" className="size-3" />
                                                </a>
                                            )}
                                        </article>
                                    ))}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
