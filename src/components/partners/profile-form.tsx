'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { Icon } from '@/components/ui/icon';
import { showToast } from '@/components/ui/toast';
import { partnerRequest } from '@/lib/partners/client';
import { money, percent, shortDate } from '@/lib/partners/format';
import type { PartnerProfile, PartnerTerms, PartnerVisibility } from '@/lib/partners/types';

import { Panel } from './partner-ui';

const inputClass = 'ui-control h-11 w-full px-4';

const visibilityLabels: Record<keyof PartnerVisibility, string> = {
    bio: 'Apresentação',
    social: 'Redes sociais',
    category: 'Categoria',
    badges: 'Insígnias em destaque',
    joinedAt: 'Data de ingresso',
};

export function ProfileForm({ partner, terms }: { partner: PartnerProfile; terms: PartnerTerms }) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [visibility, setVisibility] = useState(partner.visibility);

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const value = (name: string) => String(form.get(name) ?? '').trim();
        const nullable = (name: string) => value(name) || null;
        setBusy(true);
        try {
            await partnerRequest('/api/partners/profile', {
                method: 'PATCH',
                body: JSON.stringify({
                    displayName: value('displayName'),
                    handle: value('handle'),
                    headline: nullable('headline'),
                    bio: nullable('bio'),
                    avatarUrl: nullable('avatarUrl'),
                    area: value('area'),
                    phone: nullable('phone'),
                    city: nullable('city'),
                    social: {
                        instagram: value('instagram'),
                        linkedin: value('linkedin'),
                        youtube: value('youtube'),
                        tiktok: value('tiktok'),
                        website: value('website'),
                    },
                    visibility,
                    pixKeyType: (value('pixKeyType') || null) as PartnerProfile['pixKeyType'],
                    pixKey: nullable('pixKey'),
                }),
            });
            showToast({ tone: 'success', description: 'Perfil atualizado.' });
            router.refresh();
        } catch (error) {
            showToast({ tone: 'error', description: (error as Error).message });
        } finally {
            setBusy(false);
        }
    }

    return (
        <form
            onSubmit={save}
            className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,.6fr)]"
        >
            <div className="space-y-5">
                <Panel
                    title="Identidade pública"
                    description="O que indicados veem na sua página de parceiro."
                >
                    <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                        <Field label="Nome público">
                            <input
                                name="displayName"
                                defaultValue={partner.displayName}
                                required
                                minLength={2}
                                maxLength={120}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Endereço público" hint="astro · /p/seu-endereco">
                            <input
                                name="handle"
                                defaultValue={partner.handle ?? ''}
                                required
                                minLength={3}
                                maxLength={40}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Título" optional>
                            <input
                                name="headline"
                                defaultValue={partner.headline ?? ''}
                                maxLength={160}
                                placeholder="Consultora de e-commerce"
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Área de atuação">
                            <input
                                name="area"
                                defaultValue={partner.area}
                                required
                                minLength={2}
                                maxLength={120}
                                className={inputClass}
                            />
                        </Field>
                        <div className="sm:col-span-2">
                            <Field label="Apresentação" optional>
                                <textarea
                                    name="bio"
                                    defaultValue={partner.bio ?? ''}
                                    maxLength={1200}
                                    rows={4}
                                    className={`${inputClass} h-auto py-3`}
                                />
                            </Field>
                        </div>
                        <div className="sm:col-span-2">
                            <Field
                                label="URL da foto"
                                optional
                                hint="Link público de uma imagem quadrada."
                            >
                                <input
                                    name="avatarUrl"
                                    type="url"
                                    defaultValue={partner.avatarUrl ?? ''}
                                    maxLength={600}
                                    className={inputClass}
                                />
                            </Field>
                        </div>
                        {(['instagram', 'linkedin', 'youtube', 'tiktok', 'website'] as const).map(
                            (key) => (
                                <Field
                                    key={key}
                                    label={
                                        key === 'website'
                                            ? 'Site'
                                            : key[0]?.toUpperCase() + key.slice(1)
                                    }
                                    optional
                                >
                                    <input
                                        name={key}
                                        defaultValue={partner.social[key] ?? ''}
                                        maxLength={200}
                                        className={inputClass}
                                    />
                                </Field>
                            ),
                        )}
                    </div>
                </Panel>
                <Panel title="Contato" description="Só a equipe Astro vê estes dados.">
                    <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                        <Field label="WhatsApp" optional>
                            <input
                                name="phone"
                                defaultValue={partner.phone ?? ''}
                                maxLength={40}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Cidade" optional>
                            <input
                                name="city"
                                defaultValue={partner.city ?? ''}
                                maxLength={120}
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </Panel>
                <Panel title="Chave Pix" description="Para onde a equipe Astro envia seus saques.">
                    <div id="pix" className="grid gap-4 p-5 sm:grid-cols-[180px_1fr] sm:p-6">
                        <Field label="Tipo">
                            <CustomSelect
                                name="pixKeyType"
                                defaultValue={partner.pixKeyType ?? ''}
                                placeholder="Selecione"
                                options={[
                                    { value: 'cpf', label: 'CPF' },
                                    { value: 'cnpj', label: 'CNPJ' },
                                    { value: 'email', label: 'E-mail' },
                                    { value: 'phone', label: 'Telefone' },
                                    { value: 'random', label: 'Chave aleatória' },
                                ]}
                            />
                        </Field>
                        <Field label="Chave">
                            <input
                                name="pixKey"
                                defaultValue={partner.pixKey ?? ''}
                                maxLength={140}
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </Panel>
            </div>
            <aside className="space-y-5">
                <Panel title="Página pública">
                    <div className="space-y-2.5 p-5">
                        {(Object.keys(visibilityLabels) as (keyof PartnerVisibility)[]).map(
                            (key) => (
                                <label
                                    key={key}
                                    className="flex cursor-pointer items-center justify-between gap-3 text-[12.5px]"
                                >
                                    {visibilityLabels[key]}
                                    <input
                                        type="checkbox"
                                        checked={visibility[key]}
                                        onChange={(event) =>
                                            setVisibility({
                                                ...visibility,
                                                [key]: event.target.checked,
                                            })
                                        }
                                        className="auth-check shrink-0"
                                    />
                                </label>
                            ),
                        )}
                        {partner.handle && (
                            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                                <Link
                                    href={`/p/${partner.handle}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-strong"
                                >
                                    Ver página pública
                                    <Icon name="arrow-right" className="size-3" />
                                </Link>
                                <Link
                                    href={`/p/${partner.handle}/certificado`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand-strong"
                                >
                                    Certificado e selo
                                    <Icon name="arrow-right" className="size-3" />
                                </Link>
                            </div>
                        )}
                    </div>
                </Panel>
                <Panel
                    title="Condições comerciais"
                    description="Valem para você até um novo acordo."
                >
                    <dl className="divide-y divide-border text-[12.5px]">
                        <Row label="Comissão recorrente" value={percent(terms.commissionBps)} />
                        <Row
                            label="Desconto do indicado"
                            value={`${percent(terms.discountBps)} · ${String(terms.discountMonths)} meses`}
                        />
                        <Row
                            label="Liberação"
                            value={`${String(terms.holdDays)} dias após o pagamento`}
                        />
                        <Row
                            label="Saque mínimo"
                            value={
                                terms.minPayoutMinor > 0
                                    ? money(terms.minPayoutMinor)
                                    : 'Sem mínimo'
                            }
                        />
                        <Row
                            label="Termos aceitos"
                            value={`v${partner.termsVersion} · ${shortDate(partner.termsAcceptedAt)}`}
                        />
                        <Row label="Identificador" value={partner.id} mono />
                    </dl>
                </Panel>
                <Button type="submit" variant="primary" disabled={busy} className="w-full">
                    {busy ? 'Salvando…' : 'Salvar perfil'}
                </Button>
            </aside>
        </form>
    );
}

function Row({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
    return (
        <div className="flex items-center justify-between gap-3 px-5 py-3">
            <dt className="text-muted">{label}</dt>
            <dd className={`text-right font-semibold ${mono ? 'font-mono text-[11px]' : ''}`}>
                {value}
            </dd>
        </div>
    );
}

function Field({
    label,
    hint,
    optional = false,
    children,
}: {
    label: string;
    hint?: string;
    optional?: boolean;
    children: React.ReactNode;
}) {
    return (
        <label className="block text-[12px] font-medium">
            <span className="mb-1.5 flex items-center justify-between">
                {label}
                {optional && <span className="text-[10.5px] font-normal text-muted">opcional</span>}
            </span>
            {children}
            {hint && <span className="mt-1.5 block text-[11px] text-muted">{hint}</span>}
        </label>
    );
}
