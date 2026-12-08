'use client';

import { FormEvent, useRef, useState } from 'react';

import { PasswordInput } from '@/components/auth/password-input';
import { CustomSelect } from '@/components/ui/custom-select';
import { Icon } from '@/components/ui/icon';
import { privacyUrl, termsUrl } from '@/lib/legal/terms';
import { percent } from '@/lib/partners/format';
import type { PartnerProgram } from '@/lib/partners/types';

const inputClass =
    'h-11 w-full rounded-full border border-[#e6e8eb] bg-white/75 px-4 text-[13.5px] font-normal text-[#111111] outline-none transition duration-200 placeholder:text-[#a9adb1] hover:border-[#d9dde1] focus:border-[#5ef09e] focus:bg-white focus:shadow-[0_0_0_4px_rgb(46_227_127_/_14%)]';

const steps = [
    { label: 'Você', description: 'Como podemos chamar você' },
    { label: 'Senha', description: 'Proteja seu acesso' },
    { label: 'Perfil', description: 'Como você atua' },
    { label: 'Confirmar', description: 'Regras do programa' },
];

const partnerAreaOptions = [
    { value: 'Agência', label: 'Agência' },
    { value: 'Consultoria', label: 'Consultoria' },
    { value: 'Desenvolvimento e tecnologia', label: 'Desenvolvimento e tecnologia' },
    { value: 'Criação de conteúdo', label: 'Criação de conteúdo' },
    { value: 'Infoprodutos e educação', label: 'Infoprodutos e educação' },
    { value: 'Serviços profissionais', label: 'Serviços profissionais' },
    { value: 'other', label: 'Outra área' },
];

