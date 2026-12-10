import { ProductManager } from '@/components/products/product-manager';
import { PageHeader } from '@/components/ui/page-header';
import { pricesByProduct } from '@/lib/api/batched';
import { apiFetch } from '@/lib/api/server';
import { currentPermissions } from '@/lib/auth/permissions';
import type { GatewayConnection, MediaFile, Product } from '@/lib/api/types';
import { filesEnabledForOrganization } from '@/lib/features/files';

export default async function ProductsPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; focus?: string }>;
}) {
    const { q = '', focus } = await searchParams;
    // Tudo numa leva só: permissões, produtos, preços (uma chamada) e arquivos.
    const productsRequest = apiFetch<Product[]>('/api/v1/products?limit=100');
    const filesRequest = filesEnabledForOrganization();
    const [permissions, productList, prices, filesEnabled, files, connections] = await Promise.all([
        currentPermissions(),
        productsRequest,
        pricesByProduct(productsRequest),
        filesRequest,
        filesRequest.then((enabled) =>
            enabled ? apiFetch<MediaFile[]>('/api/v1/files') : ([] as MediaFile[]),
        ),
        // Só para avisar no preço o mínimo de cada gateway; sem permissão, nada a avisar.
        apiFetch<GatewayConnection[]>('/api/v1/gateway-connections').catch(
            () => [] as GatewayConnection[],
        ),
    ]);
    const gatewayProviders = connections
        .filter((connection) => connection.status !== 'disabled' && connection.provider !== 'mock')
        .map((connection) => connection.provider);
    const products = productList.toSorted(
        (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
    );
    return (
        <div className="astro-themed-page products-page" data-tour="products-page">
            <PageHeader
                eyebrow="Catálogo"
                title="Produtos"
                description="Organize seu catálogo, preços e modelos de cobrança em um só lugar."
            />
            <ProductManager
                key={`${q}:${focus ?? ''}`}
                products={products}
                prices={Object.fromEntries(prices)}
                gatewayProviders={gatewayProviders}
                files={files}
                filesEnabled={filesEnabled}
                canWrite={permissions.has('products.write')}
                initialQuery={q}
                focusId={focus}
            />
        </div>
    );
}
