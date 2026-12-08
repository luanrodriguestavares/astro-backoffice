import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';

import '@/components/partners/partners.css';

import { PartnerSeal } from '@/components/partners/partner-seal';
import { PrintButton } from '@/components/partners/print-button';
import { Icon } from '@/components/ui/icon';
import { apiFetch, AstroApiError } from '@/lib/api/server';
import { shortDate } from '@/lib/partners/format';
import type { PublicPartner } from '@/lib/partners/types';

export const metadata: Metadata = { title: 'Certificado de parceria Astro' };

/** Certificado verificável: os dados vêm da API na hora; parceria suspensa aparece como inválida. */
export default async function PartnerCertificatePage({
    params,
}: {
    params: Promise<{ handle: string }>;
}) {
    const { handle } = await params;
    let certificate: PublicPartner & { valid: boolean };
    try {
        const profile = await apiFetch<PublicPartner>(
            `/api/v1/partners/public/profiles/${encodeURIComponent(handle)}`,
        );
        certificate = await apiFetch<PublicPartner & { valid: boolean }>(
            `/api/v1/partners/public/certificates/${encodeURIComponent(profile.id)}`,
        );
    } catch (error) {
        if (error instanceof AstroApiError && error.problem.status === 404) notFound();
        throw error;
    }
    const host = (await headers()).get('host') ?? 'app.astroengine.com.br';
    const verifyUrl = `https://${host}/p/${handle}/certificado`;
    // O SVG vem da biblioteca qrcode, gerado a partir da própria URL de verificação.
    const qr = await QRCode.toString(verifyUrl, {
        type: 'svg',
        margin: 0,
        errorCorrectionLevel: 'M',
        color: { dark: '#0f2a1c', light: '#0000' },
    });
    const issuedAt = shortDate(new Date().toISOString());

    return (
        <main className="min-h-screen bg-[#e7ebe8] px-4 py-8 print:bg-white print:p-0 sm:py-14">
            <div className="mx-auto max-w-5xl">
                <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
                    <a
                        href={`/p/${handle}`}
                        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#4a5a50] hover:text-[#101214]"
                    >
                        <Icon name="arrow-right" className="size-3.5 rotate-180" />
                        Perfil de {certificate.displayName}
                    </a>
                    <PrintButton />
                </div>
                <article className="partner-certificate relative overflow-hidden rounded-[28px] px-8 py-12 shadow-[0_40px_90px_-40px_rgb(16_18_20_/_45%)] print:rounded-none print:shadow-none sm:aspect-[1.414] sm:px-16 sm:py-14">
                    <div className="partner-certificate-frame" aria-hidden="true" />
                    {!certificate.valid && (
                        <p className="relative mx-auto mb-6 w-fit rounded-full bg-[#fde8e6] px-4 py-1.5 text-[11px] font-semibold text-[#b42318]">
                            Parceria inativa: este certificado não é válido no momento.
                        </p>
                    )}
                    <div className="relative flex h-full flex-col">
                        <header className="flex items-start justify-between gap-4">
                            {/* eslint-disable-next-line @next/next/no-img-element -- logo estático */}
                            <img
                                src="/astro-logo-dark.svg"
                                alt="Astro"
                                width={120}
                                height={28}
                                className="h-7 w-auto"
                            />
                            <p className="text-right text-[10px] uppercase tracking-[.18em] text-[#6c7a71]">
                                Certificado nº
                                <span className="mt-1 block font-mono text-[11px] normal-case tracking-normal text-[#1d2a22]">
                                    {certificate.id}
                                </span>
                            </p>
                        </header>

                        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                            <p className="text-[11px] font-semibold uppercase tracking-[.34em] text-[#13703f]">
                                Certificado de parceria oficial
                            </p>
                            <p className="mt-7 text-[14px] text-[#5d6166]">
                                O Astro Engine certifica que
                            </p>
                            <h1 className="mt-3 font-[family-name:var(--font-display)] text-[40px] font-semibold leading-[1.05] tracking-[-.045em] text-[#0d1a12] sm:text-[56px]">
                                {certificate.displayName}
                            </h1>
                            <span
                                className="mt-5 h-px w-40 bg-gradient-to-r from-transparent via-[#2ee37f] to-transparent"
                                aria-hidden="true"
                            />
                            <p className="mx-auto mt-5 max-w-xl text-[14px] leading-7 text-[#3f4245]">
                                é parceiro comercial oficial do <strong>Astro Partners</strong>,
                                autorizado a apresentar e indicar o Astro Engine
                                {certificate.joinedAt
                                    ? ` desde ${shortDate(certificate.joinedAt)}`
                                    : ''}
                                {certificate.category
                                    ? `, na categoria ${certificate.category}`
                                    : ''}
                                .
                            </p>
                        </div>

                        <footer className="grid items-end gap-8 sm:grid-cols-[1fr_auto_1fr]">
                            <dl className="space-y-3 text-[11.5px]">
                                <div>
                                    <dt className="text-[10px] uppercase tracking-[.14em] text-[#8a8f94]">
                                        Situação
                                    </dt>
                                    <dd
                                        className={`mt-1 inline-flex items-center gap-1.5 font-semibold ${certificate.valid ? 'text-[#13703f]' : 'text-[#b42318]'}`}
                                    >
                                        <Icon
                                            name={certificate.valid ? 'check-circle' : 'x-circle'}
                                            className="size-3.5"
                                        />
                                        {certificate.valid ? 'Ativa e verificada' : 'Inativa'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-[10px] uppercase tracking-[.14em] text-[#8a8f94]">
                                        Emitido em
                                    </dt>
                                    <dd className="mt-1 font-semibold text-[#1d2a22]">
                                        {issuedAt}
                                    </dd>
                                </div>
                                <div className="pt-2">
                                    <span className="block w-44 border-t border-[#1d2a22]/40 pt-1.5 text-[10.5px] text-[#5d6166]">
                                        Equipe Astro Partners
                                    </span>
                                </div>
                            </dl>
                            <div className="justify-self-center">
                                <PartnerSeal />
                            </div>
                            <div className="flex items-end gap-3 sm:justify-self-end">
                                <div className="text-right text-[10.5px] leading-4 text-[#5d6166]">
                                    <p className="font-semibold text-[#1d2a22]">
                                        Verifique a autenticidade
                                    </p>
                                    <p className="mt-1 max-w-[180px] break-all">
                                        {verifyUrl.replace('https://', '')}
                                    </p>
                                </div>
                                <div
                                    className="partner-certificate-qr size-[84px] shrink-0 rounded-xl bg-white p-2 shadow-[0_6px_20px_-10px_rgb(0_0_0_/_30%)]"
                                    dangerouslySetInnerHTML={{ __html: qr }}
                                />
                            </div>
                        </footer>
                    </div>
                </article>
            </div>
        </main>
    );
}
