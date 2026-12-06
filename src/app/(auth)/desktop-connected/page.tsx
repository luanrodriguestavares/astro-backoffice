import type { Metadata } from 'next';

import { OpenDesktopApp } from '@/components/auth/open-desktop-app';
import { Brand } from '@/components/brand';
import { Icon } from '@/components/ui/icon';
import { landingPublicUrl } from '@/lib/api/config';

export const metadata: Metadata = { title: 'Login no Astro Desktop' };

/** Destino do navegador depois que o Astro Desktop recebe a sessão do login com Google. */
export default async function DesktopConnectedPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string }>;
}) {
    const failed = (await searchParams).status === 'error';
    return (
        <div className="auth-stage relative grid min-h-screen place-items-center overflow-hidden px-4 py-10">
            <section className="relative w-full max-w-[430px]">
                <div className="mb-6 flex justify-center">
                    <Brand href={landingPublicUrl()} tone="light" />
                </div>
                <div className="rounded-[30px] border border-border bg-surface p-7 text-center shadow-[0_24px_72px_rgb(16_18_20_/_8%)] sm:p-9">
                    <span
                        className={`mx-auto grid size-12 place-items-center rounded-2xl ${
                            failed
                                ? 'bg-[#fff1f0] text-[#c4321f]'
                                : 'bg-brand-soft text-brand-strong'
                        }`}
                    >
                        <Icon name={failed ? 'alert' : 'check'} className="size-[20px]" />
                    </span>
                    <h1 className="mt-6 text-[26px] font-semibold tracking-[-.05em]">
                        {failed ? 'Não foi possível concluir' : 'Login concluído'}
                    </h1>
                    <p className="mx-auto mt-2 max-w-[320px] text-[13px] leading-5 text-muted">
                        {failed
                            ? 'O Astro Desktop não aceitou este login. Volte ao aplicativo e clique em “Continuar com o Google” de novo.'
                            : 'Sua conta já está conectada no Astro Desktop. Volte ao aplicativo para continuar — você pode fechar esta aba.'}
                    </p>
                    <div className="mt-7">
                        <OpenDesktopApp auto={!failed} />
                    </div>
                </div>
            </section>
        </div>
    );
}
