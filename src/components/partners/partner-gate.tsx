'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { showToast } from '@/components/ui/toast';
import { partnerRequest } from '@/lib/partners/client';
import { money, percent, shortDate } from '@/lib/partners/format';
import type { PartnerAccount } from '@/lib/partners/types';

const inputClass = 'ui-control h-11 w-full px-4';

/** O que o parceiro vê enquanto a parceria não está ativa: inscrição, análise, recusa ou pausa. */
export function PartnerGate({ account }: { account: PartnerAccount }) {
    const partner = account.partner;
    if (partner === null) return <ApplicationForm account={account} />;
    if (partner.status === 'pending')
        return (
            <StatusCard
                icon="clock"
                tone="warning"
                eyebrow="Inscrição recebida"
                title="Estamos analisando seu perfil."
                description="A equipe Astro confere cada parceiro com cuidado. Você recebe um e-mail assim que a análise terminar; enquanto isso, nada precisa ser feito."
                steps={[
                    {
                        label: 'Inscrição enviada',
                        detail: shortDate(partner.createdAt),
                        done: true,
                    },
                    { label: 'Análise da equipe Astro', detail: 'Em andamento', done: false },
                    {
                        label: 'Código, links e painel liberados',
                        detail: 'Após a aprovação',
                        done: false,
                    },
                ]}
            />
        );
    if (partner.status === 'rejected')
        return (
            <StatusCard
                icon="x-circle"
                tone="danger"
                eyebrow="Inscrição não aprovada"
                title="Não foi desta vez."
                description={
                    partner.reviewNote ??
                    'Sua inscrição não foi aprovada agora. Se o seu contexto mudar, fale com a equipe Astro.'
                }
            />
        );
    return (
        <StatusCard
            icon="lock"
            tone="danger"
            eyebrow="Parceria suspensa"
            title="Sua parceria está pausada."
            description="Enquanto a parceria estiver suspensa, novas comissões ficam paradas. Fale com a equipe Astro para entender os próximos passos."
        />
    );
}

