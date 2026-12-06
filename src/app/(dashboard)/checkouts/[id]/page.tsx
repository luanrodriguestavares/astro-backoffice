import { notFound, redirect } from 'next/navigation';
import { mediaLibraryEnabled } from '@/lib/features/release';

import { CheckoutEditor } from '@/components/checkout-builder/checkout-editor';
import { publicAssetApiUrl } from '@/lib/api/config';
import { apiFetch, AstroApiError } from '@/lib/api/server';
import { currentPermissions } from '@/lib/auth/permissions';
import type {
    Checkout,
    CheckoutDraft,
    GatewayConnection,
    GatewayInsights,
    CheckoutProductPrice,
    MediaFile,
    Price,
    Product,
    WebhookEndpointSummary,
} from '@/lib/api/types';

export const metadata = { title: 'Checkout' };

/**
 * Workspace do checkout: o funil é a tela principal; dele se abrem o pagamento (modo simples
 * no painel, nós no editor avançado) e as páginas no builder.
 */
export default async function CheckoutWorkspacePage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ tab?: string; settings?: string }>;
}) {
    const { id } = await params;
    const { tab, settings } = await searchParams;
    const permissions = await currentPermissions();
    if (!permissions.has('products.write'))
        redirect(`/checkouts/${encodeURIComponent(id)}/preview`);
    const canManageGateways = permissions.has('gateway_connections.manage');
    const data = await loadWorkspace(id, canManageGateways);
    return (
        <CheckoutEditor
            checkout={data.checkout}
            draft={data.draft}
            gatewayConnections={data.connections}
            mediaFiles={data.mediaFiles}
            mediaApiUrl={publicAssetApiUrl()}
            flowResources={data.flowResources}
            canManageGateways={canManageGateways}
            initialTab={tab}
            initialPaymentSettingsOpen={settings === 'payments'}
            catalogPrices={data.catalogPrices}
        />
    );
}

async function loadWorkspace(id: string, canManageGateways: boolean) {
    // O editor de nós do pagamento usa gateways, métricas, produtos e webhooks só para
    // enriquecer os blocos: sem acesso a eles, o workspace funciona sem essas listas.
    const optional = <T,>(path: string, fallback: T, enabled = true) =>
        enabled ? apiFetch<T>(path).catch(() => fallback) : Promise.resolve(fallback);
    try {
        const [checkout, draft, mediaFiles, connections, insights, products, webhooks, prices] =
            await Promise.all([
                apiFetch<Checkout>(`/api/v1/checkouts/${encodeURIComponent(id)}`),
                apiFetch<CheckoutDraft>(`/api/v1/checkouts/${encodeURIComponent(id)}/draft`),
                optional<MediaFile[]>('/api/v1/files', [], mediaLibraryEnabled),
                optional<GatewayConnection[]>('/api/v1/gateway-connections', [], canManageGateways),
                optional<GatewayInsights | null>('/api/v1/gateway-insights?days=30', null),
                optional<Product[]>('/api/v1/products?limit=100', []),
                optional<WebhookEndpointSummary[]>('/api/v1/developer/webhook-endpoints', []),
                optional<Price[]>('/api/v1/prices', []),
            ]);
        return {
            checkout,
            draft,
            mediaFiles,
            connections,
            flowResources: { insights, products, webhooks },
            catalogPrices: offerablePrices(products, prices, checkout.defaultCurrency),
        };
    } catch (error) {
        if (error instanceof AstroApiError && error.problem.status === 404) notFound();
        throw error;
    }
}

/** Preços ativos de produtos ativos na moeda do checkout: candidatos à oferta (order bump). */
function offerablePrices(
    products: Product[],
    prices: Price[],
    currency: string,
): CheckoutProductPrice[] {
    const active = new Map(
        products.filter((product) => product.status === 'active').map((item) => [item.id, item]),
    );
    return prices.flatMap((price) => {
        const product = price.productId === undefined ? undefined : active.get(price.productId);
        if (product === undefined || price.status !== 'active' || price.currency !== currency)
            return [];
        return [
            {
                productId: product.id,
                productName: product.name,
                priceId: price.id,
                priceName: price.name,
                pricingType: price.pricingType,
                amountMinor: price.amountMinor,
                currency: price.currency,
                recurringInterval: price.recurringInterval,
                recurringIntervalCount: price.recurringIntervalCount,
                isDefault: false,
            },
        ];
    });
}