/** Cadastro curto: os dados complementares ficam para o perfil, depois da criação da conta. */
export function PartnerRegisterForm({ program }: { program: PartnerProgram }) {
    const formRef = useRef<HTMLFormElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);
    const confirmationRef = useRef<HTMLInputElement>(null);
    const [step, setStep] = useState(0);
    const [busy, setBusy] = useState(false);
    const [showTerms, setShowTerms] = useState(false);
    const [name, setName] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [areaChoice, setAreaChoice] = useState('');
    const [customArea, setCustomArea] = useState('');
    const [areaError, setAreaError] = useState('');

    function validateStep(index: number) {
        const section = formRef.current?.querySelector<HTMLElement>(`[data-step="${index}"]`);
        const fields = section?.querySelectorAll<HTMLInputElement>('input');
        if (!fields) return false;
        if (index === 2) {
            const selectedArea = areaChoice === 'other' ? customArea.trim() : areaChoice;
            if (!selectedArea) {
                setAreaError(
                    areaChoice === 'other'
                        ? 'Informe sua área de atuação.'
                        : 'Selecione sua área de atuação.',
                );
                return false;
            }
            setAreaError('');
        }
        if (index === 1 && confirmationRef.current) {
            confirmationRef.current.setCustomValidity(
                confirmationRef.current.value === passwordRef.current?.value
                    ? ''
                    : 'As senhas precisam ser iguais.',
            );
        }
        for (const field of fields) {
            if (!field.checkValidity()) {
                field.reportValidity();
                return false;
            }
        }
        return true;
    }

    function advance() {
        if (!validateStep(step)) return;
        if (step === 0 && !displayName) setDisplayName(name);
        setStep((current) => Math.min(current + 1, steps.length - 1));
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        if (step < steps.length - 1) {
            event.preventDefault();
            advance();
            return;
        }
        if (!validateStep(step)) {
            event.preventDefault();
            return;
        }
        setBusy(true);
    }

    return (
        <form
            ref={formRef}
            method="post"
            action="/api/auth/register-partner"
            onSubmit={submit}
            className="mt-5"
        >
            <input type="hidden" name="programTermsVersion" value={program.termsVersion} />

            <ol className="grid grid-cols-4" aria-label="Etapas do cadastro">
                {steps.map((item, index) => (
                    <li key={item.label} className="relative min-w-0">
                        {index > 0 && (
                            <span
                                aria-hidden="true"
                                className={`absolute right-[calc(50%+18px)] top-[13px] h-[2px] w-[calc(100%-36px)] rounded-full transition ${index <= step ? 'bg-[#5ef09e]' : 'bg-[#e5e8ea]'}`}
                            />
                        )}
                        <button
                            type="button"
                            disabled={index > step}
                            onClick={() => index < step && setStep(index)}
                            aria-current={index === step ? 'step' : undefined}
                            className="flex w-full flex-col items-center text-center disabled:cursor-default"
                        >
                            <span
                                className={`relative z-10 grid size-7 place-items-center rounded-full text-[11px] font-semibold transition ${
                                    index === step
                                        ? 'bg-[#22c46c] text-white shadow-[0_0_0_4px_rgb(46_227_127_/_14%)]'
                                        : index < step
                                          ? 'bg-[#22c46c] text-white'
                                          : 'bg-[#edf0f1] text-[#74797e]'
                                }`}
                            >
                                {index < step ? (
                                    <Icon name="check" className="size-3.5" />
                                ) : (
                                    index + 1
                                )}
                            </span>
                            <span
                                className={`mt-2 truncate text-[11.5px] font-semibold ${index <= step ? 'text-[#17191b]' : 'text-[#7f8489]'}`}
                            >
                                {item.label}
                            </span>
                        </button>
                    </li>
                ))}
            </ol>

            <div className="mt-4 border-t border-[#e6e8eb] pt-4">
                <section data-step="0" hidden={step !== 0}>
                    <StepHeading
                        title="Vamos começar por você"
                        description={steps[0].description}
                    />
                    <div className="mt-3.5 space-y-3">
                        <Field label="Nome completo">
                            <input
                                name="name"
                                required
                                minLength={2}
                                maxLength={120}
                                autoComplete="name"
                                placeholder="Seu nome"
                                value={name}
                                onChange={(event) => setName(event.currentTarget.value)}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="E-mail">
                            <input
                                name="email"
                                type="email"
                                required
                                maxLength={254}
                                autoComplete="email"
                                placeholder="voce@empresa.com"
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </section>

                <section data-step="1" hidden={step !== 1}>
                    <StepHeading title="Crie uma senha" description={steps[1].description} />
                    <div className="mt-3.5 space-y-3">
                        <Field label="Senha" hint="Use pelo menos 12 caracteres">
                            <PasswordInput
                                ref={passwordRef}
                                name="password"
                                required
                                minLength={12}
                                maxLength={128}
                                autoComplete="new-password"
                                placeholder="Crie uma senha"
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Confirmar senha">
                            <PasswordInput
                                ref={confirmationRef}
                                name="passwordConfirmation"
                                required
                                minLength={12}
                                maxLength={128}
                                autoComplete="new-password"
                                placeholder="Repita a senha"
                                className={inputClass}
                                onChange={(event) => event.currentTarget.setCustomValidity('')}
                            />
                        </Field>
                    </div>
                </section>

                <section data-step="2" hidden={step !== 2}>
                    <StepHeading title="Monte seu perfil" description={steps[2].description} />
                    <div className="mt-3.5 space-y-3">
                        <Field label="Nome público" hint="Você pode alterar isso depois.">
                            <input
                                name="displayName"
                                required
                                minLength={2}
                                maxLength={120}
                                value={displayName}
                                onChange={(event) => setDisplayName(event.currentTarget.value)}
                                className={inputClass}
                            />
                        </Field>
                        <Field label="Área de atuação">
                            <CustomSelect
                                name="areaPreset"
                                value={areaChoice}
                                options={partnerAreaOptions}
                                placeholder="Selecione sua área"
                                onValueChange={(value) => {
                                    setAreaChoice(value);
                                    setAreaError('');
                                }}
                            />
                            {areaChoice === 'other' ? (
                                <input
                                    name="area"
                                    required
                                    minLength={2}
                                    maxLength={120}
                                    value={customArea}
                                    onChange={(event) => {
                                        setCustomArea(event.currentTarget.value);
                                        setAreaError('');
                                    }}
                                    placeholder="Qual é a sua área?"
                                    className={`${inputClass} mt-2`}
                                />
                            ) : (
                                <input type="hidden" name="area" value={areaChoice} />
                            )}
                            {areaError && (
                                <span
                                    role="alert"
                                    className="mt-1 block text-[10.5px] font-normal text-[#b42318]"
                                >
                                    {areaError}
                                </span>
                            )}
                        </Field>
                    </div>
                    <p className="mt-4 flex items-start gap-2 rounded-2xl bg-[#f2f8f4] px-3.5 py-3 text-[11.5px] leading-5 text-[#4f6658]">
                        <Icon name="check" className="mt-0.5 size-3.5 shrink-0 text-[#198c4b]" />
                        Instagram, WhatsApp, cidade, público e site podem ser adicionados depois no
                        seu perfil.
                    </p>
                </section>

                <section data-step="3" hidden={step !== 3}>
                    <StepHeading title="Confira e envie" description={steps[3].description} />
                    <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                        <Highlight value={percent(program.commissionBps)} label="recorrente" />
                        <Highlight value={percent(program.discountBps)} label="indicados" />
                        <Highlight value="Pix" label="saques" />
                    </div>
                    <div className="mt-3 rounded-2xl border border-[#e6e8eb] bg-white/60 p-3.5 text-[11.5px] leading-5 text-[#4a4e52]">
                        <label className="flex cursor-pointer items-start gap-3">
                            <input
                                type="checkbox"
                                name="terms"
                                required
                                className="auth-check mt-0.5 shrink-0"
                            />
                            <span>
                                Aceito os{' '}
                                <a
                                    href={termsUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="auth-link"
                                >
                                    Termos de Uso
                                </a>
                                , a{' '}
                                <a
                                    href={privacyUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="auth-link"
                                >
                                    Política de Privacidade
                                </a>{' '}
                                e os termos do Astro Partners.{' '}
                                <button
                                    type="button"
                                    onClick={() => setShowTerms((open) => !open)}
                                    className="auth-link"
                                >
                                    {showTerms ? 'Ocultar regras' : 'Ler regras'}
                                </button>
                            </span>
                        </label>
                        {showTerms && (
                            <p className="mt-3 max-h-36 overflow-y-auto whitespace-pre-line border-t border-[#eceef0] pt-3 text-[11px] text-[#6a6e73]">
                                {program.termsText}
                            </p>
                        )}
                    </div>
                </section>
            </div>

            <div className="mt-4 flex gap-2.5">
                {step > 0 && (
                    <button
                        type="button"
                        onClick={() => setStep((current) => Math.max(0, current - 1))}
                        className="auth-secondary flex h-11 items-center justify-center rounded-full px-5 text-[13px] font-medium text-[#3a3e42]"
                    >
                        Voltar
                    </button>
                )}
                <button
                    type={step === steps.length - 1 ? 'submit' : 'button'}
                    onClick={step === steps.length - 1 ? undefined : advance}
                    disabled={busy}
                    className="auth-cta flex h-11 flex-1 items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-60"
                >
                    {busy
                        ? 'Enviando…'
                        : step === steps.length - 1
                          ? 'Enviar inscrição'
                          : 'Continuar'}
                    <Icon name="arrow-right" className="size-4" />
                </button>
            </div>
            <p className="mt-3 text-center text-[10.5px] text-[#858a8f]">
                A inscrição passa por análise antes da liberação do painel.
            </p>
        </form>
    );
}

function StepHeading({ title, description }: { title: string; description: string }) {
    return (
        <div>
            <h2 className="auth-display text-[15px] font-bold tracking-[-.02em] text-[#101214]">
                {title}
            </h2>
            <p className="mt-0.5 text-[11.5px] text-[#7a7e83]">{description}</p>
        </div>
    );
}

function Highlight({ value, label }: { value: string; label: string }) {
    return (
        <span className="rounded-2xl border border-[#e6e8eb] bg-white/70 px-2 py-2.5">
            <span className="block text-[15px] font-bold tracking-[-.03em] text-[#141414]">
                {value}
            </span>
            <span className="block truncate text-[9.5px] text-[#7a7e83]">{label}</span>
        </span>
    );
}

function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <label className="block text-[12px] font-medium text-[#2b2e31]">
            <span className="mb-1.5 block">{label}</span>
            {children}
            {hint && (
                <span className="mt-1 block text-[10.5px] font-normal text-[#7a7e83]">{hint}</span>
            )}
        </label>
    );
}
