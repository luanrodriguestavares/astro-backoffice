import { redirect } from 'next/navigation';

import { apiFetch, AstroApiError } from '@/lib/api/server';
import type { PlatformAdminSession } from '@/lib/api/types';

/**
 * O Desktop sempre começa pela raiz. Administradores da plataforma não têm, necessariamente,
 * uma organização ativa e por isso não podem passar pelo layout de /dashboard.
 */
export default async function Home() {
    let destination = '/dashboard';
    try {
        await apiFetch<PlatformAdminSession>('/api/v1/admin/session');
        destination = '/admin';
    } catch (error) {
        if (!(error instanceof AstroApiError)) throw error;
        if (error.problem.status === 401) redirect('/api/auth/session-expired?next=/');
        if (![403, 404].includes(error.problem.status)) throw error;
    }

    // Conta sem empresa que não é admin: é do Astro Partners.
    if (destination === '/dashboard') {
        const organizations = await apiFetch<unknown[]>('/api/v1/organizations').catch(() => null);
        if (organizations !== null && organizations.length === 0) destination = '/partners';
    }
    redirect(destination);
}
