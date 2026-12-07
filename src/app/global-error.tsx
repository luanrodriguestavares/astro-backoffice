'use client';

import { AppError } from '@/components/layout/app-error';

import './globals.css';

/** Falha no próprio layout raiz: precisa trazer o <html> e o <body>. */
export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset(): void;
}) {
    return (
        <html lang="pt-BR">
            <body>
                <AppError
                    reset={reset}
                    {...(error.digest === undefined ? {} : { digest: error.digest })}
                />
            </body>
        </html>
    );
}
