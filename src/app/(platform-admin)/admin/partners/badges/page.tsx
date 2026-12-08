import { AdminAction } from '@/components/partners/admin/admin-action';
import { AdminPartnersNav } from '@/components/partners/admin/admin-partners-nav';
import { BadgeMedal, Panel, Pill } from '@/components/partners/partner-ui';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import { rarityLabel } from '@/lib/partners/format';
import type { AdminBadgeRow } from '@/lib/partners/types';

const rarityOptions = Object.entries(rarityLabel).map(([value, label]) => ({ value, label }));

export default async function AdminPartnerBadgesPage() {
    const badges = await apiFetch<AdminBadgeRow[]>('/api/v1/admin/partners/badges');
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Insígnias"
                description="Conquistas são históricas: uma vez obtidas, ficam. Categorias de desempenho (por clientes pagantes ativos) são configuradas em Regras e termos."
                actions={
                    <AdminAction
                        size="md"
                        tone="primary"
                        icon="plus"
                        label="Nova insígnia"
                        title="Nova insígnia manual"
                        description="Insígnias novas são concedidas pela equipe na página do parceiro."
                        path="/badges"
                        fields={[
                            {
                                name: 'code',
                                label: 'Código',
                                required: true,
                                placeholder: 'evento-2027',
                            },
                            { name: 'name', label: 'Nome', required: true },
                            { name: 'description', label: 'Descrição', required: true },
                            { name: 'criteria', label: 'Como conquistar', required: true },
                            {
                                name: 'rarity',
                                label: 'Raridade',
                                type: 'select',
                                options: rarityOptions,
                                defaultValue: 'common',
                            },
                        ]}
                    />
                }
            />
            <AdminPartnersNav current="/admin/partners/badges" />
            <Panel>
                <ul className="divide-y divide-border">
                    {badges.map((badge) => (
                        <li
                            key={badge.code}
                            className="flex flex-wrap items-center gap-4 px-5 py-4"
                        >
                            <BadgeMedal
                                name={badge.name}
                                code={badge.code}
                                rarity={badge.rarity}
                                imageUrl={badge.imageUrl}
                                earned={badge.active}
                            />
                            <span className="min-w-56 flex-1">
                                <span className="flex items-center gap-2 text-[13px] font-semibold">
                                    {badge.name}
                                    <Pill tone="neutral">{rarityLabel[badge.rarity]}</Pill>
                                    {!badge.active && <Pill tone="danger">Inativa</Pill>}
                                </span>
                                <span className="mt-0.5 block text-[12px] text-muted">
                                    {badge.description}
                                </span>
                                <span className="mt-0.5 block text-[11px] text-muted">
                                    Critério: {badge.criteria}
                                    {badge.rule !== 'manual' &&
                                        ` · regra automática ${badge.rule}${badge.threshold === null ? '' : ` ≥ ${String(badge.threshold)}`}`}
                                </span>
                            </span>
                            <AdminAction
                                label="Editar"
                                icon="edit"
                                title={`Editar “${badge.name}”`}
                                description="A arte definitiva entra pelo link da imagem; sem ela, usamos a medalha provisória."
                                method="PATCH"
                                path={`/badges/${encodeURIComponent(badge.code)}`}
                                fields={[
                                    {
                                        name: 'name',
                                        label: 'Nome',
                                        required: true,
                                        defaultValue: badge.name,
                                    },
                                    {
                                        name: 'description',
                                        label: 'Descrição',
                                        required: true,
                                        defaultValue: badge.description,
                                    },
                                    {
                                        name: 'criteria',
                                        label: 'Como conquistar',
                                        required: true,
                                        defaultValue: badge.criteria,
                                    },
                                    {
                                        name: 'rarity',
                                        label: 'Raridade',
                                        type: 'select',
                                        options: rarityOptions,
                                        defaultValue: badge.rarity,
                                    },
                                    ...(badge.rule === 'manual'
                                        ? []
                                        : [
                                              {
                                                  name: 'threshold',
                                                  label: 'Meta da regra automática',
                                                  type: 'number' as const,
                                                  defaultValue: badge.threshold,
                                              },
                                          ]),
                                    {
                                        name: 'imageUrl',
                                        label: 'Imagem (URL)',
                                        type: 'url',
                                        defaultValue: badge.imageUrl,
                                    },
                                    {
                                        name: 'active',
                                        label: 'Ativa',
                                        type: 'checkbox',
                                        defaultValue: badge.active,
                                    },
                                ]}
                            />
                        </li>
                    ))}
                </ul>
            </Panel>
        </div>
    );
}
