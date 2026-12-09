import { cache } from 'react';

import { apiFetch } from '@/lib/api/server';
import type { StorageUsage } from '@/lib/api/types';
import { mediaLibraryEnabled } from '@/lib/features/release';

/**
 * Upload de arquivos desta conta: a chave geral (`NEXT_PUBLIC_FILES_ENABLED`) e a cota liberada
 * pelo super admin (ou um plano com mídia). Sem liberação a API responde 403 e tudo some da tela.
 */
export const filesEnabledForOrganization = cache(async (): Promise<boolean> => {
    if (!mediaLibraryEnabled) return false;
    try {
        const storage = await apiFetch<StorageUsage>('/api/v1/files/storage');
        return storage.limitBytes > 0;
    } catch {
        return false;
    }
});
