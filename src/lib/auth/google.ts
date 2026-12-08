export const GOOGLE_OAUTH_CLIENT_ID =
    process.env.NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID ??
    '869005730351-10nkkasddsqsrsh43i8mos9o90m63c1j.apps.googleusercontent.com';

/** Mesmo caminho para o início (GET) e o retorno (POST): é a URI autorizada no cliente OAuth. */
export const GOOGLE_CALLBACK_PATH = '/api/auth/google';

/** Guarda state, nonce e convite entre a ida ao Google e o retorno (POST cross-site). */
export const GOOGLE_STATE_COOKIE = 'astro_google_oauth';

/** Aceita apenas caminhos relativos internos para evitar redirecionamento aberto. */
export function safeNextPath(value: string | null | undefined): string | undefined {
    const trimmed = value?.trim();
    if (
        !trimmed ||
        !trimmed.startsWith('/') ||
        trimmed.startsWith('//') ||
        trimmed.startsWith('/\\') ||
        trimmed.startsWith('/api/')
    )
        return undefined;
    return trimmed;
}

export function isPartnersPath(path: string | undefined): boolean {
    return path === '/partners' || (path?.startsWith('/partners/') ?? false);
}
