'use client';

import { AppError } from '@/components/layout/app-error';

export default function ErrorPage({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset(): void;
}) {
    return (
        <AppError reset={reset} {...(error.digest === undefined ? {} : { digest: error.digest })} />
    );
}
