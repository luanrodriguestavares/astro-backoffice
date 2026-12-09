'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { Icon } from '@/components/ui/icon';
import { showToast } from '@/components/ui/toast';
import type { Organization, OrganizationProduction } from '@/lib/api/types';
import { ACCEPTABLE_USE_VERSION, acceptableUseUrl, termsUrl } from '@/lib/legal/terms';

/**
 * Ativação do modo Produção, dentro do modal de conexão: o gateway de produção só é aceito pela
 * API com CPF/CNPJ válido e o aceite da Política de Uso Aceitável. Não é um <form> próprio porque
 * fica dentro do formulário do gateway.
 */
export function ProductionActivation({
    production,
    organizationVersion,
    onActivated,
}: {
    production: OrganizationProduction;
    organizationVersion: number;
    onActivated: (production: OrganizationProduction) => void;
}) {
    const [documentType, setDocumentType] = useState('CNPJ');
    const [documentNumber, setDocumentNumber] = useState('');
    const [accepted, setAccepted] = useState(false);
    const [loading, setLoading] = useState(false);
    const needsDocument = !production.documentReady;
    const valid =
        accepted && (!needsDocument || isValidDocument(documentType, documentNumber.trim()));

    async function activate() {
        setLoading(true);
        const response = await fetch('/api/settings/organization', {
            method: 'PATCH',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                version: organizationVersion,
                acceptedAcceptableUseVersion: ACCEPTABLE_USE_VERSION,
                ...(needsDocument ? { documentType, documentNumber: documentNumber.trim() } : {}),
            }),
        });
        const body = (await response.json()) as { data?: Organization; detail?: string };
        setLoading(false);
        if (!response.ok) {
            showToast({
                tone: 'error',
                description: body.detail ?? 'Não foi possível ativar o modo Produção.',
            });
            return;
        }
        showToast({ tone: 'success', description: 'Modo Produção ativado.' });
        onActivated({
            ...production,
            ready: true,
            documentReady: true,
            acceptableUseReady: true,
            acceptableUseAcceptedAt: new Date().toISOString(),
        });
    }

    return (
        <section className="rounded-2xl border border-warning/25 bg-warning/8 p-4 sm:col-span-2">
            <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-warning">
                    <Icon name="shield" className="size-4" />
                </span>
                <div className="min-w-0">
                    <h3 className="text-[13px] font-semibold">Ative o modo Produção</h3>
                    <p className="mt-1 text-[12px] leading-5 text-muted">
                        Para receber pagamentos reais, informe o CPF ou CNPJ da empresa e aceite a
                        Política de Uso Aceitável. O sandbox continua liberado sem isso.
                    </p>
                </div>
            </div>
            {needsDocument && (
                <div className="mt-4 grid gap-3 sm:grid-cols-[140px_1fr]">
                    <label className="text-[12px] font-semibold">
                        Documento
                        <div className="mt-1.5">
                            <CustomSelect
                                name="productionDocumentType"
                                value={documentType}
                                onValueChange={setDocumentType}
                                options={[
                                    { value: 'CNPJ', label: 'CNPJ' },
                                    { value: 'CPF', label: 'CPF' },
                                ]}
                            />
                        </div>
                    </label>
                    <label className="text-[12px] font-semibold">
                        Número
                        <input
                            value={documentNumber}
                            onChange={(event) => setDocumentNumber(event.target.value)}
                            inputMode={documentType === 'CPF' ? 'numeric' : 'text'}
                            placeholder={
                                documentType === 'CPF' ? '000.000.000-00' : '00.000.000/0000-00'
                            }
                            aria-invalid={
                                documentNumber.trim() !== '' &&
                                !isValidDocument(documentType, documentNumber.trim())
                            }
                            className="ui-control-frame mt-1.5 h-11 w-full px-3.5 text-[13px] font-normal outline-none aria-[invalid=true]:border-danger"
                        />
                    </label>
                </div>
            )}
            <label className="mt-4 flex items-start gap-2.5 text-[12px] leading-5">
                <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(event) => setAccepted(event.target.checked)}
                    className="mt-0.5 size-4 shrink-0 accent-brand"
                />
                <span>
                    Li e aceito os{' '}
                    <a href={termsUrl} target="_blank" rel="noopener" className="underline">
                        Termos de Uso
                    </a>{' '}
                    e a{' '}
                    <a href={acceptableUseUrl} target="_blank" rel="noopener" className="underline">
                        Política de Uso Aceitável
                    </a>
                    . Não vou vender produtos ilícitos, praticar fraude nem atividades ilegais.
                </span>
            </label>
            <div className="mt-4 flex justify-end">
                <Button
                    type="button"
                    variant="primary"
                    disabled={!valid || loading}
                    onClick={() => void activate()}
                >
                    {loading ? 'Ativando...' : 'Ativar modo Produção'}
                </Button>
            </div>
        </section>
    );
}

const onlyAlphanumeric = (value: string) => value.replaceAll(/[^0-9A-Za-z]/g, '').toUpperCase();

/** Mesma regra da API (production-readiness.ts): dígitos verificadores de CPF e CNPJ. */
export function isValidDocument(type: string, raw: string) {
    const value = onlyAlphanumeric(raw);
    if (type === 'CPF') {
        if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) return false;
        const digit = (length: number) => {
            let sum = 0;
            for (let i = 0; i < length; i++) sum += Number(value[i]) * (length + 1 - i);
            const rest = (sum * 10) % 11;
            return rest === 10 ? 0 : rest;
        };
        return digit(9) === Number(value[9]) && digit(10) === Number(value[10]);
    }
    if (!/^[0-9A-Z]{12}\d{2}$/.test(value) || /^(\d)\1{13}$/.test(value)) return false;
    const digit = (length: number) => {
        const weights =
            length === 12
                ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
                : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        let sum = 0;
        for (let i = 0; i < length; i++) sum += (value.charCodeAt(i) - 48) * (weights[i] ?? 0);
        const rest = sum % 11;
        return rest < 2 ? 0 : 11 - rest;
    };
    return digit(12) === Number(value[12]) && digit(13) === Number(value[13]);
}
