/**
 * Vendas de teste (gateway em sandbox, como o AstroTest) aparecem nas listas, mas ficam fora
 * dos indicadores: receita, pedidos, conversão e afins contam só a operação real.
 */
export function isLive(item: { environment?: string }) {
    return item.environment !== 'sandbox';
}
