import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthToast } from '@/components/auth/auth-toast';
import { GoogleLoginButton } from '@/components/auth/google-login-button';
import { PartnerRegisterForm } from '@/components/auth/partner-register-form';
import { apiFetch, AstroApiError } from '@/lib/api/server';
import type { PartnerProgram } from '@/lib/partners/types';

export const metadata: Metadata = { title: 'Seja um Astro Partner' };

export default async function PartnerRegisterPage({
    searchParams,
}: {
    searchParams: Promise<{ error?: string }>;
}) {
    const { error } = await searchParams;
    let program: PartnerProgram | undefined;
    let unavailableCopy = 'O programa está indisponível no momento. Tente novamente em instantes.';
    try {
        program = await apiFetch<PartnerProgram>('/api/v1/partners/public/program');
    } catch (cause) {
        if (cause instanceof AstroApiError && cause.problem.status === 404)
            unavailableCopy = 'O Astro Partners ainda não está habilitado neste ambiente.';
    }
    return (
        <>
            <AuthToast message={error} />
            <header className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#13703f]">
                    Astro Partners
                </p>
                <h1 className="auth-display mt-3 text-[26px] leading-tight tracking-[-.04em] text-[#141414] sm:text-[28px]">
                    Torne-se parceiro
                </h1>
                <p className="mt-1 text-[13.5px] text-[#6a6e73]">
                    Indique o Astro e receba comissão recorrente enquanto seus indicados forem
                    clientes.
                </p>
            </header>
            {program ? (
                <PartnerRegisterForm program={program} />
            ) : (
                <p className="mt-6 rounded-2xl border border-[#f1d7d7] bg-[#fff6f6] px-4 py-3 text-center text-[12.5px] text-[#8a2f2f]">
                    {unavailableCopy}
                </p>
            )}
            <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[.12em] text-[#9a9ea3]">
                <span className="h-px flex-1 bg-[#e6e8eb]" />
                ou continue com o Google
                <span className="h-px flex-1 bg-[#e6e8eb]" />
            </div>
            <GoogleLoginButton partner />
            <p className="mx-auto mt-2 max-w-sm text-center text-[10.5px] leading-4 text-[#858a8f]">
                Com o Google, você completa a inscrição de parceiro logo depois de entrar.
            </p>
            <p className="mt-5 text-center text-[13px] text-[#6a6e73]">
                Já tem uma conta?{' '}
                <Link href="/login?next=/partners" className="auth-link">
                    Entrar
                </Link>
            </p>
        </>
    );
}
