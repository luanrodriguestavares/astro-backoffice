'use client';

import { useEffect, useRef, useState } from 'react';

declare global {
    interface Window {
        google?: {
            accounts: {
                id: {
                    initialize(options: {
                        client_id: string;
                        callback?(response: { credential: string }): void;
                        auto_select?: boolean;
                        cancel_on_tap_outside?: boolean;
                        ux_mode: 'popup' | 'redirect';
                        login_uri: string;
                    }): void;
                    renderButton(
                        element: HTMLElement,
                        options: {
                            type: 'standard';
                            theme: 'outline';
                            size: 'large';
                            shape: 'pill';
                            text: 'continue_with';
                            width: number;
                            logo_alignment: 'left';
                        },
                    ): void;
                };
            };
        };
    }
}

/**
 * Usa o modo redirect do Google Identity Services: o Google faz um POST direto em
 * /api/auth/google com o credential, sem depender de popup/callback — que não funciona
 * quando a página roda em um contexto sem window.opener confiável (por exemplo, o
 * Astro Desktop), onde o popup abre no navegador externo e o retorno se perde.
 */
export function GoogleLoginButton({
    clientId,
    invitationToken,
}: {
    clientId: string;
    invitationToken?: string;
}) {
    const root = useRef<HTMLDivElement>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;

        // O modo redirect do Google só devolve credential + g_csrf_token; o convite
        // acompanha a requisição por um cookie curto definido enquanto a tela está aberta.
        if (invitationToken) {
            document.cookie = `astro_google_invite=${encodeURIComponent(invitationToken)}; path=/api/auth/google; samesite=lax; max-age=600${
                process.env.NODE_ENV === 'production' ? '; secure' : ''
            }`;
        }

        function render() {
            if (cancelled || !root.current || !window.google) return;
            window.google.accounts.id.initialize({
                client_id: clientId,
                auto_select: false,
                cancel_on_tap_outside: true,
                ux_mode: 'redirect',
                login_uri: `${window.location.origin}/api/auth/google`,
            });
            root.current.replaceChildren();
            window.google.accounts.id.renderButton(root.current, {
                type: 'standard',
                theme: 'outline',
                size: 'large',
                shape: 'pill',
                text: 'continue_with',
                width: Math.min(360, root.current.clientWidth || 360),
                logo_alignment: 'left',
            });
        }

        if (window.google) render();
        else {
            const existing = document.querySelector<HTMLScriptElement>(
                'script[data-google-identity]',
            );
            const script = existing ?? document.createElement('script');
            if (!existing) {
                script.src = 'https://accounts.google.com/gsi/client';
                script.async = true;
                script.defer = true;
                script.dataset.googleIdentity = 'true';
                document.head.append(script);
            }
            script.addEventListener('load', render, { once: true });
            script.addEventListener('error', () => setFailed(true), { once: true });
        }
        return () => {
            cancelled = true;
        };
    }, [clientId, invitationToken]);

    if (failed)
        return (
            <p className="text-center text-[12px] text-[#7a7f84]">
                O login com Google está indisponível. Use seu e-mail abaixo.
            </p>
        );

    return <div ref={root} className="flex min-h-11 w-full justify-center" />;
}
