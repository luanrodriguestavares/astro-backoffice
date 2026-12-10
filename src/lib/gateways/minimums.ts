import type { GatewayConnection } from '@/lib/api/types';

/**
 * Valor mínimo de cobrança (BRL, em centavos) de cada gateway. Abaixo dele o próprio gateway
 * recusa a venda: o lojista é avisado ao definir o preço, antes do primeiro cliente tentar.
 * Asaas: R$ 5,00 em Pix, boleto e cartão. Stripe: R$ 0,50.
 */
export const gatewayMinimumAmountMinor: Partial<Record<GatewayConnection['provider'], number>> = {
    asaas: 500,
    stripe: 50,
};

export const gatewayDisplayName: Record<GatewayConnection['provider'], string> = {
    asaas: 'Asaas',
    stripe: 'Stripe',
    mercado_pago: 'Mercado Pago',
    paypal: 'PayPal',
    abacate_pay: 'AbacatePay',
    mock: 'AstroTest',
};

/** Gateways conectados (ativos) que recusariam uma cobrança desse valor. */
export function gatewaysBelowMinimum(
    amountMinor: number,
    providers: readonly GatewayConnection['provider'][],
): { provider: GatewayConnection['provider']; minimumMinor: number }[] {
    if (amountMinor <= 0) return [];
    return [...new Set(providers)].flatMap((provider) => {
        const minimumMinor = gatewayMinimumAmountMinor[provider];
        return minimumMinor !== undefined && amountMinor < minimumMinor
            ? [{ provider, minimumMinor }]
            : [];
    });
}