function StatusCard({
    icon,
    tone,
    eyebrow,
    title,
    description,
    steps,
}: {
    icon: IconName;
    tone: 'warning' | 'danger';
    eyebrow: string;
    title: string;
    description: string;
    steps?: { label: string; detail: string; done: boolean }[];
}) {
    return (
        <div className="astro-themed-page mx-auto max-w-2xl py-6 sm:py-12">
            <div className="glass-panel rounded-[30px] p-7 sm:p-10">
                <span
                    className={`grid size-12 place-items-center rounded-2xl ${tone === 'warning' ? 'bg-warning/10 text-warning' : 'bg-danger/10 text-danger'}`}
                >
                    <Icon name={icon} className="size-5" />
                </span>
                <p className="mt-6 text-[10px] font-semibold uppercase tracking-[.16em] text-muted">
                    {eyebrow}
                </p>
                <h1 className="mt-2 text-[30px] font-bold leading-[1.05] tracking-[-.045em] sm:text-[36px]">
                    {title}
                </h1>
                <p className="mt-3 max-w-xl text-[14px] leading-6 text-muted">{description}</p>
                {steps && (
                    <ol className="mt-8 space-y-0">
                        {steps.map((step, index) => (
                            <li key={step.label} className="relative flex gap-4 pb-6 last:pb-0">
                                {index < steps.length - 1 && (
                                    <span
                                        aria-hidden="true"
                                        className="absolute left-[13px] top-8 h-[calc(100%-28px)] w-px bg-border"
                                    />
                                )}
                                <span
                                    className={`grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${step.done ? 'bg-brand text-brand-contrast' : 'border border-border bg-surface text-muted'}`}
                                >
                                    {step.done ? (
                                        <Icon name="check" className="size-3.5" />
                                    ) : (
                                        index + 1
                                    )}
                                </span>
                                <span className="pt-0.5">
                                    <span className="block text-[13px] font-semibold">
                                        {step.label}
                                    </span>
                                    <span className="mt-0.5 block text-[12px] text-muted">
                                        {step.detail}
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </div>
    );
}

function ApplicationForm({ account }: { account: PartnerAccount }) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [showTerms, setShowTerms] = useState(false);
    const program = account.program;

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const value = (name: string) => String(form.get(name) ?? '').trim();
        setBusy(true);
        try {
            await partnerRequest('/api/partners/application', {
                method: 'POST',
                body: JSON.stringify({
                    displayName: value('displayName'),
                    area: value('area'),
                    audience: value('audience') || undefined,
                    phone: value('phone') || undefined,
                    city: value('city') || undefined,
                    social: {
                        instagram: value('instagram'),
                        linkedin: value('linkedin'),
                        website: value('website'),
                    },
                    acceptedTermsVersion: program.termsVersion,
                }),
            });
            showToast({
                tone: 'success',
                title: 'Inscrição enviada',
                description: 'Vamos analisar e te avisar por e-mail.',
            });
            router.refresh();
        } catch (error) {
            showToast({ tone: 'error', description: (error as Error).message });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="astro-themed-page grid gap-6 py-2 lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] lg:py-6">
            <aside className="partner-hero relative overflow-hidden rounded-[30px] p-7 sm:p-9">
                <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-brand-strong">
                    Astro Partners
                </p>
                <h1 className="mt-3 text-[32px] font-bold leading-[1.02] tracking-[-.05em] sm:text-[40px]">
                    Indique o Astro.
                    <br />
                    Cresça junto.
                </h1>
                <p className="mt-4 max-w-md text-[14px] leading-6 text-muted">
                    Para quem constrói operações digitais e quer levar uma estrutura de pagamentos
                    melhor aos clientes, com reconhecimento e receita recorrente.
                </p>
                <ul className="mt-8 space-y-4">
                    <Benefit
                        icon="repeat"
                        title={`${percent(program.commissionBps)} recorrente e vitalício`}
                        text="Sobre a mensalidade do Astro paga por cada empresa indicada, enquanto ela continuar cliente."
                    />
                    <Benefit
                        icon="gift"
                        title={`${percent(program.discountBps)} para quem você indica`}
                        text={`Nos ${String(program.discountMonths)} primeiros meses pagos do plano.`}
                    />
                    <Benefit
                        icon="coins"
                        title="Saque por Pix"
                        text={`Comissões liberadas ${String(program.holdDays)} dias após cada pagamento. ${program.minPayoutMinor > 0 ? `Saque a partir de ${money(program.minPayoutMinor)}.` : 'Saque quando e quanto quiser.'}`}
                    />
                </ul>
            </aside>

            <form onSubmit={submit} className="glass-panel rounded-[30px] p-6 sm:p-8">
                <h2 className="text-lg font-semibold tracking-[-.03em]">Sua inscrição</h2>
                <p className="mt-1 text-[12.5px] text-muted">
                    Conte quem você é. A aprovação libera seu código, links e painel.
                </p>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <Field label="Nome público" hint="Como você aparece para indicados.">
                        <input
                            name="displayName"
                            required
                            minLength={2}
                            maxLength={120}
                            className={inputClass}
                        />
                    </Field>
                    <Field label="Área de atuação" hint="Ex.: agência, consultoria, infoprodutor.">
                        <input
                            name="area"
                            required
                            minLength={2}
                            maxLength={120}
                            className={inputClass}
                        />
                    </Field>
                    <Field label="Instagram" optional>
                        <input
                            name="instagram"
                            maxLength={200}
                            placeholder="@voce"
                            className={inputClass}
                        />
                    </Field>
                    <Field label="LinkedIn" optional>
                        <input
                            name="linkedin"
                            maxLength={200}
                            placeholder="linkedin.com/in/voce"
                            className={inputClass}
                        />
                    </Field>
                    <Field label="Site" optional>
                        <input
                            name="website"
                            maxLength={200}
                            placeholder="https://"
                            className={inputClass}
                        />
                    </Field>
                    <Field label="WhatsApp" optional>
                        <input name="phone" maxLength={40} inputMode="tel" className={inputClass} />
                    </Field>
                    <Field label="Cidade" optional>
                        <input name="city" maxLength={120} className={inputClass} />
                    </Field>
                    <div className="sm:col-span-2">
                        <Field label="Para quem você pretende indicar o Astro?" optional>
                            <textarea
                                name="audience"
                                maxLength={600}
                                rows={3}
                                className={`${inputClass} h-auto py-3`}
                                placeholder="Seu público, seus clientes, onde você atua."
                            />
                        </Field>
                    </div>
                </div>
                <div className="mt-5 rounded-2xl border border-border bg-surface-muted/40 p-4">
                    <label className="flex cursor-pointer items-start gap-3 text-[12.5px] leading-5">
                        <input type="checkbox" required className="auth-check mt-1 shrink-0" />
                        <span>
                            Li e aceito os termos do Astro Partners (versão {program.termsVersion}).{' '}
                            <button
                                type="button"
                                onClick={() => setShowTerms((open) => !open)}
                                className="font-semibold text-brand-strong underline-offset-2 hover:underline"
                            >
                                {showTerms ? 'Ocultar termos' : 'Ler termos'}
                            </button>
                        </span>
                    </label>
                    {showTerms && (
                        <p className="mt-3 max-h-56 overflow-y-auto whitespace-pre-line border-t border-border pt-3 text-[12px] leading-5 text-muted">
                            {program.termsText}
                        </p>
                    )}
                </div>
                <Button type="submit" variant="primary" disabled={busy} className="mt-6 w-full">
                    {busy ? 'Enviando…' : 'Enviar inscrição'}
                    <Icon name="arrow-right" className="size-4" />
                </Button>
            </form>
        </div>
    );
}

function Benefit({ icon, title, text }: { icon: IconName; title: string; text: string }) {
    return (
        <li className="flex gap-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-strong">
                <Icon name={icon} className="size-4" />
            </span>
            <span>
                <span className="block text-[13.5px] font-semibold">{title}</span>
                <span className="mt-0.5 block text-[12.5px] leading-5 text-muted">{text}</span>
            </span>
        </li>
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
