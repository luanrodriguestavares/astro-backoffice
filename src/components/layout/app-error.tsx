'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useState } from 'react';

/**
 * Tela de falha do painel (no lugar da tela genérica em inglês do framework). Quase sempre é a
 * API fora do ar por instantes ou uma oscilação de rede: "Tentar de novo" refaz a renderização no
 * servidor sem recarregar a página inteira.
 */
export function AppError({ digest, reset }: { digest?: string; reset(): void }) {
    const router = useRouter();
    const [retrying, setRetrying] = useState(false);

    function retry() {
        setRetrying(true);
        startTransition(() => {
            router.refresh();
            reset();
        });
        window.setTimeout(() => setRetrying(false), 4000);
    }

    return (
        <main className="grid min-h-screen place-items-center bg-background px-5 text-foreground">
            <div className="w-full max-w-[420px] rounded-[24px] border border-border bg-surface p-7 shadow-[0_24px_60px_rgb(16_18_20_/_8%)] sm:p-8">
                <span className="grid size-11 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-warning">
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="size-5">
                        <path
                            d="M12 8v5m0 3.5h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </span>
                <h1 className="mt-5 text-[22px] font-semibold tracking-[-0.02em]">
                    Não conseguimos carregar esta tela
                </h1>
                <p className="mt-2 text-[14px] leading-6 text-muted">
                    Pode ser uma instabilidade passageira na conexão com o Astro. Seus dados estão
                    seguros. Tente de novo em alguns segundos.
                </p>
                <div className="mt-6 flex flex-wrap gap-2.5">
                    <button
                        type="button"
                        onClick={retry}
                        disabled={retrying}
                        className="inline-flex h-11 items-center justify-center rounded-xl bg-foreground px-5 text-[14px] font-semibold text-background transition hover:opacity-90 disabled:opacity-60"
                    >
                        {retrying ? 'Tentando…' : 'Tentar de novo'}
                    </button>
                    <a
                        href="/login"
                        className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-5 text-[14px] font-semibold text-foreground transition hover:bg-foreground/[0.04]"
                    >
                        Voltar ao login
                    </a>
                </div>
                {digest !== undefined && (
                    <p className="mt-6 font-mono text-[11px] text-muted/80">Código: {digest}</p>
                )}
            </div>
        </main>
    );
}
