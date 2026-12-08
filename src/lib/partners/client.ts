'use client';

/** Chamada do navegador ao BFF do Partners. Lança com a mensagem da API quando falha. */
export async function partnerRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(path, {
        ...init,
        headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
    });
    const payload = (await response.json().catch(() => ({}))) as { data?: T; detail?: string };
    if (!response.ok)
        throw new Error(payload.detail ?? 'Não foi possível concluir. Tente de novo.');
    return payload.data as T;
}
