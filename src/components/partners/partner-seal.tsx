/**
 * Selo de parceiro oficial em CSS: roseta verde com o ícone do Astro. Quando houver arte oficial,
 * troque o conteúdo deste componente: todas as páginas usam o mesmo selo.
 */
export function PartnerSeal({ size = 'md' }: { size?: 'sm' | 'md' }) {
    return (
        <span
            role="img"
            aria-label="Selo Astro Partners: parceiro oficial"
            className="partner-seal"
            data-size={size}
        >
            <span className="partner-seal-edge" aria-hidden="true" />
            <span className="partner-seal-core" aria-hidden="true">
                <span>
                    {/* eslint-disable-next-line @next/next/no-img-element -- ícone estático do Astro */}
                    <img src="/astro-mark.svg" alt="" width={40} height={40} />
                    <b>ASTRO</b>
                    <strong>Partner</strong>
                    <small>OFICIAL</small>
                </span>
            </span>
        </span>
    );
}
