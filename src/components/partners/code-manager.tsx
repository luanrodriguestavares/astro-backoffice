'use client';

import QRCode from 'qrcode';
import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Modal, ModalBody, ModalHeader } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import { partnerRequest } from '@/lib/partners/client';
import { percent, referralLink } from '@/lib/partners/format';
import type { PartnerCode, PartnerTerms } from '@/lib/partners/types';

import { CopyButton } from './copy-button';
import { Panel, PartnerEmpty, Pill } from './partner-ui';

const inputClass = 'ui-control h-11 w-full px-4';

export function CodeManager({
    initial,
    landingUrl,
    terms,
}: {
    initial: PartnerCode[];
    landingUrl: string;
    terms: PartnerTerms;
}) {
    const [codes, setCodes] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [qr, setQr] = useState<PartnerCode | null>(null);

    async function reload() {
        setCodes(await partnerRequest<PartnerCode[]>('/api/partners/codes'));
    }

    async function create(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const formElement = event.currentTarget;
        const form = new FormData(formElement);
        setBusy(true);
        try {
            await partnerRequest('/api/partners/codes', {
                method: 'POST',
                body: JSON.stringify({
                    code: String(form.get('code') ?? ''),
                    campaign: String(form.get('campaign') ?? '').trim() || undefined,
                }),
            });
            formElement.reset();
            await reload();
            showToast({ tone: 'success', description: 'Código criado.' });
        } catch (error) {
            showToast({ tone: 'error', description: (error as Error).message });
        } finally {
            setBusy(false);
        }
    }

    async function toggle(code: PartnerCode) {
        try {
            await partnerRequest(`/api/partners/codes/${code.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status: code.status === 'active' ? 'archived' : 'active' }),
            });
            await reload();
        } catch (error) {
            showToast({ tone: 'error', description: (error as Error).message });
        }
    }

    return (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,.5fr)]">
            <Panel
                title="Seus códigos"
                description="Arquivar um código não afeta as empresas que já entraram por ele."
            >
                {codes.length === 0 ? (
                    <PartnerEmpty
                        icon="link"
                        title="Nenhum código ainda"
                        description="Crie o primeiro ao lado."
                    />
                ) : (
                    <ul className="divide-y divide-border">
                        {codes.map((code) => {
                            const link = referralLink(landingUrl, code.code);
                            const rate =
                                code.visits === 0 ? null : (code.signups / code.visits) * 100;
                            return (
                                <li
                                    key={code.id}
                                    className={`px-5 py-4 sm:px-6 ${code.status === 'archived' ? 'opacity-60' : ''}`}
                                >
                                    <div className="flex flex-wrap items-center gap-3">
                                        <span className="rounded-xl bg-surface-muted px-3 py-1.5 font-mono text-[13px] font-semibold tracking-[.04em]">
                                            {code.code}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate text-[12px] text-muted">
                                            {code.campaign ?? 'Sem campanha'}
                                        </span>
                                        {code.status === 'archived' && (
                                            <Pill tone="neutral">Arquivado</Pill>
                                        )}
                                        <div className="flex items-center gap-1.5">
                                            <CopyButton value={link} label="Link" />
                                            <Button
                                                type="button"
                                                variant="icon"
                                                aria-label="QR Code"
                                                onClick={() => setQr(code)}
                                            >
                                                <Icon name="qr" className="size-4" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                onClick={() => void toggle(code)}
                                            >
                                                {code.status === 'active' ? 'Arquivar' : 'Reativar'}
                                            </Button>
                                        </div>
                                    </div>
                                    <dl className="mt-3 grid grid-cols-4 gap-3 text-[11px]">
                                        <Stat label="Visitas" value={code.visits} />
                                        <Stat label="Cadastros" value={code.signups} />
                                        <Stat label="Conversões" value={code.conversions} />
                                        <Stat
                                            label="Visita → cadastro"
                                            value={
                                                rate === null
                                                    ? '—'
                                                    : `${rate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
                                            }
                                        />
                                    </dl>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Panel>
            <aside className="space-y-5">
                <Panel title="Novo código">
                    <form onSubmit={create} className="space-y-3 p-5">
                        <label className="block text-[12px] font-medium">
                            <span className="mb-1.5 block">Código</span>
                            <input
                                name="code"
                                required
                                minLength={3}
                                maxLength={32}
                                pattern="[A-Za-z0-9\-]{3,32}"
                                placeholder="ANA-BLACKFRIDAY"
                                className={`${inputClass} font-mono uppercase`}
                            />
                        </label>
                        <label className="block text-[12px] font-medium">
                            <span className="mb-1.5 block">Campanha</span>
                            <input
                                name="campaign"
                                maxLength={80}
                                placeholder="Ex.: live de terça"
                                className={inputClass}
                            />
                        </label>
                        <Button type="submit" variant="primary" disabled={busy} className="w-full">
                            <Icon name="plus" className="size-4" />
                            Criar código
                        </Button>
                    </form>
                </Panel>
                <div className="rounded-[22px] border border-border p-5 text-[12px] leading-5 text-muted">
                    <p className="font-semibold text-foreground">Como funciona</p>O link leva à
                    página do Astro e guarda o código até o cadastro, inclusive no login com Google.
                    Quem entra ganha {percent(terms.discountBps)} nos {terms.discountMonths}{' '}
                    primeiros meses pagos.
                </div>
            </aside>
            <QrModal code={qr} landingUrl={landingUrl} onClose={() => setQr(null)} />
        </div>
    );
}

function Stat({ label, value }: { label: string; value: number | string }) {
    return (
        <div>
            <dt className="text-muted">{label}</dt>
            <dd className="mt-0.5 text-[14px] font-semibold tabular-nums">{value}</dd>
        </div>
    );
}

function QrModal({
    code,
    landingUrl,
    onClose,
}: {
    code: PartnerCode | null;
    landingUrl: string;
    onClose(): void;
}) {
    const [svg, setSvg] = useState('');
    const link = code ? referralLink(landingUrl, code.code) : '';

    useEffect(() => {
        if (!link) return;
        void QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(
            setSvg,
        );
    }, [link]);

    function download() {
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `astro-${code?.code ?? 'codigo'}.svg`;
        anchor.click();
        URL.revokeObjectURL(url);
    }

    return (
        <Modal open={code !== null} onClose={onClose} labelledBy="qr-title" maxWidth="max-w-sm">
            <ModalHeader
                titleId="qr-title"
                eyebrow="QR Code"
                title={code?.code ?? ''}
                onClose={onClose}
            />
            <ModalBody>
                <div
                    className="partner-qr mx-auto w-56 rounded-2xl bg-white p-3"
                    // O SVG vem da biblioteca qrcode, gerado a partir do próprio link.
                    dangerouslySetInnerHTML={{ __html: svg }}
                />
                <p className="mt-3 truncate text-center text-[11px] text-muted">{link}</p>
                <Button type="button" variant="primary" onClick={download} className="mt-4 w-full">
                    <Icon name="download" className="size-4" />
                    Baixar SVG
                </Button>
            </ModalBody>
        </Modal>
    );
}
