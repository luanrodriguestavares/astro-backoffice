import { CustomDomainManager } from '@/components/settings/custom-domain-manager';
import { PageHeader } from '@/components/ui/page-header';
import { apiFetch } from '@/lib/api/server';
import { currentPermissions } from '@/lib/auth/permissions';
import type { Checkout, CustomDomain } from '@/lib/api/types';

export default async function DomainsPage() {
    const [domains, checkouts, permissions] = await Promise.all([
        apiFetch<CustomDomain[]>('/api/v1/custom-domains'),
        apiFetch<Checkout[]>('/api/v1/checkouts'),
        currentPermissions(),
    ]);
    return (
        <>
            <PageHeader
                eyebrow="White-label"
                title="Domínios do checkout"
                description="Prática recomendada: publique seu checkout em um endereço como pay.suaempresa.com.br, com um registro CNAME. Mais confiança para o comprador, mais conversão e sua marca protegida."
            />
            <CustomDomainManager
                initialDomains={domains}
                checkouts={checkouts}
                canManage={permissions.has('checkouts.publish')}
            />
        </>
    );
}
