/**
 * Cartões do bloco "Comparação de planos" (origem manual) na prévia do editor. Segue a mesma
 * regra do checkout publicado: plano vinculado a um preço do checkout mostra o valor que será
 * cobrado e é marcado só quando é o preço do resumo; plano sem preço é vitrine.
 */
export interface PlanCardInput {
    readonly name: string;
    readonly price: string;
    readonly priceId?: string;
    readonly period?: string;
    readonly originalPrice?: string;
    readonly description: string;
    readonly features?: string;
    readonly featured: boolean;
}

export interface PlanCardPrice {
    readonly priceId: string;
    readonly amountMinor: number;
    readonly currency: string;
}

export function previewPlanCards(
    plans: readonly PlanCardInput[],
    prices: readonly PlanCardPrice[],
    selectedPriceId: string | undefined,
) {
    const linked = plans.map((plan) =>
        plan.priceId && prices.some((price) => price.priceId === plan.priceId)
            ? plan.priceId
            : undefined,
    );
    const selectedIndex = linked.findIndex(
        (priceId) => priceId !== undefined && priceId === selectedPriceId,
    );
    return {
        linked,
        selectable: linked.some(Boolean),
        selectedIndex: selectedIndex >= 0 ? selectedIndex : undefined,
        plans: plans.map((plan, index) => {
            const price = prices.find((item) => item.priceId === linked[index]);
            return {
                name: plan.name,
                description: plan.description,
                price: price ? formatPlanMoney(price.amountMinor, price.currency) : plan.price,
                period: plan.period || undefined,
                originalPrice: plan.originalPrice || undefined,
                featured: plan.featured,
                features: (plan.features ?? '')
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean),
            };
        }),
    };
}

export function formatPlanMoney(amountMinor: number, currency: string) {
    try {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(
            amountMinor / 100,
        );
    } catch {
        return (amountMinor / 100).toFixed(2);
    }
}
