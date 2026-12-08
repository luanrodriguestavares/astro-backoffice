import { AdminAction, type ActionField } from '@/components/partners/admin/admin-action';
import { AdminPartnersNav } from '@/components/partners/admin/admin-partners-nav';
import { Panel, PartnerEmpty, Pill } from '@/components/partners/partner-ui';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import { shortDate } from '@/lib/partners/format';
import type { AdminMaterialRow } from '@/lib/partners/types';

const kinds = [
    { value: 'link', label: 'Link' },
    { value: 'file', label: 'Arquivo (link de download)' },
    { value: 'video', label: 'Vídeo' },
    { value: 'text', label: 'Texto (roteiro, copy)' },
];

function fields(material?: AdminMaterialRow): ActionField[] {
    return [
        { name: 'title', label: 'Título', required: true, defaultValue: material?.title },
        {
            name: 'description',
            label: 'Descrição',
            type: 'textarea',
            defaultValue: material?.description,
        },
        {
            name: 'category',
            label: 'Categoria',
            required: true,
            placeholder: 'apresentação, redes sociais…',
            defaultValue: material?.category,
        },
        {
            name: 'kind',
            label: 'Tipo',
            type: 'select',
            options: kinds,
            defaultValue: material?.kind ?? 'link',
        },
        {
            name: 'url',
            label: 'Link',
            type: 'url',
            hint: 'Obrigatório para link, arquivo e vídeo.',
            defaultValue: material?.url,
        },
        { name: 'body', label: 'Texto', type: 'textarea', defaultValue: material?.body },
        {
            name: 'sortOrder',
            label: 'Ordem',
            type: 'number',
            defaultValue: material?.sortOrder ?? 0,
        },
        {
            name: 'published',
            label: 'Publicado para parceiros',
            type: 'checkbox',
            defaultValue: material?.published ?? false,
        },
    ];
}

export default async function AdminPartnerMaterialsPage() {
    const materials = await apiFetch<AdminMaterialRow[]>('/api/v1/admin/partners/materials');
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Materiais comerciais"
                description="Biblioteca que parceiros ativos veem no painel. Só aparece o que estiver publicado."
                actions={
                    <AdminAction
                        size="md"
                        tone="primary"
                        icon="plus"
                        label="Novo material"
                        title="Novo material"
                        path="/materials"
                        fields={fields()}
                        dropEmpty
                    />
                }
            />
            <AdminPartnersNav current="/admin/partners/materials" />
            <Panel>
                {materials.length === 0 ? (
                    <PartnerEmpty
                        icon="folder"
                        title="Biblioteca vazia"
                        description="Cadastre apresentações, posts e roteiros oficiais para os parceiros usarem."
                    />
                ) : (
                    <ul className="divide-y divide-border">
                        {materials.map((material) => (
                            <li
                                key={material.id}
                                className="flex flex-wrap items-center gap-3 px-5 py-4"
                            >
                                <span className="min-w-56 flex-1">
                                    <span className="flex items-center gap-2 text-[13px] font-semibold">
                                        {material.title}
                                        <Pill tone={material.published ? 'success' : 'neutral'}>
                                            {material.published ? 'Publicado' : 'Rascunho'}
                                        </Pill>
                                    </span>
                                    <span className="mt-0.5 block text-[11.5px] text-muted">
                                        {material.category} ·{' '}
                                        {kinds.find((kind) => kind.value === material.kind)?.label}{' '}
                                        · atualizado {shortDate(material.updatedAt)}
                                    </span>
                                </span>
                                <AdminAction
                                    label="Editar"
                                    icon="edit"
                                    title={`Editar “${material.title}”`}
                                    method="PUT"
                                    path={`/materials/${encodeURIComponent(material.id)}`}
                                    fields={fields(material)}
                                    dropEmpty
                                />
                                <AdminAction
                                    label="Excluir"
                                    tone="danger"
                                    title={`Excluir “${material.title}”`}
                                    description="Parceiros deixam de ver este material."
                                    method="DELETE"
                                    path={`/materials/${encodeURIComponent(material.id)}`}
                                    submitLabel="Excluir"
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>
        </div>
    );
}
