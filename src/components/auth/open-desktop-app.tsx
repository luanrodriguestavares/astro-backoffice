'use client';

import { useEffect } from 'react';

import { buttonClassName } from '@/components/ui/button';

/** Endereço registrado pelo Astro Desktop: o navegador pergunta se pode abrir o app. */
export const DESKTOP_APP_LINK = 'astroengine://open';

export function OpenDesktopApp({ auto }: { auto: boolean }) {
    useEffect(() => {
        if (auto) window.location.href = DESKTOP_APP_LINK;
    }, [auto]);

    return (
        <a href={DESKTOP_APP_LINK} className={buttonClassName('primary', 'w-full')}>
            Abrir o Astro
        </a>
    );
}
