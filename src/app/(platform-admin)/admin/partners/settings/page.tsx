import { AdminAction } from '@/components/partners/admin/admin-action';
import { AdminPartnersNav } from '@/components/partners/admin/admin-partners-nav';
import { Panel } from '@/components/partners/partner-ui';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import { money, percent, shortDate } from '@/lib/partners/format';
import type { AdminPartnerSettings } from '@/lib/partners/types';

export default async function AdminPartnerSettingsPage() {
    const settings = await apiFetch<AdminPartnerSettings>('/api/v1/admin/partners/settings');
    return (
        <div className="astro-themed-page">
            <PageHeader
                eyebrow="Astro Partners"
                title="Regras e termos"
                description="Regras globais valem para novos parceiros. Quem já foi aprovado mantém as condições congeladas na aprovação, salvo ajuste individual."
            />
            <AdminPartnersNav current="/admin/partners/settings" />
            <div className="grid gap-5 xl:grid-cols-2">
                <Panel
                    title="Regras do programa"
                    description={`Atualizado em ${shortDate(settings.updatedAt)}`}
                    actions={
                        <AdminAction
                            label="Editar"
                            icon="edit"
                            title="Regras globais"
                            method="PUT"
                            path="/settings"
                            fields={[
                                {
                                    name: 'commissionBps',
                                    label: 'Comissão recorrente',
                                    type: 'percent',
                                    required: true,
                                    defaultValue: settings.commissionBps,
                                },
                                {
                                    name: 'discountBps',
                                    label: 'Desconto do indicado',
                                    type: 'percent',
                                    required: true,
                                    defaultValue: settings.discountBps,
                                },
                                {
                                    name: 'discountMonths',
                                    label: 'Meses pagos com desconto',
                                    type: 'number',
                                    required: true,
                                    defaultValue: settings.discountMonths,
                                },
                                {
                                    name: 'holdDays',
                                    label: 'Dias até liberar a comissão',
                                    type: 'number',
                                    required: true,
                                    defaultValue: settings.holdDays,
                                },
                                {
                                    name: 'minPayoutMinor',
                                    label: 'Saque mínimo',
                                    type: 'money',
                                    required: true,
                                    defaultValue: settings.minPayoutMinor,
                                },
                                {
                                    name: 'founderUntil',
                                    label: 'Insígnia Fundador até',
                                    type: 'date',
                                    defaultValue: settings.founderUntil,
                                },
                            ]}
                        />
                    }
                >
                    <dl className="grid grid-cols-2 gap-4 p-5 text-[12.5px] sm:p-6">
                        <Item
                            label="Comissão"
                            value={`${percent(settings.commissionBps)} recorrente`}
                        />
                        <Item
                            label="Desconto do indicado"
                            value={`${percent(settings.discountBps)} por ${String(settings.discountMonths)} meses pagos`}
                        />
                        <Item
                            label="Liberação"
                            value={`${String(settings.holdDays)} dias após o pagamento`}
                        />
                        <Item
                            label="Saque mínimo"
                            value={
                                settings.minPayoutMinor > 0
                                    ? money(settings.minPayoutMinor)
                                    : 'Sem mínimo'
                            }
                        />
                        <Item
                            label="Fundador até"
                            value={
                                settings.founderUntil
                                    ? shortDate(settings.founderUntil)
                                    : 'Encerrado'
                            }
                        />
                    </dl>
                </Panel>
                <Panel
                    title="Categorias de desempenho"
                    description="Calculadas por clientes pagantes ativos. Não são insígnias: sobem e descem."
                    actions={
                        <AdminAction
                            label="Editar"
                            icon="edit"
                            title="Categorias"
                            description="Uma por linha: código;nome;mínimo de clientes ativos. Ex.: gold;Gold;10"
                            method="PUT"
                            path="/settings"
                            fields={[
                                {
                                    name: 'categories',
                                    label: 'Categorias',
                                    type: 'categories',
                                    required: true,
                                    defaultValue: settings.categories
                                        .map(
                                            (item) =>
                                                `${item.code};${item.name};${String(item.minClients)}`,
                                        )
                                        .join('\n'),
                                },
                            ]}
                        />
                    }
                >
                    <ul className="divide-y divide-border">
                        {settings.categories.map((category) => (
                            <li
                                key={category.code}
                                className="flex justify-between px-5 py-3 text-[12.5px]"
                            >
                                <span className="font-semibold">{category.name}</span>
                                <span className="text-muted">
                                    a partir de {category.minClients} clientes ativos
                                </span>
                            </li>
                        ))}
                    </ul>
                </Panel>
            </div>
            <Panel
                title={`Termos do programa · versão ${settings.termsVersion}`}
                description="Publicar um texto novo exige uma versão nova. Cada aceite fica registrado com a versão."
                className="mt-5"
                actions={
                    <AdminAction
                        label="Publicar nova versão"
                        icon="edit"
                        title="Nova versão dos termos"
                        method="PUT"
                        path="/settings"
                        fields={[
                            {
                                name: 'termsVersion',
                                label: 'Versão',
                                required: true,
                                placeholder: new Date().toISOString().slice(0, 10),
                            },
                            {
                                name: 'termsText',
                                label: 'Texto dos termos',
                                type: 'textarea',
                                required: true,
                                defaultValue: settings.termsText,
                            },
                        ]}
                    />
                }
            >
                <p className="max-h-96 overflow-y-auto whitespace-pre-line p-5 text-[12.5px] leading-6 text-muted sm:p-6">
                    {settings.termsText}
                </p>
            </Panel>
        </div>
    );
}

function Item({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <dt className="text-[10.5px] font-semibold uppercase tracking-[.08em] text-muted">
                {label}
            </dt>
            <dd className="mt-1">{value}</dd>
        </div>
    );
}
