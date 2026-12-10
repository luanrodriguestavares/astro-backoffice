'use client';

import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { Icon } from '@/components/ui/icon';
import { MediaPicker } from '@/components/files/media-picker';

import { FieldLabel, type Config, type Data, type Slot } from '@puckeditor/core';
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { CheckoutProductPrice, MediaFile } from '@/lib/api/types';
import {
    checkoutBrandPresets,
    checkoutComponentSurfaceVariables,
    checkoutFontPresets,
    checkoutGoogleFontsUrl,
    checkoutPageAttributes,
    checkoutThemeVariables,
    fontStack as checkoutFontStack,
    type CheckoutFontPreset,
} from '@astro/checkout-renderer/theme';
import { checkoutDesignSystemStyles } from '@astro/checkout-renderer/design-system';
import {
    fillResultText,
    paymentStatusDefaults,
    readNavigation,
    type CheckoutNavigation,
    type CheckoutPageKind,
} from '@astro/checkout-renderer/funnel';
import {
    CheckoutDataTable,
    CheckoutBenefits,
    checkoutBenefitIcons,
    CheckoutCardPayment,
    CheckoutCartSummary,
    CheckoutCoupon,
    CheckoutFaq,
    CheckoutGuarantee,
    CheckoutHeadingText,
    CheckoutHero,
    CheckoutCustomerForm,
    CheckoutOrderBump,
    CheckoutOrderHeader,
    CheckoutPaymentMethodNotice,
    CheckoutPaymentResult,
    CheckoutParagraphText,
    CheckoutPaymentMethods,
    CheckoutPendingPayment,
    CheckoutTestimonials,
    CheckoutTextBlock,
    CheckoutTrustBadges,
} from '@astro/checkout-renderer/components';
import {
    CheckoutBeforeAfter,
    CheckoutClientLogos,
    CheckoutCountdown,
    CheckoutDivider,
    CheckoutFloatingCta,
    CheckoutFooter,
    CheckoutGrid,
    CheckoutImage,
    CheckoutLogo,
    CheckoutBanner,
    CheckoutCatalogPlans,
    CheckoutPlans,
    type CheckoutCatalogPrice,
    CheckoutStats,
} from '@astro/checkout-renderer/content-components';
import { CheckoutActionButton, CheckoutVideo } from '@astro/checkout-renderer/video-player';

import { CheckoutSelectField } from '@/components/checkout-builder/checkout-select-field';
import { previewPlanCards } from '@/lib/checkout/plan-cards';
import { ColorPickerField } from '@/components/checkout-builder/color-picker-field';

type BuilderMediaContextValue = {
    files: MediaFile[];
    apiUrl: string;
};

export const CheckoutBuilderMediaContext = createContext<BuilderMediaContextValue>({
    files: [],
    apiUrl: '',
});

/** Prévia estática (cards da listagem): sem animações nem timers rodando. */
export const CheckoutBuilderStaticContext = createContext(false);

/** Produtos e preços deste checkout, para vincular blocos (ex.: planos) a preços reais. */
export const CheckoutBuilderProductsContext = createContext<CheckoutProductPrice[]>([]);
/**
 * Preços ativos do catálogo na moeda do checkout, para a oferta (order bump) poder ser de outro
 * produto. O preço escolhido entra nos itens do checkout ao publicar.
 */
export const CheckoutBuilderCatalogContext = createContext<CheckoutProductPrice[]>([]);

/** Preços do checkout primeiro e, depois, os do catálogo que ainda não estão nele. */
function useOfferablePrices(): CheckoutProductPrice[] {
    const products = useContext(CheckoutBuilderProductsContext);
    const catalog = useContext(CheckoutBuilderCatalogContext);
    const known = new Set(products.map((item) => item.priceId));
    return [...products, ...catalog.filter((item) => !known.has(item.priceId))];
}

/** Id da página do funil em edição ("checkout", "pix", "success", uma página de conteúdo…). */
export type CheckoutPreviewScreen = string;

export type BuilderFunnelPage = {
    id: string;
    name: string;
    kind: CheckoutPageKind;
    next?: string | null;
    triggers?: BuilderFunnelTrigger[];
};

export type BuilderFunnelTrigger = {
    id: string;
    label: string;
    kind: 'button' | 'video-cta' | 'video-end';
    active: boolean;
    target?: string | null;
};

export type BuilderFunnelPosition = { x: number; y: number };

/**
 * Página mostrada no editor e modo da prévia. Fica fora dos dados do Puck: trocar de página
 * não é edição, então não entra no histórico nem marca alterações. No modo de teste
 * (`interactive`), botões e vídeos do comprador navegam entre as páginas.
 */
export const CheckoutBuilderPreviewContext = createContext<{
    screen: CheckoutPreviewScreen;
    pageKind: CheckoutPageKind;
    /** Páginas e gatilhos reais usados pelo editor visual do funil. */
    pages: BuilderFunnelPage[];
    interactive: boolean;
    navigate(screen: CheckoutPreviewScreen): void;
    /** Segue um destino de bloco (próxima etapa, checkout, página) a partir da página atual. */
    follow(navigation: CheckoutNavigation): void;
    addPage?(): void;
    removePage?(pageId: string): void;
    /** Compatibilidade do organizador linear anterior. */
    reorderPages?(orderedPageIds: string[]): void;
    startPageId?: string;
    updatePage?(pageId: string, changes: { name?: string; next?: string | null }): void;
    setPageTriggerTarget?(pageId: string, triggerId: string, target: string | null): void;
    positions?: Record<string, BuilderFunnelPosition>;
    updatePosition?(pageId: string, position: BuilderFunnelPosition): void;
    setStartPage?(pageId: string): void;
    flowOpen?: boolean;
    setFlowOpen?(open: boolean): void;
    /** Abre outra página do funil no construtor (seletor de tela da prévia). */
    openPage?(pageId: string): void;
} | null>(null);

/**
 * Navegação da jornada do comprador: só existe no modo de teste do editor. Na edição (e nas
 * prévias estáticas) os botões continuam parados para não atrapalhar quem está editando.
 */
function useBuilderTestNavigation() {
    const preview = useContext(CheckoutBuilderPreviewContext);
    const isStatic = useContext(CheckoutBuilderStaticContext);
    return preview?.interactive && !isStatic ? preview.navigate : undefined;
}

/** Destino de botões e vídeos no modo de teste; parado na edição. */
function useBuilderFollow() {
    const preview = useContext(CheckoutBuilderPreviewContext);
    const isStatic = useContext(CheckoutBuilderStaticContext);
    return preview?.interactive && !isStatic ? preview.follow : undefined;
}

/** Blocos que só fazem sentido na página de checkout (dados, carrinho e pagamento). */
export const checkoutOnlyComponents = new Set([
    'product_summary',
    'order_bump',
    'checkout_form',
    'coupon_field',
    'payment_methods',
]);

/**
 * Forma de pagamento escolhida na prévia. Fica na raiz para a escolha sobreviver quando o
 * bloco "Formas de pagamento" remonta durante a edição.
 */
const BuilderPaymentSelectionContext = createContext<{
    selected?: string;
    select(id: string | undefined): void;
} | null>(null);

/**
 * Preço escolhido na prévia: a única fonte de verdade para o plano marcado, o resumo, o Pix e
 * a página de sucesso, como a sessão é no checkout publicado. Sem escolha, vale o preço padrão.
 */
const BuilderPriceSelectionContext = createContext<{
    selected?: string;
    select(priceId: string): void;
} | null>(null);

function useBuilderMainPrice(products: readonly CheckoutProductPrice[]) {
    const selected = useContext(BuilderPriceSelectionContext)?.selected;
    return (
        products.find((item) => item.priceId === selected) ??
        products.find((item) => item.isDefault) ??
        products[0]
    );
}

type BuilderPropsBase = {
    hero: {
        layout: HeroLayout;
        eyebrow: string;
        title: string;
        description: string;
        buttonLabel: string;
        buttonAction: CtaAction;
        buttonUrl: string;
        buttonNewTab: boolean;
        imageUrl: string;
    };
    heading_text: { text: string; alignment: 'left' | 'center' | 'right'; size: TextSize };
    paragraph_text: { content: string; alignment: 'left' | 'center' | 'right'; size: TextSize };
    text: { title: string; content: string; alignment: 'left' | 'center' };
    image: {
        url: string;
        alt: string;
        caption: string;
        aspectRatio: ImageRatio;
        shape: ImageShape;
        size: ImageSize;
        fit: 'cover' | 'contain';
        alignment: 'left' | 'center' | 'right';
    };
    video: {
        url: string;
        title: string;
        caption: string;
        posterUrl: string;
        format: 'landscape' | 'vertical' | 'square';
        autoplay: boolean;
        controls: boolean;
        resume: boolean;
        ctaEnabled: boolean;
        ctaLabel: string;
        ctaSublabel: string;
        ctaReveal: 'start' | 'time' | 'end';
        ctaSeconds: number;
        ctaAction: 'none' | 'next' | 'checkout' | 'page';
        ctaPageId: string;
        endAction: 'none' | 'next';
        endPageId: string;
    };
    cta_button: {
        label: string;
        sublabel: string;
        alignment: 'left' | 'center' | 'stretch';
        variant: 'primary' | 'secondary';
        delaySeconds: number;
        action: 'none' | 'next' | 'checkout' | 'page';
        pageId: string;
    };
    payment_status: {
        title: string;
        message?: string;
        footnote?: string;
        buttonLabel?: string;
        buttonUrl?: string;
    };
    logo: {
        url: string;
        alt: string;
        alignment: 'left' | 'center' | 'right';
        size: SizePreset;
        radius: LogoRadius;
        overlapBanner: boolean;
    };
    banner: {
        imageUrl: string;
        mobileImageUrl: string;
        alt: string;
        aspectRatio: BannerRatio;
        mobileAspectRatio: BannerRatio | 'auto';
        fit: 'cover' | 'contain';
    };
    grid: {
        columns: '1' | '2' | '3';
        columnGap: SizePreset;
        itemGap: SizePreset;
        padding: SizePreset;
        column1: Slot;
        column2: Slot;
        column3: Slot;
    };
    benefits: {
        layout: BenefitsLayout;
        eyebrow?: string;
        title: string;
        description?: string;
        items: { title: string; description: string; icon?: string }[];
    };
    testimonials: {
        layout: TestimonialsLayout;
        eyebrow?: string;
        title: string;
        description?: string;
        averageRating: number;
        reviewCount: number;
        showRatingSummary: boolean;
        items: {
            quote: string;
            name: string;
            role: string;
            avatarUrl: string;
            rating: number;
            verified: boolean;
            date: string;
        }[];
    };
    faq: {
        layout: FaqLayout;
        eyebrow?: string;
        title: string;
        description?: string;
        items: { question: string; answer: string }[];
    };
    guarantee: { layout: GuaranteeLayout; title: string; description: string; days: number };
    countdown: { layout: CountdownLayout; title: string; deadline: string };
    plan_comparison: {
        layout: PlanComparisonLayout;
        /** 'catalog': cartões a partir dos planos dos produtos do checkout. Ausente = 'manual'. */
        source?: 'manual' | 'catalog';
        title: string;
        description?: string;
        plans: {
            name: string;
            price: string;
            priceId?: string;
            period?: string;
            originalPrice?: string;
            description: string;
            features?: string;
            featured: boolean;
        }[];
        /** Muda quando o vendedor pede para preencher com os planos do checkout. */
        syncFromCheckout?: string;
    };
    data_table: {
        layout: DataTableLayout;
        title: string;
        showLines: boolean;
        rows: { label: string; value: string; detail: string }[];
    };
    stats: {
        layout: StatsLayout;
        eyebrow?: string;
        title: string;
        description?: string;
        items: { value: string; label: string; detail: string }[];
    };
    before_after: {
        layout: BeforeAfterLayout;
        title: string;
        beforeTitle: string;
        beforeText: string;
        beforeImageUrl: string;
        afterTitle: string;
        afterText: string;
        afterImageUrl: string;
    };
    client_logos: {
        layout: ClientLogosLayout;
        title: string;
        logos: { name: string; imageUrl: string }[];
    };
    floating_cta: {
        layout: FloatingCtaLayout;
        text: string;
        buttonLabel: string;
        buttonAction: CtaAction;
        buttonUrl: string;
        buttonNewTab: boolean;
    };
    spacer_divider: {
        layout: SpacerDividerLayout;
        size: SizePreset;
        height: number;
        label: string;
    };
    order_bump: {
        layout: OrderBumpLayout;
        priceId: string;
        title: string;
        description: string;
        callToAction: string;
        badge: string;
        originalPrice: string;
        imageUrl: string;
    };
    product_summary: {
        layout: ProductLayout;
        title: string;
        description: string;
        buttonLabel: string;
        imageUrl: string;
        badge: string;
        recurringLabel: string;
        mobileOnly: boolean;
    };
    checkout_form: {
        layout: FormLayout;
        title: string;
        description: string;
        showPhone: boolean;
        showDocument: boolean;
    };
    payment_methods: {
        layout: PaymentLayout;
        title: string;
        description: string;
        showCard: boolean;
        showPix: boolean;
        showBoleto: boolean;
        showWallets: boolean;
    };
    shipping_address: { title: string; description: string };
    shipping_methods: { title: string; economyLabel: string; expressLabel: string };
    coupon_field: { layout: CouponLayout; title: string; placeholder: string; buttonLabel: string };
    security_badges: {
        layout: TrustLayout;
        title: string;
        showEncryption: boolean;
        showGuarantee: boolean;
        showPrivacy: boolean;
    };
    footer: { layout: FooterLayout; text: string; showSecurity: boolean };
};

type ComponentSurfaceStyle = 'inherit' | 'boxed' | 'plain';

type BuilderProps = {
    [Key in keyof BuilderPropsBase]: BuilderPropsBase[Key] & {
        surfaceStyle?: ComponentSurfaceStyle;
    };
};

type ThemeMode = 'light' | 'dark' | 'system';

type GrayTone = 'neutral' | 'gray' | 'zinc' | 'slate';

type FontPreset = CheckoutFontPreset;

type ButtonStylePreset = 'solid' | 'gradient' | 'glow' | 'outline';

type ButtonShapePreset = 'rounded' | 'pill' | 'square';

type FontWeightPreset = '400' | '500' | '600' | '700' | '800' | '900';

type SizePreset = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

type WidthPreset = 'sm' | 'md' | 'lg' | 'xl' | 'full';

type ShadowPreset = 'none' | 'xs' | 'sm' | 'md' | 'lg';

type LogoRadius = 'none' | 'sm' | 'md' | 'lg' | 'full';

type BannerRatio = '4/1' | '3/1' | '2/1' | '16/9' | '1/1' | '4/5';

type ImageRatio = 'auto' | '21/9' | '16/9' | '4/3' | '1/1' | '4/5' | '9/16';

type ImageShape = 'rectangle' | 'soft' | 'square' | 'circle' | 'pill';

type ImageSize = 'sm' | 'md' | 'lg' | 'full';

/** Compatibilidade da prévia visual antiga, mantida apenas como referência de migração. */
type VideoRatio = '16/9' | '4/3' | '1/1' | '9/16';

type InputGroupStyle = 'filled' | 'outlined';

type ComponentBackgroundStyle = 'filled' | 'transparent';

type ComponentBorderStyle = 'visible' | 'hidden';

type ComponentShadowMode = 'auto' | 'visible' | 'hidden';

type CtaAction =
    | 'payment'
    | 'cart'
    | 'customer'
    | 'coupon'
    | 'faq'
    | 'guarantee'
    | 'testimonials'
    | 'benefits'
    | 'before_after'
    | 'top'
    | 'url'
    | 'hidden';

type HeroLayout = 'choose' | 'centered' | 'split' | 'compact' | 'media-card' | 'editorial';

type CountdownLayout = 'cards' | 'banner' | 'minimal';

type PlanComparisonLayout = 'cards' | 'columns' | 'compact';

type DataTableLayout = 'table' | 'matrix' | 'specs';

type StatsLayout = 'cards' | 'strip' | 'editorial';

type BeforeAfterLayout = 'split' | 'cards' | 'timeline';

type ClientLogosLayout = 'grid' | 'strip' | 'cloud';

type FloatingCtaLayout = 'bar' | 'pill' | 'card';

type SpacerDividerLayout = 'space' | 'line' | 'label';

type BenefitsLayout = 'cards' | 'list' | 'steps' | 'feature-grid' | 'checklist';

type TextSize = 'sm' | 'md' | 'lg' | 'xl';

type TestimonialsLayout = 'cards' | 'featured' | 'compact' | 'wall' | 'spotlight';

type FaqLayout = 'accordion' | 'cards' | 'split';

type GuaranteeLayout = 'horizontal' | 'seal' | 'banner' | 'boxed' | 'minimal';

type ProductLayout = 'card' | 'compact' | 'detailed' | 'header';

type OrderBumpLayout = 'highlight' | 'card' | 'minimal';

type FormLayout = 'card' | 'compact' | 'plain';

type PaymentLayout = 'cards' | 'list' | 'segmented';

type CouponLayout = 'inline' | 'card' | 'minimal';

type TrustLayout = 'pills' | 'cards' | 'strip';

type FooterLayout = 'centered' | 'columns' | 'minimal';

export type BuilderRootProps = {
    brandPreset: string;
    /** Última identidade personalizada deste checkout, preservada ao experimentar presets. */
    customPreset?: Record<string, string>;
    themeMode: ThemeMode;
    grayTone: GrayTone;
    fontFamily: FontPreset;
    headingFontFamily: FontPreset | 'inherit';
    buttonStyle: ButtonStylePreset;
    buttonShape: ButtonShapePreset;
    headingFontWeight: FontWeightPreset;
    bodyFontWeight: FontWeightPreset;
    backgroundColor: string;
    surfaceColor: string;
    textColor: string;
    accentColor: string;
    radius: SizePreset;
    shadow: ShadowPreset;
    maxWidth: WidthPreset;
    componentGap: SizePreset;
    pagePadding: SizePreset;
    inputGroupStyle: InputGroupStyle;
    componentBackgroundStyle: ComponentBackgroundStyle;
    componentBorderStyle: ComponentBorderStyle;
    componentShadowMode: ComponentShadowMode;
    blockStyle: 'compact' | 'rich';
    motion: 'full' | 'subtle' | 'none';
    density: 'compact' | 'comfortable' | 'spacious';
    /** Só do editor: qual tela a prévia mostra. Não é salvo no documento. */
};

export const checkoutCustomPresetFields = [
    'themeMode',
    'grayTone',
    'fontFamily',
    'headingFontFamily',
    'buttonStyle',
    'buttonShape',
    'headingFontWeight',
    'bodyFontWeight',
    'backgroundColor',
    'surfaceColor',
    'textColor',
    'accentColor',
    'radius',
    'shadow',
    'maxWidth',
    'componentGap',
    'pagePadding',
    'inputGroupStyle',
    'componentBackgroundStyle',
    'componentBorderStyle',
    'componentShadowMode',
    'blockStyle',
    'motion',
    'density',
] as const satisfies readonly (keyof BuilderRootProps)[];

export function captureCheckoutCustomPreset(
    props: Partial<BuilderRootProps> | Record<string, unknown>,
) {
    const snapshot: Record<string, string> = {};
    const source = props as Record<string, unknown>;
    for (const field of checkoutCustomPresetFields) {
        const value = source[field];
        if (typeof value === 'string') snapshot[field] = value;
    }
    return snapshot;
}

export function checkoutBrandPresetProps(value: string): Partial<BuilderRootProps> | undefined {
    const preset = checkoutBrandPresets.find((item) => item.value === value);
    if (!preset) return undefined;
    return {
        ...(preset.theme as Partial<BuilderRootProps>),
        ...(preset.layout as Partial<BuilderRootProps>),
        inputGroupStyle:
            preset.layout.componentBackgroundStyle === 'transparent' ? 'outlined' : 'filled',
    };
}

export function checkoutMatchesBrandPreset(
    props: Partial<BuilderRootProps> | Record<string, unknown>,
    value: string,
) {
    const expected = checkoutBrandPresetProps(value);
    if (!expected) return false;
    const source = props as Record<string, unknown>;
    return Object.entries(expected).every(
        ([field, expectedValue]) => source[field] === expectedValue,
    );
}

export type BuilderData = Data<BuilderProps, BuilderRootProps>;

const alignment = [
    { label: 'Esquerda', value: 'left' },
    { label: 'Centralizado', value: 'center' },
] as const;
const booleanOptions = [
    { label: 'Exibir', value: true },
    { label: 'Ocultar', value: false },
] as const;
const sizeOptions = [
    { label: 'XS', value: 'xs' },
    { label: 'SM', value: 'sm' },
    { label: 'MD', value: 'md' },
    { label: 'LG', value: 'lg' },
    { label: 'XL', value: 'xl' },
] as const;

type SliderOption = { label: string; value: string };

function SizeSliderControl({
    label,
    value,
    onChange,
    options,
}: {
    label: string;
    value?: string;
    onChange(value: string): void;
    options: readonly SliderOption[];
}) {
    const selectedIndex = Math.max(
        0,
        options.findIndex((option) => option.value === value),
    );
    const maxIndex = Math.max(0, options.length - 1);
    const [position, setPosition] = useState(selectedIndex);
    const dragging = useRef(false);
    const nearestIndex = Math.min(maxIndex, Math.max(0, Math.round(position)));
    const progress = maxIndex > 0 ? (position / maxIndex) * 100 : 0;
    const selected = options[nearestIndex] ?? options[0];
    const legend = (option: SliderOption) =>
        option.value === 'none'
            ? '0'
            : option.value === 'full'
              ? 'MAX'
              : option.value.toUpperCase();

    useEffect(() => {
        if (!dragging.current) setPosition(selectedIndex);
    }, [selectedIndex]);

    const applyNearest = (nextPosition: number) => {
        const nextIndex = Math.min(maxIndex, Math.max(0, Math.round(nextPosition)));
        const nextValue = options[nextIndex]?.value ?? options[0]?.value ?? '';
        if (nextValue !== value) onChange(nextValue);
        return nextIndex;
    };

    const finishDrag = (nextPosition: number) => {
        dragging.current = false;
        setPosition(applyNearest(nextPosition));
    };

    const moveByKeyboard = (nextIndex: number) => {
        const bounded = Math.min(maxIndex, Math.max(0, nextIndex));
        setPosition(bounded);
        applyNearest(bounded);
    };

    return (
        <FieldLabel label={label}>
            <div
                className="checkout-size-slider"
                style={
                    {
                        '--slider-progress': `${progress}%`,
                        '--slider-steps': options.length,
                    } as CSSProperties
                }
            >
                <div className="checkout-size-slider-value">
                    <span>Tamanho</span>
                    <strong>{selected?.label}</strong>
                </div>
                <input
                    type="range"
                    min={0}
                    max={maxIndex}
                    step={0.01}
                    value={position}
                    aria-label={label}
                    aria-valuetext={selected?.label}
                    onPointerDown={() => {
                        dragging.current = true;
                    }}
                    onChange={(event) => {
                        const nextPosition = Number(event.currentTarget.value);
                        setPosition(nextPosition);
                        applyNearest(nextPosition);
                    }}
                    onPointerUp={(event) => finishDrag(Number(event.currentTarget.value))}
                    onPointerCancel={(event) => finishDrag(Number(event.currentTarget.value))}
                    onBlur={(event) => finishDrag(Number(event.currentTarget.value))}
                    onKeyDown={(event) => {
                        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
                            event.preventDefault();
                            moveByKeyboard(nearestIndex - 1);
                        } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
                            event.preventDefault();
                            moveByKeyboard(nearestIndex + 1);
                        } else if (event.key === 'Home') {
                            event.preventDefault();
                            moveByKeyboard(0);
                        } else if (event.key === 'End') {
                            event.preventDefault();
                            moveByKeyboard(maxIndex);
                        }
                    }}
                />
                <div className="checkout-size-slider-labels" aria-hidden="true">
                    {options.map((option, index) => (
                        <span key={option.value} data-active={index === nearestIndex}>
                            {legend(option)}
                        </span>
                    ))}
                </div>
            </div>
        </FieldLabel>
    );
}

function sizeSliderField(label: string, options: readonly SliderOption[] = sizeOptions) {
    return {
        type: 'custom' as const,
        label,
        render: ({ value, onChange }: { value?: string; onChange(value: string): void }) => (
            <SizeSliderControl label={label} value={value} onChange={onChange} options={options} />
        ),
    };
}

function RatingSliderControl({
    label,
    value = 5,
    onChange,
}: {
    label: string;
    value?: number;
    onChange(value: number): void;
}) {
    const normalized = Math.min(5, Math.max(1, Number(value) || 5));
    const progress = ((normalized - 1) / 4) * 100;
    return (
        <FieldLabel label={label}>
            <div
                className="checkout-size-slider"
                style={
                    {
                        '--slider-progress': `${progress}%`,
                        '--slider-steps': 5,
                    } as CSSProperties
                }
            >
                <div className="checkout-size-slider-value">
                    <span>Nota</span>
                    <strong>{normalized.toLocaleString('pt-BR')} / 5</strong>
                </div>
                <input
                    type="range"
                    min={1}
                    max={5}
                    step={0.1}
                    value={normalized}
                    aria-label={label}
                    aria-valuetext={`${normalized.toLocaleString('pt-BR')} de 5`}
                    onChange={(event) => onChange(Number(event.currentTarget.value))}
                />
                <div className="checkout-size-slider-labels" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((rating) => (
                        <span key={rating} data-active={Math.round(normalized) === rating}>
                            {rating}
                        </span>
                    ))}
                </div>
            </div>
        </FieldLabel>
    );
}

function ratingSliderField(label: string) {
    return {
        type: 'custom' as const,
        label,
        render: ({ value, onChange }: { value?: number; onChange(value: number): void }) => (
            <RatingSliderControl label={label} value={value} onChange={onChange} />
        ),
    };
}

const shadowOptions = [{ label: 'Sem sombra', value: 'none' }, ...sizeOptions.slice(0, 4)] as const;
const fontWeightOptions = [
    { label: 'Regular', value: '400' },
    { label: 'Medium', value: '500' },
    { label: 'Semibold', value: '600' },
    { label: 'Bold', value: '700' },
    { label: 'Extra bold', value: '800' },
    { label: 'Black', value: '900' },
] as const;
const ctaActionOptions = [
    { label: 'Ir para formas de pagamento', value: 'payment' },
    { label: 'Ir para carrinho e resumo', value: 'cart' },
    { label: 'Ir para dados pessoais', value: 'customer' },
    { label: 'Ir para cupom', value: 'coupon' },
    { label: 'Ir para perguntas frequentes', value: 'faq' },
    { label: 'Ir para garantia', value: 'guarantee' },
    { label: 'Ir para depoimentos', value: 'testimonials' },
    { label: 'Ir para benefícios', value: 'benefits' },
    { label: 'Ir para antes e depois', value: 'before_after' },
    { label: 'Voltar ao início do checkout', value: 'top' },
    { label: 'Abrir URL', value: 'url' },
    { label: 'Ocultar botão', value: 'hidden' },
] as const;
const hiddenFunnelActionOptions = [
    { label: 'Configurado no fluxo', value: 'next' },
    { label: 'Sem ação', value: 'none' },
] as const;

function FunnelPageField({
    name,
    id,
    value,
    onChange,
}: {
    name: string;
    id?: string;
    value?: string;
    onChange(value: string): void;
}) {
    const preview = useContext(CheckoutBuilderPreviewContext);
    const options = (preview?.pages ?? [])
        .filter((page) => page.kind === 'content' || page.kind === 'checkout')
        .map((page) => ({ label: page.name, value: page.id }));
    return (
        <CheckoutSelectField
            field={{ type: 'select', label: 'Página de destino', options }}
            name={name}
            id={id}
            value={value ?? ''}
            onChange={(next) => onChange(String(next))}
        />
    );
}

const funnelPageField = (label = 'Página de destino') => ({
    type: 'custom' as const,
    label,
    render: FunnelPageField,
});
const textSizeOptions = [
    { label: 'Pequeno', value: 'sm' },
    { label: 'Normal', value: 'md' },
    { label: 'Grande', value: 'lg' },
    { label: 'Extra grande', value: 'xl' },
] as const;
const colorField = (label: string) => ({
    type: 'custom' as const,
    label,
    render: ({
        name,
        value,
        onChange,
        field,
    }: {
        name: string;
        value: string;
        onChange: (value: string) => void;
        field: { label?: string };
    }) => <ColorPickerField name={name} label={field.label} value={value} onChange={onChange} />,
});
const benefitIconLabels: Record<string, string> = {
    zap: 'Raio (rapidez)',
    rocket: 'Foguete (crescimento)',
    award: 'Medalha (qualidade)',
    headset: 'Fone (suporte)',
    heart: 'Coração (cuidado)',
    'shield-check': 'Escudo (segurança)',
    clock: 'Relógio (tempo)',
    gift: 'Presente (bônus)',
    star: 'Estrela (destaque)',
    sparkles: 'Brilho (novidade)',
    smartphone: 'Celular (acesso)',
    download: 'Download (material)',
    check: 'Check',
};

const bannerRatioOptions = [
    { label: 'Faixa baixa · 4:1', value: '4/1' },
    { label: 'Panorâmico · 3:1', value: '3/1' },
    { label: 'Retangular alto · 2:1', value: '2/1' },
    { label: 'Paisagem · 16:9', value: '16/9' },
    { label: 'Quadrado · 1:1', value: '1/1' },
    { label: 'Vertical · 4:5', value: '4/5' },
] as const;

const priceLinkField = {
    type: 'custom' as const,
    label: 'Preço vinculado',
    render: ({ value, onChange }: { value?: string; onChange: (value: string) => void }) => (
        <PriceLinkField value={value ?? ''} onChange={onChange} />
    ),
};

const bumpPriceField = {
    type: 'custom' as const,
    label: 'Produto oferecido',
    render: ({ value, onChange }: { value?: string; onChange: (value: string) => void }) => (
        <PriceLinkField
            value={value ?? ''}
            onChange={onChange}
            label="Produto oferecido"
            emptyLabel="Escolha um produto do catálogo"
            source="catalog"
            help={{
                empty: 'Cadastre outro produto no Catálogo para oferecê-lo aqui.',
                filled: 'Ao marcar a oferta, este preço entra no carrinho junto do produto principal. Ele passa a fazer parte do checkout quando você publicar. Sem preço vinculado, o bloco não aparece para o comprador.',
            }}
        />
    ),
};

/** Ao escolher o plano, o checkout troca o item do carrinho por este preço. */
function PriceLinkField({
    value,
    onChange,
    label = 'Preço vinculado',
    emptyLabel = 'Nenhum (só exibição)',
    source = 'checkout',
    help = {
        empty: 'Adicione preços ao checkout para tornar os planos selecionáveis.',
        filled: 'Com um preço vinculado, o comprador escolhe o plano e o carrinho é atualizado.',
    },
}: {
    value: string;
    onChange(value: string): void;
    label?: string;
    emptyLabel?: string;
    /** `catalog`: também oferece preços de outros produtos (order bump). */
    source?: 'checkout' | 'catalog';
    help?: { empty: string; filled: string };
}) {
    const checkoutPrices = useContext(CheckoutBuilderProductsContext);
    const offerable = useOfferablePrices();
    const products = source === 'catalog' ? offerable : checkoutPrices;
    return (
        <FieldLabel label={label}>
            <div className="grid gap-1.5">
                <CustomSelect
                    name="planPriceId"
                    value={value}
                    placeholder={emptyLabel}
                    options={[
                        { value: '', label: emptyLabel },
                        ...products.map((item) => ({
                            value: item.priceId,
                            label: `${item.productName} — ${item.priceName}`,
                            badge: formatMinor(item.amountMinor, item.currency),
                        })),
                    ]}
                    onValueChange={onChange}
                />
                <p className="text-[11px] leading-4 text-muted">
                    {products.length === 0 ? help.empty : help.filled}
                </p>
            </div>
        </FieldLabel>
    );
}

/** Preços do checkout (metadata do Puck): os do produto principal, ou todos se ele tiver um só. */
function checkoutPlanPrices(metadata: unknown): CheckoutProductPrice[] {
    const prices =
        (metadata as { checkoutPrices?: CheckoutProductPrice[] } | undefined)?.checkoutPrices ?? [];
    const main = prices.find((price) => price.isDefault) ?? prices[0];
    const sameProduct = prices.filter((price) => price.productId === main?.productId);
    return sameProduct.length > 1 ? sameProduct : prices;
}

function plansFromPrices(prices: CheckoutProductPrice[]) {
    return prices.slice(0, 6).map((price, index) => ({
        name: price.priceName,
        priceId: price.priceId,
        price: formatMinor(price.amountMinor, price.currency),
        period:
            price.pricingType !== 'recurring'
                ? ''
                : price.recurringInterval === 'year'
                  ? '/ano'
                  : price.recurringInterval === 'week'
                    ? '/semana'
                    : price.recurringInterval === 'day'
                      ? '/dia'
                      : '/mês',
        originalPrice: '',
        description: price.productName,
        features: '',
        featured: prices.length > 1 && index === Math.min(prices.length, 6) - 1,
    }));
}

function CheckoutPlansSyncField({ onSync }: { onSync(): void }) {
    const prices = checkoutPlanPrices({
        checkoutPrices: useContext(CheckoutBuilderProductsContext),
    });
    return (
        <FieldLabel label="Planos do checkout">
            <div className="grid gap-1.5">
                <button
                    type="button"
                    disabled={prices.length === 0}
                    onClick={onSync}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border text-[12px] font-semibold transition hover:bg-surface-muted disabled:opacity-40"
                >
                    <Icon name="repeat" className="size-3.5" />
                    {prices.length > 0
                        ? `Usar os ${String(prices.length)} ${prices.length === 1 ? 'preço' : 'preços'} do checkout`
                        : 'Sem preços no checkout'}
                </button>
                <p className="text-[11px] leading-4 text-muted">
                    Substitui a lista abaixo pelos planos vinculados ao checkout, já selecionáveis.
                </p>
            </div>
        </FieldLabel>
    );
}

function formatMinor(amountMinor: number, currency: string) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(
        amountMinor / 100,
    );
}

const imageField = (label: string, placeholder = 'https://exemplo.com/imagem.jpg') => ({
    type: 'custom' as const,
    label,
    render: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
        <CheckoutImageField value={value} placeholder={placeholder} onChange={onChange} />
    ),
});

function CheckoutImageField({
    value,
    placeholder,
    onChange,
}: {
    value: string;
    placeholder: string;
    onChange(value: string): void;
}) {
    const media = useContext(CheckoutBuilderMediaContext);
    const [open, setOpen] = useState(false);
    const selected = media.files.find((file) => publicMediaUrl(file, media) === value);
    return (
        <div className="grid gap-2">
            <input
                type="url"
                value={value ?? ''}
                placeholder={placeholder}
                onChange={(event) => onChange(event.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-[var(--control-bg)] px-3 text-xs outline-none focus:border-brand/60"
            />
            <div className="flex gap-2">
                {media.files.length > 0 && (
                    <Button
                        type="button"
                        variant="secondary"
                        className="h-9 flex-1 px-3 text-xs"
                        disabled={media.files.length === 0}
                        onClick={() => setOpen(true)}
                    >
                        Escolher da biblioteca
                    </Button>
                )}
                {value && (
                    <Button
                        type="button"
                        variant="secondary"
                        className="h-9 px-3 text-xs"
                        onClick={() => onChange('')}
                    >
                        Limpar
                    </Button>
                )}
            </div>
            <MediaPicker
                open={open}
                files={media.files}
                value={selected?.id}
                onSelect={(id) => {
                    const file = media.files.find((item) => item.id === id);
                    if (file) onChange(publicMediaUrl(file, media));
                }}
                onClose={() => setOpen(false)}
            />
        </div>
    );
}

function publicMediaUrl(file: MediaFile, media: BuilderMediaContextValue) {
    if (!media.apiUrl) return '';
    return `${media.apiUrl.replace(/\/$/, '')}/public/v1/files/${encodeURIComponent(file.id)}/content?checksum=${encodeURIComponent(file.checksum)}`;
}

const heroLayoutField = {
    type: 'custom' as const,
    label: 'Template da apresentação',
    render: ({ value, onChange }: { value: HeroLayout; onChange: (value: HeroLayout) => void }) => (
        <HeroLayoutPicker value={value} onChange={onChange} />
    ),
};
const countdownLayoutField = {
    type: 'custom' as const,
    label: 'Template do cronômetro',
    render: ({
        value,
        onChange,
    }: {
        value: CountdownLayout;
        onChange: (value: CountdownLayout) => void;
    }) => <CountdownLayoutPicker value={value} onChange={onChange} />,
};
const benefitsLayoutField = templateField<BenefitsLayout>('Template dos benefícios', [
    { value: 'cards', label: 'Cartões', description: 'Benefícios em grade.' },
    { value: 'list', label: 'Lista', description: 'Leitura vertical objetiva.' },
    { value: 'steps', label: 'Etapas', description: 'Fluxo numerado.' },
    { value: 'feature-grid', label: 'Grade premium', description: 'Cartões visuais com ícones.' },
    { value: 'checklist', label: 'Checklist', description: 'Lista compacta com checks.' },
]);
const testimonialsLayoutField = templateField<TestimonialsLayout>('Template dos depoimentos', [
    { value: 'cards', label: 'Cartões', description: 'Depoimentos com o mesmo peso.' },
    { value: 'featured', label: 'Destaque', description: 'Um relato principal em evidência.' },
    { value: 'compact', label: 'Compacto', description: 'Prova social mais discreta.' },
    { value: 'wall', label: 'Mural', description: 'Varios relatos em bloco editorial.' },
    {
        value: 'spotlight',
        label: 'Spotlight',
        description: 'Relato principal com assinatura forte.',
    },
]);
const faqLayoutField = templateField<FaqLayout>('Template das perguntas', [
    { value: 'accordion', label: 'Acordeão', description: 'Respostas abertas sob demanda.' },
    { value: 'cards', label: 'Cartões', description: 'Perguntas e respostas sempre visíveis.' },
    { value: 'split', label: 'Dividido', description: 'Título lateral e perguntas à direita.' },
]);
const guaranteeLayoutField = templateField<GuaranteeLayout>('Template da garantia', [
    { value: 'horizontal', label: 'Horizontal', description: 'Selo e texto lado a lado.' },
    { value: 'seal', label: 'Selo central', description: 'Garantia como destaque principal.' },
    { value: 'banner', label: 'Faixa', description: 'Bloco forte usando a cor do tema.' },
    { value: 'boxed', label: 'Caixa segura', description: 'Bloco sobrio com resumo de risco.' },
    { value: 'minimal', label: 'Minimalista', description: 'Garantia discreta e elegante.' },
]);
const planComparisonLayoutField = templateField<PlanComparisonLayout>('Template da comparação', [
    { value: 'cards', label: 'Cards', description: 'Planos em cartões comparáveis.' },
    { value: 'columns', label: 'Colunas', description: 'Tabela visual por plano.' },
    { value: 'compact', label: 'Compacto', description: 'Lista curta para checkout estreito.' },
]);
const dataTableLayoutField = templateField<DataTableLayout>('Template da tabela', [
    { value: 'table', label: 'Tabela clássica', description: 'Cabeçalho e linhas tradicionais.' },
    { value: 'matrix', label: 'Matriz', description: 'Tabela comparativa em colunas.' },
    { value: 'specs', label: 'Ficha técnica', description: 'Tabela de especificações.' },
]);
const statsLayoutField = templateField<StatsLayout>('Template das estatísticas', [
    { value: 'cards', label: 'Cards', description: 'Métricas em grade.' },
    { value: 'strip', label: 'Faixa', description: 'Números em linha compacta.' },
    { value: 'editorial', label: 'Editorial', description: 'Uma métrica principal e detalhes.' },
]);
const beforeAfterLayoutField = templateField<BeforeAfterLayout>('Template antes/depois', [
    { value: 'split', label: 'Dividido', description: 'Antes e depois lado a lado.' },
    { value: 'cards', label: 'Cards', description: 'Comparação em cartões.' },
    { value: 'timeline', label: 'Linha do tempo', description: 'Mudança em sequência.' },
]);
const clientLogosLayoutField = templateField<ClientLogosLayout>('Template dos logos', [
    { value: 'grid', label: 'Grade', description: 'Logos organizados em grade.' },
    { value: 'strip', label: 'Faixa', description: 'Linha compacta de clientes.' },
    { value: 'cloud', label: 'Nuvem', description: 'Logos com pesos visuais diferentes.' },
]);
const floatingCtaLayoutField = templateField<FloatingCtaLayout>('Template do CTA', [
    { value: 'bar', label: 'Barra', description: 'CTA fixo na base.' },
    { value: 'pill', label: 'Pill', description: 'CTA flutuante compacto.' },
    { value: 'card', label: 'Card', description: 'CTA flutuante com mais presença.' },
]);
const spacerDividerLayoutField = templateField<SpacerDividerLayout>('Template do espaçador', [
    { value: 'space', label: 'Espaço', description: 'Respiro vertical invisível.' },
    { value: 'line', label: 'Linha', description: 'Divisor simples.' },
    { value: 'label', label: 'Com texto', description: 'Divisor com rótulo central.' },
]);
const productLayoutField = templateField<ProductLayout>('Organização interna do carrinho', [
    { value: 'card', label: 'Completa', description: 'Produto, detalhes e valores completos.' },
    { value: 'compact', label: 'Compacto', description: 'Produto e preço em uma linha.' },
    { value: 'detailed', label: 'Detalhado', description: 'Visual de recibo com quantidade.' },
    {
        value: 'header',
        label: 'Faixa do produto',
        description: 'Só o produto e o preço, sem botão. Para o topo da página.',
    },
]);
const orderBumpLayoutField = templateField<OrderBumpLayout>('Template da oferta', [
    {
        value: 'highlight',
        label: 'Destaque',
        description: 'Faixa na cor do tema com seta e caixa de seleção.',
    },
    { value: 'card', label: 'Cartão', description: 'Faixa suave e conteúdo em cartão.' },
    { value: 'minimal', label: 'Discreto', description: 'Uma linha com caixa de seleção.' },
]);
const formLayoutField = templateField<FormLayout>('Organização interna dos campos', [
    { value: 'card', label: 'Vertical', description: 'Campos em uma coluna confortável.' },
    {
        value: 'compact',
        label: 'Duas colunas',
        description: 'Campos lado a lado quando houver espaço.',
    },
    {
        value: 'plain',
        label: 'Vertical compacto',
        description: 'Uma coluna com menos espaços internos.',
    },
]);
const paymentLayoutField = templateField<PaymentLayout>('Organização dos métodos de pagamento', [
    { value: 'cards', label: 'Cartões', description: 'Métodos visuais em grade.' },
    { value: 'list', label: 'Lista', description: 'Opções amplas e descritivas.' },
    { value: 'segmented', label: 'Segmentado', description: 'Seletor compacto em uma faixa.' },
]);
const couponLayoutField = templateField<CouponLayout>('Organização interna do cupom', [
    {
        value: 'inline',
        label: 'Em linha',
        description: 'Campo e botão lado a lado dentro da mesma caixa.',
    },
    {
        value: 'card',
        label: 'Em coluna',
        description: 'Campo e botão empilhados dentro da mesma caixa.',
    },
    {
        value: 'minimal',
        label: 'Recolhível',
        description: 'Mostra os controles depois de abrir a caixa.',
    },
]);
const trustLayoutField = templateField<TrustLayout>('Template dos selos', [
    { value: 'pills', label: 'Pills', description: 'Selos pequenos em linha.' },
    { value: 'cards', label: 'Cartões', description: 'Selos com mais presença.' },
    { value: 'strip', label: 'Faixa', description: 'Barra de segurança.' },
]);
const footerLayoutField = templateField<FooterLayout>('Template do rodapé', [
    { value: 'centered', label: 'Centralizado', description: 'Texto simples central.' },
    { value: 'columns', label: 'Colunas', description: 'Marca, suporte e segurança.' },
    { value: 'minimal', label: 'Minimal', description: 'Linha fina e discreta.' },
]);
const checkoutPageStyles = `
  @import url("${checkoutGoogleFontsUrl}");
  [data-checkout-page] input,
  [data-checkout-page] select,
  [data-checkout-page] textarea {
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
    transition: border-color 150ms ease, box-shadow 150ms ease, background-color 150ms ease;
  }
  [data-checkout-page] *,
  [data-checkout-page] *::before,
  [data-checkout-page] *::after {
    box-sizing: border-box;
  }
  [data-checkout-page] section,
  [data-checkout-page] article,
  [data-checkout-page] aside,
  [data-checkout-page] figure,
  [data-checkout-page] footer,
  [data-checkout-page] div {
    min-width: 0;
  }
  [data-checkout-page] img,
  [data-checkout-page] video,
  [data-checkout-page] iframe {
    max-width: 100%;
  }
  [data-checkout-page] input:focus,
  [data-checkout-page] input:focus-visible,
  [data-checkout-page] select:focus,
  [data-checkout-page] select:focus-visible,
  [data-checkout-page] textarea:focus,
  [data-checkout-page] textarea:focus-visible {
    border-color: var(--checkout-accent) !important;
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--checkout-accent) 18%, transparent) !important;
    outline: none !important;
  }
  [data-checkout-page] button {
    transition: filter 150ms ease, transform 150ms ease, box-shadow 150ms ease;
  }
  [data-checkout-page] button:hover {
    filter: brightness(.88);
    transform: translateY(-1px);
  }
  [data-checkout-page] button:active {
    filter: brightness(.8);
    transform: translateY(0);
  }
  [data-checkout-page] .checkout-primary-button:hover {
    background: color-mix(in srgb, var(--checkout-accent) 82%, black) !important;
    filter: none;
    box-shadow: 0 13px 28px color-mix(in srgb, var(--checkout-accent) 30%, transparent) !important;
  }
  [data-checkout-page] .checkout-payment-option {
    transition: border-color 150ms ease, background-color 150ms ease, box-shadow 150ms ease, transform 150ms ease;
  }
  [data-checkout-page] .checkout-payment-option:hover {
    border-color: color-mix(in srgb, var(--checkout-accent) 48%, var(--checkout-border)) !important;
    transform: translateY(-1px);
  }
  [data-checkout-page] .checkout-payment-option:has(input:checked) {
    border-color: var(--checkout-accent) !important;
    background: color-mix(in srgb, var(--checkout-accent) 8%, var(--checkout-surface)) !important;
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--checkout-accent) 13%, transparent);
  }
  [data-checkout-page] [data-puck-overlay] {
    --puck-color-selection-border: var(--checkout-accent);
  }
  .checkout-page-content {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    display: grid;
    align-items: stretch;
    column-gap: var(--checkout-component-gap);
    row-gap: var(--checkout-component-gap);
  }
  /*
   * O Puck envolve os componentes da raiz em uma dropzone no modo de edição e em
   * um contêiner simples no preview. O espaçamento precisa viver nesse contêiner;
   * aplicá-lo apenas no <main> deixa todos os componentes dentro de um único item do grid.
   */
  [data-checkout-sections] > [data-puck-dropzone],
  [data-checkout-sections] > :not([data-puck-dropzone]),
  [data-checkout-grid-column] > * {
    width: 100%;
    min-width: 0;
    display: grid;
    align-content: start;
    align-items: stretch;
    column-gap: var(--checkout-component-gap);
    row-gap: var(--checkout-component-gap);
  }
  [data-checkout-grid-column] > * {
    row-gap: var(--checkout-grid-item-gap, var(--checkout-component-gap));
  }
  @media (max-width: 720px) {
    [data-checkout-page] {
      padding: clamp(8px, 2.8vw, 14px) !important;
    }
    [data-checkout-page] .checkout-page-content {
      gap: clamp(14px, 4vw, 22px) !important;
    }
    [data-checkout-page] [data-checkout-sections] > [data-puck-dropzone],
    [data-checkout-page] [data-checkout-sections] > :not([data-puck-dropzone]) {
      gap: clamp(14px, 4vw, 22px) !important;
    }
    [data-checkout-page] [data-checkout-grid] {
      row-gap: min(var(--checkout-grid-column-gap), 16px) !important;
    }
    [data-checkout-page] [data-checkout-grid-column],
    [data-checkout-page] [data-checkout-grid-column] > * {
      row-gap: min(var(--checkout-grid-item-gap, var(--checkout-component-gap)), 16px) !important;
    }
    [data-checkout-page] section,
    [data-checkout-page] article,
    [data-checkout-page] aside,
    [data-checkout-page] figure,
    [data-checkout-page] footer {
      max-width: 100% !important;
      min-width: 0 !important;
    }
    [data-checkout-page] section[style*="padding: 28px"],
    [data-checkout-page] aside[style*="padding: 28px"],
    [data-checkout-page] article[style*="padding: 24px"],
    [data-checkout-page] footer[style*="padding: 24px"] {
      padding: clamp(14px, 4vw, 18px) !important;
    }
    [data-checkout-page] section[style*="padding: clamp"],
    [data-checkout-page] aside[style*="padding: clamp"],
    [data-checkout-page] article[style*="padding: clamp"],
    [data-checkout-page] figure[style*="padding: clamp"] {
      padding-left: clamp(14px, 4vw, 18px) !important;
      padding-right: clamp(14px, 4vw, 18px) !important;
    }
    [data-checkout-page] [style*="grid-template-columns"]:not([data-checkout-keep-columns]):not([data-checkout-mobile-product]) {
      grid-template-columns: minmax(0, 1fr) !important;
    }
    [data-checkout-page] [style*="min-width: 220px"],
    [data-checkout-page] [style*="min-width: 240px"],
    [data-checkout-page] [style*="min-width: 280px"] {
      min-width: 0 !important;
    }
    [data-checkout-page] [style*="min-height: 520px"] {
      min-height: 360px !important;
    }
    [data-checkout-page] [style*="min-height: 360px"] {
      min-height: 220px !important;
    }
    [data-checkout-page] [style*="min-height: 260px"] {
      min-height: 180px !important;
    }
    [data-checkout-page] [style*="max-width: 760px"],
    [data-checkout-page] [style*="max-width: 780px"],
    [data-checkout-page] [style*="max-width: 800px"],
    [data-checkout-page] [style*="max-width: 820px"] {
      max-width: 100% !important;
    }
    [data-checkout-page] input,
    [data-checkout-page] select,
    [data-checkout-page] textarea,
    [data-checkout-page] button {
      width: 100%;
      max-width: 100%;
    }
    [data-checkout-page] input[type="radio"],
    [data-checkout-page] input[type="checkbox"] {
      width: auto;
      max-width: none;
      flex: 0 0 auto;
    }
    [data-checkout-page] .checkout-payment-option,
    [data-checkout-page] label[style*="display: flex"] {
      align-items: flex-start !important;
    }
  }
  [data-checkout-page][data-checkout-width="sm"] {
    padding-inline: clamp(8px, 2.8vw, 14px) !important;
  }
  [data-checkout-page][data-checkout-width="sm"] .checkout-page-content {
    gap: clamp(14px, 4vw, 22px) !important;
  }
  [data-checkout-page][data-checkout-width="sm"] [data-checkout-sections] > [data-puck-dropzone],
  [data-checkout-page][data-checkout-width="sm"] [data-checkout-sections] > :not([data-puck-dropzone]) {
    gap: clamp(14px, 4vw, 22px) !important;
  }
  [data-checkout-page][data-checkout-width="sm"] section,
  [data-checkout-page][data-checkout-width="sm"] article,
  [data-checkout-page][data-checkout-width="sm"] aside,
  [data-checkout-page][data-checkout-width="sm"] figure,
  [data-checkout-page][data-checkout-width="sm"] footer {
    max-width: 100% !important;
    min-width: 0 !important;
  }
  [data-checkout-page][data-checkout-width="sm"] section[style*="padding: 28px"],
  [data-checkout-page][data-checkout-width="sm"] aside[style*="padding: 28px"],
  [data-checkout-page][data-checkout-width="sm"] article[style*="padding: 24px"],
  [data-checkout-page][data-checkout-width="sm"] footer[style*="padding: 24px"] {
    padding: clamp(14px, 4vw, 18px) !important;
  }
  [data-checkout-page][data-checkout-width="sm"] section[style*="padding: clamp"],
  [data-checkout-page][data-checkout-width="sm"] aside[style*="padding: clamp"],
  [data-checkout-page][data-checkout-width="sm"] article[style*="padding: clamp"],
  [data-checkout-page][data-checkout-width="sm"] figure[style*="padding: clamp"] {
    padding-left: clamp(14px, 4vw, 18px) !important;
    padding-right: clamp(14px, 4vw, 18px) !important;
  }
  [data-checkout-page][data-checkout-width="sm"] [style*="grid-template-columns"]:not([data-checkout-keep-columns]):not([data-checkout-mobile-product]) {
    grid-template-columns: minmax(0, 1fr) !important;
  }
  [data-checkout-page][data-checkout-width="sm"] [style*="min-width: 220px"],
  [data-checkout-page][data-checkout-width="sm"] [style*="min-width: 240px"],
  [data-checkout-page][data-checkout-width="sm"] [style*="min-width: 280px"],
  [data-checkout-page][data-checkout-width="sm"] [style*="min-width: 320px"] {
    min-width: 0 !important;
  }
  [data-checkout-page][data-checkout-width="sm"] input,
  [data-checkout-page][data-checkout-width="sm"] select,
  [data-checkout-page][data-checkout-width="sm"] textarea,
  [data-checkout-page][data-checkout-width="sm"] button {
    width: 100%;
    max-width: 100%;
  }
  [data-checkout-page][data-checkout-width="sm"] input[type="radio"],
  [data-checkout-page][data-checkout-width="sm"] input[type="checkbox"] {
    width: auto;
    max-width: none;
    flex: 0 0 auto;
  }
`;

const checkoutBuilderBaseConfig: Config<BuilderProps, BuilderRootProps> = {
    categories: {
        content: {
            title: 'Conteúdo',
            components: [
                'hero',
                'logo',
                'banner',
                'video',
                'heading_text',
                'paragraph_text',
                'text',
                'image',
                'benefits',
                'testimonials',
                'faq',
                'guarantee',
                'countdown',
            ],
            defaultExpanded: true,
        },
        conversion: {
            title: 'Conversão',
            components: [
                'plan_comparison',
                'data_table',
                'stats',
                'before_after',
                'client_logos',
                'floating_cta',
                'cta_button',
            ],
            defaultExpanded: false,
        },
        checkout: {
            title: 'Checkout',
            components: ['product_summary', 'order_bump', 'checkout_form', 'coupon_field'],
            defaultExpanded: false,
        },
        payment: {
            title: 'Pagamento',
            components: ['payment_methods', 'payment_status'],
            defaultExpanded: false,
        },
        // Frete fica fora do editor enquanto só há produtos digitais; documentos antigos
        // com esses blocos continuam abrindo normalmente.
        shipping: {
            title: 'Frete',
            components: ['shipping_address', 'shipping_methods'],
            visible: false,
        },
        trust: { title: 'Confiança', components: ['security_badges'], defaultExpanded: false },
        structure: {
            title: 'Estrutura',
            components: ['grid', 'spacer_divider', 'footer'],
            defaultExpanded: false,
        },
    },
    root: {
        label: 'Página',
        fields: {
            brandPreset: {
                type: 'custom',
                label: 'Identidade visual',
                render: ({ value, onChange }) => (
                    <BrandPresetPicker value={value ?? ''} onChange={onChange} />
                ),
            },
            blockStyle: {
                type: 'select',
                label: 'Estilo dos blocos',
                options: [
                    { label: 'Compacto', value: 'compact' },
                    { label: 'Completo', value: 'rich' },
                ],
            },
            density: {
                type: 'select',
                label: 'Altura dos campos',
                options: [
                    { label: 'Compacta (42 px)', value: 'compact' },
                    { label: 'Confortável (48 px)', value: 'comfortable' },
                    { label: 'Espaçosa (54 px)', value: 'spacious' },
                ],
            },
            motion: {
                type: 'select',
                label: 'Animações',
                options: [
                    { label: 'Completas', value: 'full' },
                    { label: 'Sutis', value: 'subtle' },
                    { label: 'Nenhuma', value: 'none' },
                ],
            },
            themeMode: {
                type: 'select',
                label: 'Tema',
                options: [
                    { label: 'Claro', value: 'light' },
                    { label: 'Escuro', value: 'dark' },
                    { label: 'Sistema', value: 'system' },
                ],
            },
            grayTone: {
                type: 'select',
                label: 'Tom de cinza',
                options: [
                    { label: 'Neutro', value: 'neutral' },
                    { label: 'Gray', value: 'gray' },
                    { label: 'Zinc', value: 'zinc' },
                    { label: 'Slate', value: 'slate' },
                ],
            },
            fontFamily: {
                type: 'select',
                label: 'Fonte do texto',
                options: checkoutFontPresets.map((font) => ({
                    label: font.label,
                    value: font.value,
                })),
            },
            headingFontFamily: {
                type: 'select',
                label: 'Fonte dos títulos',
                options: [
                    { label: 'Mesma do texto', value: 'inherit' },
                    ...checkoutFontPresets.map((font) => ({
                        label: font.label,
                        value: font.value,
                    })),
                ],
            },
            buttonStyle: {
                type: 'select',
                label: 'Estilo do botão principal',
                options: [
                    { label: 'Sólido', value: 'solid' },
                    { label: 'Degradê', value: 'gradient' },
                    { label: 'Brilho', value: 'glow' },
                    { label: 'Contorno', value: 'outline' },
                ],
            },
            buttonShape: {
                type: 'select',
                label: 'Formato do botão principal',
                options: [
                    { label: 'Acompanha o arredondamento', value: 'rounded' },
                    { label: 'Pílula', value: 'pill' },
                    { label: 'Reto', value: 'square' },
                ],
            },
            headingFontWeight: {
                type: 'select',
                label: 'Peso dos títulos',
                options: fontWeightOptions,
            },
            bodyFontWeight: {
                type: 'select',
                label: 'Peso do texto padrão',
                options: fontWeightOptions,
            },
            backgroundColor: colorField('Cor do fundo'),
            surfaceColor: colorField('Cor de fundo dos cartões, blocos e campos'),
            textColor: colorField('Cor do texto'),
            accentColor: colorField('Cor principal'),
            radius: sizeSliderField('Arredondamento de cartões, botões e campos', [
                { label: 'Quase reto', value: 'xs' },
                { label: 'Pequeno', value: 'sm' },
                { label: 'Médio', value: 'md' },
                { label: 'Grande', value: 'lg' },
                { label: 'Muito arredondado', value: 'xl' },
            ]),
            shadow: sizeSliderField('Intensidade padrão da sombra', shadowOptions),
            maxWidth: sizeSliderField('Largura', [
                { label: 'SM', value: 'sm' },
                { label: 'MD', value: 'md' },
                { label: 'LG', value: 'lg' },
                { label: 'XL', value: 'xl' },
                { label: 'Total', value: 'full' },
            ]),
            componentGap: sizeSliderField('Espaçamento entre componentes'),
            pagePadding: sizeSliderField('Margem interna da página'),
            inputGroupStyle: {
                type: 'select',
                label: 'Estilo interno dos blocos de checkout',
                visible: false,
                options: [
                    { label: 'Fundo preenchido', value: 'filled' },
                    { label: 'Fundo vazado com borda', value: 'outlined' },
                ],
            },
            componentBackgroundStyle: {
                type: 'select',
                label: 'Fundo externo dos componentes',
                options: [
                    { label: 'Exibir fundo', value: 'filled' },
                    { label: 'Remover fundo', value: 'transparent' },
                ],
            },
            componentBorderStyle: {
                type: 'select',
                label: 'Moldura externa dos componentes',
                options: [
                    { label: 'Exibir bordas', value: 'visible' },
                    { label: 'Remover bordas', value: 'hidden' },
                ],
            },
            componentShadowMode: {
                type: 'select',
                label: 'Sombras de cartões e blocos',
                options: [
                    { label: 'Automática', value: 'auto' },
                    { label: 'Sempre exibir', value: 'visible' },
                    { label: 'Ocultar', value: 'hidden' },
                ],
            },
        },
        defaultProps: {
            brandPreset: '',
            customPreset: {},
            themeMode: 'light',
            grayTone: 'neutral',
            fontFamily: 'system',
            headingFontFamily: 'inherit',
            buttonStyle: 'solid',
            buttonShape: 'rounded',
            headingFontWeight: '700',
            bodyFontWeight: '400',
            backgroundColor: '#f5f6f7',
            surfaceColor: '#ffffff',
            textColor: '#101214',
            accentColor: '#101214',
            radius: 'md',
            shadow: 'sm',
            maxWidth: 'lg',
            componentGap: 'md',
            pagePadding: 'lg',
            inputGroupStyle: 'filled',
            componentBackgroundStyle: 'filled',
            componentBorderStyle: 'visible',
            componentShadowMode: 'auto',
            blockStyle: 'rich',
            motion: 'full',
            density: 'comfortable',
        },
        // Escolher um preset preenche tipografia, cores, formas e botão de uma vez.
        resolveData: (data, { changed, lastData, trigger }) => {
            // Só aplica quando o vendedor troca o preset; ao abrir o editor, preserva os
            // ajustes já salvos por cima do preset.
            if (trigger === 'load' || !lastData) return data;

            const presetChanged =
                Boolean(changed.brandPreset) &&
                lastData.props?.brandPreset !== data.props?.brandPreset;
            if (presetChanged) {
                if (data.props?.brandPreset === 'custom') {
                    const saved = captureCheckoutCustomPreset(
                        data.props.customPreset ?? lastData.props?.customPreset ?? {},
                    );
                    const restored = Object.keys(saved).length
                        ? saved
                        : captureCheckoutCustomPreset(lastData.props ?? {});
                    return {
                        ...data,
                        props: {
                            ...data.props,
                            ...(restored as Partial<BuilderRootProps>),
                            brandPreset: 'custom',
                            customPreset: restored,
                        },
                    };
                }

                const preset = checkoutBrandPresetProps(data.props?.brandPreset ?? '');
                if (!preset) return data;
                return {
                    ...data,
                    props: {
                        ...data.props,
                        ...preset,
                        customPreset: captureCheckoutCustomPreset(
                            data.props?.customPreset ?? lastData.props?.customPreset ?? {},
                        ),
                    },
                };
            }

            const appearanceChanged = checkoutCustomPresetFields.some(
                (field) => changed[field as keyof typeof changed],
            );
            if (!appearanceChanged) return data;

            const customPreset = captureCheckoutCustomPreset(data.props ?? {});
            return {
                ...data,
                props: { ...data.props, brandPreset: 'custom', customPreset },
            };
        },
        render: function CheckoutRootRender({ children, ...theme }) {
            const isStaticPreview = useContext(CheckoutBuilderStaticContext);
            const [selectedPayment, setSelectedPayment] = useState<string>();
            const [selectedPrice, setSelectedPrice] = useState<string>();
            const palette = resolvePalette(theme);
            const colorScheme = theme.themeMode === 'system' ? 'light dark' : theme.themeMode;
            return (
                <div
                    data-checkout-page
                    {...checkoutPageAttributes(theme)}
                    data-checkout-static={isStaticPreview || undefined}
                    data-checkout-width={theme.maxWidth ?? 'lg'}
                    style={{
                        ...variables(theme as BuilderRootProps),
                        colorScheme,
                        boxSizing: 'border-box',
                        minHeight: '100vh',
                        background: palette.background,
                        color: palette.text,
                        fontFamily: fontStack(theme.fontFamily),
                        fontWeight: Number(theme.bodyFontWeight ?? '400'),
                        padding: spacingValue(theme.pagePadding),
                    }}
                >
                    <style>{`
                        :host {
                            display: block;
                            min-height: 100vh;
                            background: ${palette.background};
                            color-scheme: ${colorScheme};
                        }
                        html, body {
                            margin: 0;
                            background: ${palette.background};
                            color-scheme: ${colorScheme};
                        }
                        #frame-root {
                            background: ${palette.background};
                        }
                    `}</style>
                    <style>{checkoutDesignSystemStyles}</style>
                    <style>{checkoutPageStyles}</style>
                    <main
                        className="checkout-page-content"
                        style={{
                            width: '100%',
                            maxWidth: widthValue(theme.maxWidth),
                            margin: '0 auto',
                            display: 'grid',
                            alignItems: 'stretch',
                            columnGap: spacingValue(theme.componentGap),
                            rowGap: spacingValue(theme.componentGap),
                        }}
                    >
                        {/* A escolha também alcança as páginas seguintes (ex.: método no resultado). */}
                        <BuilderPaymentSelectionContext.Provider
                            value={{ selected: selectedPayment, select: setSelectedPayment }}
                        >
                            <BuilderPriceSelectionContext.Provider
                                value={{ selected: selectedPrice, select: setSelectedPrice }}
                            >
                                <div data-checkout-sections style={{ display: 'contents' }}>
                                    {children}
                                </div>
                            </BuilderPriceSelectionContext.Provider>
                        </BuilderPaymentSelectionContext.Provider>
                    </main>
                </div>
            );
        },
    },
    components: {
        hero: {
            label: 'Apresentação',
            fields: {
                layout: heroLayoutField,
                eyebrow: {
                    type: 'text',
                    label: 'Chamada acima do título',
                    placeholder: 'Ex.: Oferta especial',
                    contentEditable: true,
                },
                title: {
                    type: 'textarea',
                    label: 'Título principal',
                    placeholder: 'Explique o principal resultado da oferta',
                    contentEditable: true,
                },
                description: {
                    type: 'textarea',
                    label: 'Descrição da apresentação',
                    placeholder: 'Mostre para quem é a oferta e qual transformação ela entrega',
                    contentEditable: true,
                },
                buttonLabel: {
                    type: 'text',
                    label: 'Texto do botão',
                    placeholder: 'Ex.: Quero começar',
                },
                buttonAction: {
                    type: 'select',
                    label: 'Destino do botão',
                    options: ctaActionOptions,
                },
                buttonUrl: {
                    type: 'text',
                    label: 'URL de destino',
                    placeholder: 'https://exemplo.com/pagina',
                },
                buttonNewTab: {
                    type: 'radio',
                    label: 'Abrir em nova aba',
                    options: booleanOptions,
                },
                imageUrl: imageField('Imagem da apresentação'),
            },
            defaultProps: {
                layout: 'choose',
                eyebrow: 'Oferta especial',
                title: 'Uma transformação começa aqui',
                description:
                    'Apresente de forma clara o principal resultado que seu produto entrega.',
                buttonLabel: 'Quero começar',
                buttonAction: 'payment',
                buttonUrl: '',
                buttonNewTab: false,
                imageUrl: '',
            },
            resolveFields: (data, { fields }) => ({
                ...fields,
                buttonUrl: { ...fields.buttonUrl, visible: data.props.buttonAction === 'url' },
                buttonNewTab: {
                    ...fields.buttonNewTab,
                    visible: data.props.buttonAction === 'url',
                },
            }),
            render: ({
                layout,
                eyebrow,
                title,
                description,
                buttonLabel,
                buttonAction,
                buttonUrl,
                buttonNewTab,
                imageUrl,
            }) => {
                const cta = resolveCta(buttonAction, buttonUrl, buttonNewTab, '#payment');
                return (
                    <CheckoutHero
                        layout={layout ?? 'centered'}
                        eyebrow={eyebrow}
                        title={title}
                        description={description}
                        buttonLabel={cta.visible ? buttonLabel : undefined}
                        imageUrl={imageUrl}
                        ctaHref={cta.href}
                        ctaTarget={cta.target}
                    />
                );
            },
        },
        logo: {
            label: 'Logo',
            fields: {
                url: imageField('Imagem da logo'),
                alt: { type: 'text', label: 'Texto alternativo' },
                alignment: {
                    type: 'radio',
                    label: 'Alinhamento',
                    options: [
                        { label: 'Esquerda', value: 'left' },
                        { label: 'Centro', value: 'center' },
                        { label: 'Direita', value: 'right' },
                    ],
                },
                size: sizeSliderField('Tamanho'),
                radius: sizeSliderField('Arredondamento', [
                    { label: 'Sem arredondamento', value: 'none' },
                    { label: 'Suave', value: 'sm' },
                    { label: 'Médio', value: 'md' },
                    { label: 'Grande', value: 'lg' },
                    { label: 'Totalmente redondo', value: 'full' },
                ]),
                overlapBanner: {
                    type: 'radio',
                    label: 'Posição',
                    options: [
                        { label: 'Normal', value: false },
                        { label: 'Sobrepor ao banner anterior', value: true },
                    ],
                },
            },
            defaultProps: {
                url: '',
                alt: 'Logo da marca',
                alignment: 'center',
                size: 'md',
                radius: 'md',
                overlapBanner: false,
            },
            render: ({ url, alt, alignment, size, radius, overlapBanner }) => (
                <CheckoutLogo
                    url={url}
                    alt={alt}
                    alignment={alignment}
                    size={size}
                    radius={radius}
                    overlap={overlapBanner}
                />
            ),
        },
        banner: {
            label: 'Banner',
            fields: {
                imageUrl: imageField('Imagem do banner'),
                mobileImageUrl: imageField('Imagem para celular (opcional)'),
                alt: { type: 'text', label: 'Texto alternativo' },
                aspectRatio: {
                    type: 'select',
                    label: 'Formato',
                    options: bannerRatioOptions,
                },
                mobileAspectRatio: {
                    type: 'select',
                    label: 'Formato no celular',
                    options: [{ label: 'Automático', value: 'auto' }, ...bannerRatioOptions],
                },
                fit: {
                    type: 'select',
                    label: 'Ajuste da imagem',
                    options: [
                        { label: 'Preencher', value: 'cover' },
                        { label: 'Mostrar inteira', value: 'contain' },
                    ],
                },
            },
            defaultProps: {
                imageUrl: '',
                mobileImageUrl: '',
                alt: 'Banner da oferta',
                aspectRatio: '3/1',
                mobileAspectRatio: 'auto',
                fit: 'cover',
            },
            render: ({ imageUrl, mobileImageUrl, alt, aspectRatio, mobileAspectRatio, fit }) => (
                <CheckoutBanner
                    imageUrl={imageUrl}
                    mobileImageUrl={mobileImageUrl}
                    alt={alt}
                    aspectRatio={aspectRatio}
                    mobileAspectRatio={mobileAspectRatio}
                    fit={fit}
                />
            ),
        },
        grid: {
            label: 'Grid',
            fields: {
                columns: {
                    type: 'radio',
                    label: 'Colunas',
                    options: [
                        { label: '1 coluna', value: '1' },
                        { label: '2 colunas', value: '2' },
                        { label: '3 colunas', value: '3' },
                    ],
                },
                columnGap: sizeSliderField('Espaçamento entre colunas'),
                itemGap: sizeSliderField('Espaçamento entre itens'),
                padding: sizeSliderField('Espaçamento vertical'),
                column1: { type: 'slot' },
                column2: { type: 'slot' },
                column3: { type: 'slot' },
            },
            defaultProps: {
                columns: '2',
                columnGap: 'md',
                itemGap: 'md',
                padding: 'xs',
                column1: [],
                column2: [],
                column3: [],
            },
            render: ({
                columns,
                columnGap,
                itemGap,
                padding,
                column1: Column1,
                column2: Column2,
                column3: Column3,
            }) => (
                <CheckoutGrid
                    columns={columns}
                    columnGap={columnGap}
                    itemGap={itemGap}
                    padding={padding}
                >
                    {[
                        <Column1 key="column-1" minEmptyHeight={160} />,
                        <Column2 key="column-2" minEmptyHeight={160} />,
                        <Column3 key="column-3" minEmptyHeight={160} />,
                    ]}
                </CheckoutGrid>
            ),
        },
        heading_text: {
            label: 'Título',
            fields: {
                text: { type: 'textarea', label: 'Texto', contentEditable: true },
                alignment: {
                    type: 'radio',
                    label: 'Alinhamento',
                    options: [
                        { label: 'Esquerda', value: 'left' },
                        { label: 'Centro', value: 'center' },
                        { label: 'Direita', value: 'right' },
                    ],
                },
                size: sizeSliderField('Tamanho', textSizeOptions),
            },
            defaultProps: {
                text: 'Uma oferta pensada para o seu proximo passo',
                alignment: 'center',
                size: 'lg',
            },
            render: ({ text, alignment, size }) => (
                <CheckoutHeadingText text={text} alignment={alignment} size={size ?? 'lg'} />
            ),
        },
        paragraph_text: {
            label: 'Paragrafo',
            fields: {
                content: { type: 'textarea', label: 'Texto', contentEditable: true },
                alignment: {
                    type: 'radio',
                    label: 'Alinhamento',
                    options: [
                        { label: 'Esquerda', value: 'left' },
                        { label: 'Centro', value: 'center' },
                        { label: 'Direita', value: 'right' },
                    ],
                },
                size: sizeSliderField('Tamanho', textSizeOptions),
            },
            defaultProps: {
                content:
                    'Use este bloco para explicar detalhes, contexto, instruções ou qualquer texto livre sem precisar criar um título.',
                alignment: 'left',
                size: 'md',
            },
            render: ({ content, alignment, size }) => (
                <CheckoutParagraphText alignment={alignment} size={size ?? 'md'}>
                    {content}
                </CheckoutParagraphText>
            ),
        },
        text: {
            label: 'Texto com título',
            fields: {
                title: { type: 'text', label: 'Título', contentEditable: true },
                content: { type: 'textarea', label: 'Conteúdo', contentEditable: true },
                alignment: { type: 'radio', label: 'Alinhamento', options: alignment },
            },
            defaultProps: {
                title: 'Conte sua história',
                content:
                    'Explique o problema, apresente a solução e ajude seu cliente a entender por que essa oferta é ideal para ele.',
                alignment: 'left',
            },
            render: ({ title, content, alignment }) => (
                <CheckoutTextBlock title={title} alignment={alignment}>
                    {content}
                </CheckoutTextBlock>
            ),
        },
        image: {
            label: 'Imagem',
            fields: {
                url: imageField('Imagem'),
                alt: { type: 'text', label: 'Texto alternativo' },
                caption: { type: 'text', label: 'Legenda' },
                aspectRatio: {
                    type: 'select',
                    label: 'Formato',
                    options: [
                        { label: 'Automático', value: 'auto' },
                        { label: 'Panorâmico 21:9', value: '21/9' },
                        { label: 'Paisagem 16:9', value: '16/9' },
                        { label: 'Clássico 4:3', value: '4/3' },
                        { label: 'Quadrado 1:1', value: '1/1' },
                        { label: 'Retrato 4:5', value: '4/5' },
                        { label: 'Vertical 9:16', value: '9/16' },
                    ],
                },
                shape: {
                    type: 'select',
                    label: 'Formato visual',
                    options: [
                        { label: 'Retângulo', value: 'rectangle' },
                        { label: 'Cantos suaves', value: 'soft' },
                        { label: 'Quadrado', value: 'square' },
                        { label: 'Redondo', value: 'circle' },
                        { label: 'Pill', value: 'pill' },
                    ],
                },
                size: sizeSliderField('Tamanho', [
                    { label: 'Pequeno', value: 'sm' },
                    { label: 'Médio', value: 'md' },
                    { label: 'Grande', value: 'lg' },
                    { label: 'Largura total', value: 'full' },
                ]),
                fit: {
                    type: 'select',
                    label: 'Ajuste',
                    options: [
                        { label: 'Preencher', value: 'cover' },
                        { label: 'Mostrar inteira', value: 'contain' },
                    ],
                },
                alignment: {
                    type: 'radio',
                    label: 'Alinhamento',
                    options: [
                        { label: 'Esquerda', value: 'left' },
                        { label: 'Centro', value: 'center' },
                        { label: 'Direita', value: 'right' },
                    ],
                },
            },
            defaultProps: {
                url: '',
                alt: 'Imagem da oferta',
                caption: '',
                aspectRatio: '16/9',
                shape: 'soft',
                size: 'full',
                fit: 'cover',
                alignment: 'center',
            },
            render: ({ url, alt, caption, aspectRatio, shape, size, fit, alignment }) => (
                <CheckoutImage
                    url={url}
                    alt={alt}
                    caption={caption}
                    aspectRatio={aspectRatio ?? '16/9'}
                    shape={shape ?? 'soft'}
                    size={size ?? 'full'}
                    fit={fit ?? 'cover'}
                    alignment={alignment}
                />
            ),
        },
        video: {
            label: 'Vídeo de vendas',
            fields: {
                url: {
                    type: 'text',
                    label: 'URL do vídeo',
                    placeholder: 'https://youtube.com/watch?v=...',
                },
                title: { type: 'text', label: 'Título acessível' },
                caption: { type: 'text', label: 'Legenda' },
                posterUrl: imageField('Imagem de capa do vídeo'),
                format: {
                    type: 'select',
                    label: 'Formato',
                    options: [
                        { label: 'Paisagem · 16:9', value: 'landscape' },
                        { label: 'Vertical · 9:16', value: 'vertical' },
                        { label: 'Quadrado · 1:1', value: 'square' },
                    ],
                },
                autoplay: {
                    type: 'radio',
                    label: 'Iniciar sem som automaticamente',
                    options: booleanOptions,
                },
                controls: { type: 'radio', label: 'Controles', options: booleanOptions },
                resume: {
                    type: 'radio',
                    label: 'Continuar de onde parou',
                    options: booleanOptions,
                },
                ctaEnabled: {
                    type: 'radio',
                    label: 'Mostrar botão de oferta',
                    options: booleanOptions,
                },
                ctaLabel: { type: 'text', label: 'Texto do botão' },
                ctaSublabel: { type: 'text', label: 'Texto abaixo do botão' },
                ctaReveal: {
                    type: 'select',
                    label: 'Quando mostrar o botão',
                    options: [
                        { label: 'Desde o início', value: 'start' },
                        { label: 'Em um momento do vídeo', value: 'time' },
                        { label: 'Ao terminar o vídeo', value: 'end' },
                    ],
                },
                ctaSeconds: { type: 'number', label: 'Momento (segundos)', min: 0, max: 86400 },
                ctaAction: {
                    type: 'select',
                    label: 'Destino (configurado no fluxo)',
                    options: hiddenFunnelActionOptions,
                },
                ctaPageId: funnelPageField(),
                endAction: {
                    type: 'select',
                    label: 'Ao terminar (configurado no fluxo)',
                    options: [
                        { label: 'Permanecer na página', value: 'none' },
                        { label: 'Avançar automaticamente', value: 'next' },
                    ],
                },
                endPageId: funnelPageField(),
            },
            defaultProps: {
                url: '',
                title: 'Vídeo de apresentação',
                caption: '',
                posterUrl: '',
                format: 'landscape',
                autoplay: true,
                controls: false,
                resume: true,
                ctaEnabled: true,
                ctaLabel: 'Quero continuar',
                ctaSublabel: '',
                ctaReveal: 'time',
                ctaSeconds: 60,
                ctaAction: 'next',
                ctaPageId: '',
                endAction: 'none',
                endPageId: '',
            },
            resolveFields: (data, { fields }) => ({
                ...fields,
                ctaLabel: { ...fields.ctaLabel, visible: data.props.ctaEnabled === true },
                ctaSublabel: { ...fields.ctaSublabel, visible: data.props.ctaEnabled === true },
                ctaReveal: { ...fields.ctaReveal, visible: data.props.ctaEnabled === true },
                ctaSeconds: {
                    ...fields.ctaSeconds,
                    visible: data.props.ctaEnabled === true && data.props.ctaReveal === 'time',
                },
                ctaAction: { ...fields.ctaAction, visible: false },
                ctaPageId: { ...fields.ctaPageId, visible: false },
                endAction: { ...fields.endAction, visible: false },
                endPageId: { ...fields.endPageId, visible: false },
            }),
            render: (props) => <VideoBuilderPreview {...props} />,
        },
        cta_button: {
            label: 'Botão de avanço',
            fields: {
                label: { type: 'text', label: 'Texto do botão' },
                sublabel: { type: 'text', label: 'Texto de apoio' },
                alignment: {
                    type: 'select',
                    label: 'Alinhamento',
                    options: [
                        { label: 'Centro', value: 'center' },
                        { label: 'Esquerda', value: 'left' },
                        { label: 'Largura total', value: 'stretch' },
                    ],
                },
                variant: {
                    type: 'select',
                    label: 'Estilo',
                    options: [
                        { label: 'Principal', value: 'primary' },
                        { label: 'Secundário', value: 'secondary' },
                    ],
                },
                delaySeconds: {
                    type: 'number',
                    label: 'Atraso para aparecer (segundos)',
                    min: 0,
                    max: 86400,
                },
                action: {
                    type: 'select',
                    label: 'Destino (configurado no fluxo)',
                    options: hiddenFunnelActionOptions,
                },
                pageId: funnelPageField(),
            },
            defaultProps: {
                label: 'Quero continuar',
                sublabel: '',
                alignment: 'stretch',
                variant: 'primary',
                delaySeconds: 0,
                action: 'next',
                pageId: '',
            },
            resolveFields: (_data, { fields }) => ({
                ...fields,
                action: { ...fields.action, visible: false },
                pageId: { ...fields.pageId, visible: false },
            }),
            render: (props) => <ActionButtonBuilderPreview {...props} />,
        },
        benefits: {
            label: 'Benefícios',
            fields: {
                layout: benefitsLayoutField,
                eyebrow: { type: 'text', label: 'Sobretítulo (opcional)' },
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Subtítulo (opcional)' },
                items: {
                    type: 'array',
                    label: 'Benefícios',
                    min: 1,
                    max: 6,
                    arrayFields: {
                        icon: {
                            type: 'select',
                            label: 'Ícone',
                            options: [
                                { label: 'Automático', value: '' },
                                ...checkoutBenefitIcons.map((icon) => ({
                                    label: benefitIconLabels[icon] ?? icon,
                                    value: icon,
                                })),
                            ],
                        },
                        title: { type: 'text', label: 'Título' },
                        description: { type: 'textarea', label: 'Descrição' },
                    },
                    defaultItemProps: {
                        icon: '',
                        title: 'Novo benefício',
                        description: 'Descreva este benefício.',
                    },
                    getItemSummary: (item) => item.title,
                },
            },
            defaultProps: {
                layout: 'cards',
                title: 'Por que escolher esta oferta?',
                items: [
                    {
                        title: 'Resultado rápido',
                        description: 'Comece imediatamente com um caminho claro.',
                    },
                    {
                        title: 'Método comprovado',
                        description: 'Siga um processo estruturado e objetivo.',
                    },
                    { title: 'Suporte de verdade', description: 'Tenha ajuda quando precisar.' },
                ],
            },
            render: ({ layout, eyebrow, title, description, items }) => (
                <CheckoutBenefits
                    layout={layout ?? 'cards'}
                    eyebrow={eyebrow || undefined}
                    title={title}
                    description={description || undefined}
                    items={items}
                />
            ),
        },
        testimonials: {
            label: 'Depoimentos',
            fields: {
                layout: testimonialsLayoutField,
                eyebrow: { type: 'text', label: 'Sobretítulo (opcional)' },
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Subtítulo (opcional)' },
                showRatingSummary: {
                    type: 'radio',
                    label: 'Exibir resumo das avaliações',
                    options: booleanOptions,
                },
                averageRating: ratingSliderField('Nota média'),
                reviewCount: {
                    type: 'number',
                    label: 'Total de avaliações',
                    min: 0,
                    max: 999999999,
                },
                items: {
                    type: 'array',
                    label: 'Depoimentos',
                    min: 1,
                    max: 6,
                    arrayFields: {
                        quote: { type: 'textarea', label: 'Depoimento' },
                        name: { type: 'text', label: 'Nome' },
                        role: { type: 'text', label: 'Identificação' },
                        avatarUrl: imageField('Imagem do cliente'),
                        rating: ratingSliderField('Nota'),
                        date: { type: 'text', label: 'Data (opcional)' },
                        verified: {
                            type: 'radio',
                            label: 'Compra verificada',
                            options: booleanOptions,
                        },
                    },
                    defaultItemProps: {
                        quote: 'Essa experiência mudou minha forma de trabalhar.',
                        name: 'Cliente',
                        role: 'Cliente verificado',
                        avatarUrl: '',
                        rating: 5,
                        verified: true,
                        date: '',
                    },
                    getItemSummary: (item) => item.name,
                },
            },
            defaultProps: {
                layout: 'cards',
                title: 'Quem já comprou recomenda',
                showRatingSummary: true,
                averageRating: 4.9,
                reviewCount: 2847,
                items: [
                    {
                        quote: 'Consegui colocar tudo em prática rapidamente e os resultados apareceram.',
                        name: 'Marina Costa',
                        role: 'Cliente verificada',
                        avatarUrl: '',
                        rating: 4.9,
                        verified: true,
                        date: '',
                    },
                    {
                        quote: 'Conteúdo direto, organizado e muito mais completo do que eu esperava.',
                        name: 'Rafael Lima',
                        role: 'Cliente verificado',
                        avatarUrl: '',
                        rating: 4.8,
                        verified: true,
                        date: '',
                    },
                ],
            },
            render: ({
                layout,
                eyebrow,
                title,
                description,
                averageRating,
                reviewCount,
                showRatingSummary,
                items,
            }) => (
                <CheckoutTestimonials
                    layout={layout ?? 'cards'}
                    eyebrow={eyebrow || undefined}
                    description={description || undefined}
                    title={title}
                    averageRating={averageRating}
                    reviewCount={reviewCount}
                    showRatingSummary={showRatingSummary}
                    items={items.map((item) => ({ ...item, rating: item.rating ?? 5 }))}
                />
            ),
        },
        faq: {
            label: 'Perguntas frequentes',
            fields: {
                layout: faqLayoutField,
                eyebrow: { type: 'text', label: 'Sobretítulo (opcional)' },
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Subtítulo (opcional)' },
                items: {
                    type: 'array',
                    label: 'Perguntas',
                    min: 1,
                    max: 10,
                    arrayFields: {
                        question: { type: 'text', label: 'Pergunta' },
                        answer: { type: 'textarea', label: 'Resposta' },
                    },
                    defaultItemProps: { question: 'Nova pergunta', answer: 'Escreva a resposta.' },
                    getItemSummary: (item) => item.question,
                },
            },
            defaultProps: {
                layout: 'accordion',
                title: 'Perguntas frequentes',
                items: [
                    {
                        question: 'Como recebo o acesso?',
                        answer: 'Você receberá as instruções logo após a confirmação do pagamento.',
                    },
                    {
                        question: 'O pagamento é seguro?',
                        answer: 'Sim. O pagamento é processado diretamente por um gateway homologado.',
                    },
                ],
            },
            render: ({ layout, eyebrow, title, description, items }) => (
                <CheckoutFaq
                    layout={layout ?? 'accordion'}
                    eyebrow={eyebrow || undefined}
                    title={title}
                    description={description || undefined}
                    items={items}
                />
            ),
        },
        guarantee: {
            label: 'Garantia',
            fields: {
                layout: guaranteeLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Descrição', contentEditable: true },
                days: { type: 'number', label: 'Dias', min: 0, max: 365 },
            },
            defaultProps: {
                layout: 'horizontal',
                title: 'Compre com tranquilidade',
                description:
                    'Experimente com tranquilidade. Se não fizer sentido, solicite o reembolso dentro do prazo.',
                days: 7,
            },
            render: ({ layout, title, description, days }) => (
                <CheckoutGuarantee
                    layout={layout ?? 'horizontal'}
                    title={title}
                    description={description}
                    days={days}
                />
            ),
        },
        countdown: {
            label: 'Contagem regressiva',
            fields: {
                layout: countdownLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                deadline: { type: 'text', label: 'Data limite (ISO)' },
            },
            defaultProps: {
                layout: 'cards',
                title: 'Esta condição termina em breve',
                deadline: '2026-12-31T23:59:59-03:00',
            },
            render: (props) => <CountdownPreview {...props} />,
        },
        order_bump: {
            label: 'Order bump',
            fields: {
                layout: orderBumpLayoutField,
                priceId: bumpPriceField,
                callToAction: { type: 'text', label: 'Chamada da caixa de seleção' },
                title: { type: 'text', label: 'Título da oferta', contentEditable: true },
                description: { type: 'textarea', label: 'Descrição' },
                badge: { type: 'text', label: 'Selo (opcional)' },
                originalPrice: { type: 'text', label: 'Preço antigo (riscado, opcional)' },
                imageUrl: imageField('Imagem do produto (opcional)'),
            },
            defaultProps: {
                layout: 'highlight',
                priceId: '',
                callToAction: 'Sim, quero adicionar ao meu pedido',
                title: 'Leve também o material complementar',
                description:
                    'Oferta exclusiva desta página: acelere seus resultados com um conteúdo extra.',
                badge: 'Oferta única',
                originalPrice: '',
                imageUrl: '',
            },
            render: (props) => <OrderBumpPreview {...props} />,
        },
        product_summary: {
            label: 'Carrinho e finalização',
            fields: {
                layout: productLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Descrição', contentEditable: true },
                imageUrl: imageField('Imagem do produto'),
                badge: { type: 'text', label: 'Selo do produto' },
                recurringLabel: { type: 'text', label: 'Recorrência ou parcelamento' },
                buttonLabel: {
                    type: 'text',
                    label: 'Texto do botão de finalizar compra',
                    placeholder: 'Ex.: Finalizar compra',
                },
                mobileOnly: {
                    type: 'radio',
                    label: 'Faixa do produto: onde aparece',
                    options: [
                        { label: 'Só no celular', value: true },
                        { label: 'Sempre', value: false },
                    ],
                },
            },
            defaultProps: {
                layout: 'card',
                title: 'Carrinho e resumo',
                description: 'Confira o produto selecionado e suas condições.',
                imageUrl: '',
                badge: 'OFERTA ESPECIAL',
                recurringLabel: 'ou 12x de R$ 15,81',
                buttonLabel: 'Finalizar compra',
                mobileOnly: true,
            },
            resolveFields: (data, { fields }) => {
                const systemHeader = data.props.id === 'product-header';
                const header = systemHeader || data.props.layout === 'header';
                // A faixa do produto não tem título, descrição nem botão.
                return Object.fromEntries(
                    Object.entries(fields).filter(([name]) =>
                        header
                            ? ![
                                  'title',
                                  'description',
                                  'buttonLabel',
                                  ...(systemHeader ? ['layout', 'mobileOnly'] : []),
                              ].includes(name)
                            : name !== 'mobileOnly',
                    ),
                ) as typeof fields;
            },
            render: (props) => <ProductSummaryPreview {...props} />,
        },
        checkout_form: {
            label: 'Dados pessoais',
            resolvePermissions: (data) => ({ delete: !isProtectedCheckoutForm(data.props.id) }),
            fields: {
                layout: formLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Descrição', contentEditable: true },
                showPhone: { type: 'radio', label: 'Telefone opcional', options: booleanOptions },
                showDocument: {
                    type: 'radio',
                    label: 'CPF/CNPJ opcional',
                    options: booleanOptions,
                },
            },
            defaultProps: {
                layout: 'card',
                title: 'Dados pessoais',
                description: 'Preencha as informações para concluir a compra.',
                showPhone: false,
                showDocument: false,
            },
            render: ({ layout, title, description, showPhone, showDocument }) => (
                <CustomerFormPreview
                    layout={layout ?? 'card'}
                    title={title}
                    description={description}
                    showPhone={showPhone ?? false}
                    showDocument={showDocument ?? false}
                />
            ),
        },
        payment_methods: {
            label: 'Formas de pagamento',
            fields: {
                layout: paymentLayoutField,
                title: { type: 'text', label: 'Título' },
                description: { type: 'textarea', label: 'Descrição' },
                showCard: { type: 'radio', label: 'Cartão', options: booleanOptions },
                showPix: { type: 'radio', label: 'Pix', options: booleanOptions },
                showBoleto: { type: 'radio', label: 'Boleto', options: booleanOptions },
                showWallets: {
                    type: 'radio',
                    label: 'Apple Pay e Google Pay no topo (quando o gateway oferecer)',
                    options: booleanOptions,
                },
            },
            defaultProps: {
                layout: 'cards',
                title: 'Formas de pagamento',
                description: 'Escolha uma forma de pagamento segura.',
                showCard: true,
                showPix: true,
                showBoleto: true,
                showWallets: true,
            },
            render: ({
                layout,
                title,
                description,
                showCard,
                showPix,
                showBoleto,
                showWallets,
            }) => (
                <PaymentMethodsPreview
                    layout={layout ?? 'cards'}
                    title={title}
                    description={description}
                    showCard={showCard}
                    showPix={showPix}
                    showBoleto={showBoleto}
                    showWallets={showWallets ?? false}
                />
            ),
        },
        shipping_address: {
            label: 'Dados de entrega',
            fields: {
                title: { type: 'text', label: 'Título' },
                description: { type: 'textarea', label: 'Descrição' },
            },
            defaultProps: {
                title: 'Dados de entrega',
                description: 'Informe onde o pedido deve ser entregue.',
            },
            render: ({ title, description }) => (
                <section style={{ ...checkoutCard(), padding: 28 }}>
                    <h2 style={checkoutHeading()}>{title}</h2>
                    <p style={checkoutDescription()}>{description}</p>
                    <div style={{ display: 'grid', gap: 16, marginTop: 24 }}>
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'minmax(120px, 1fr) 2fr',
                                gap: 14,
                            }}
                        >
                            <CheckoutInput
                                required
                                label="CEP *"
                                name="shippingPostalCode"
                                autoComplete="postal-code"
                                placeholder="00000-000"
                            />
                            <CheckoutInput
                                required
                                label="Rua *"
                                name="shippingStreet"
                                autoComplete="address-line1"
                                placeholder="Nome da rua"
                            />
                        </div>
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'minmax(100px, 1fr) 2fr',
                                gap: 14,
                            }}
                        >
                            <CheckoutInput
                                required
                                label="Número *"
                                name="shippingNumber"
                                placeholder="123"
                            />
                            <CheckoutInput
                                label="Complemento"
                                name="shippingComplement"
                                autoComplete="address-line2"
                                placeholder="Apto, bloco..."
                            />
                        </div>
                        <CheckoutInput
                            required
                            label="Bairro *"
                            name="shippingDistrict"
                            placeholder="Seu bairro"
                        />
                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '2fr minmax(90px, 1fr)',
                                gap: 14,
                            }}
                        >
                            <CheckoutInput
                                required
                                label="Cidade *"
                                name="shippingCity"
                                autoComplete="address-level2"
                                placeholder="Sua cidade"
                            />
                            <CheckoutInput
                                required
                                label="Estado *"
                                name="shippingState"
                                autoComplete="address-level1"
                                placeholder="UF"
                            />
                        </div>
                    </div>
                </section>
            ),
        },
        shipping_methods: {
            label: 'Frete',
            fields: {
                title: { type: 'text', label: 'Título' },
                economyLabel: { type: 'text', label: 'Frete econômico' },
                expressLabel: { type: 'text', label: 'Frete expresso' },
            },
            defaultProps: {
                title: 'Frete',
                economyLabel: 'Entrega econômica',
                expressLabel: 'Entrega expressa',
            },
            render: ({ title, economyLabel, expressLabel }) => (
                <section style={{ ...checkoutCard(), padding: 28 }}>
                    <h2 style={checkoutHeading()}>{title}</h2>
                    <p style={checkoutDescription()}>
                        Selecione a opção que funciona melhor para você.
                    </p>
                    <div style={{ display: 'grid', gap: 10, marginTop: 22 }}>
                        <ShippingOption
                            value="economy"
                            title={economyLabel}
                            detail="5 a 8 dias úteis"
                            price="R$ 12,90"
                            defaultChecked
                        />
                        <ShippingOption
                            value="express"
                            title={expressLabel}
                            detail="2 a 3 dias úteis"
                            price="R$ 24,90"
                        />
                    </div>
                </section>
            ),
        },
        coupon_field: {
            label: 'Cupom de desconto',
            fields: {
                layout: couponLayoutField,
                title: { type: 'text', label: 'Título' },
                placeholder: { type: 'text', label: 'Placeholder' },
                buttonLabel: { type: 'text', label: 'Texto do botão' },
            },
            defaultProps: {
                layout: 'inline',
                title: 'Tem um cupom?',
                placeholder: 'Digite o código',
                buttonLabel: 'Aplicar',
            },
            render: ({ layout, title, placeholder, buttonLabel }) => (
                <CouponPreview
                    layout={layout ?? 'inline'}
                    title={title}
                    placeholder={placeholder}
                    buttonLabel={buttonLabel}
                />
            ),
        },
        security_badges: {
            label: 'Selos de segurança',
            fields: {
                layout: trustLayoutField,
                title: { type: 'text', label: 'Título' },
                showEncryption: { type: 'radio', label: 'Criptografia', options: booleanOptions },
                showGuarantee: { type: 'radio', label: 'Garantia', options: booleanOptions },
                showPrivacy: { type: 'radio', label: 'Privacidade', options: booleanOptions },
            },
            defaultProps: {
                layout: 'pills',
                title: 'Compra protegida',
                showEncryption: true,
                showGuarantee: true,
                showPrivacy: true,
            },
            render: ({ layout, title, showEncryption, showGuarantee, showPrivacy }) => (
                <CheckoutTrustBadges
                    layout={layout ?? 'pills'}
                    title={title}
                    badges={[
                        ...(showEncryption
                            ? [{ id: 'encryption', label: 'Dados criptografados' }]
                            : []),
                        ...(showGuarantee ? [{ id: 'guarantee', label: 'Compra garantida' }] : []),
                        ...(showPrivacy ? [{ id: 'privacy', label: 'Privacidade protegida' }] : []),
                    ]}
                />
            ),
        },
        plan_comparison: {
            label: 'Comparação de planos',
            fields: {
                source: {
                    type: 'radio',
                    label: 'Origem dos planos',
                    options: [
                        { label: 'Planos do produto', value: 'catalog' },
                        { label: 'Escrever manualmente', value: 'manual' },
                    ],
                },
                syncFromCheckout: {
                    type: 'custom',
                    label: 'Planos do checkout',
                    render: ({ onChange }) => (
                        <CheckoutPlansSyncField onSync={() => onChange(String(Date.now()))} />
                    ),
                },
                layout: planComparisonLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Subtítulo (opcional)' },
                plans: {
                    type: 'array',
                    label: 'Planos',
                    min: 1,
                    max: 6,
                    arrayFields: {
                        name: { type: 'text', label: 'Nome' },
                        priceId: priceLinkField,
                        price: { type: 'text', label: 'Preço exibido (só sem preço vinculado)' },
                        period: { type: 'text', label: 'Período (ex.: /mês)' },
                        originalPrice: { type: 'text', label: 'Preço antigo (riscado)' },
                        description: { type: 'textarea', label: 'Descrição' },
                        features: { type: 'textarea', label: 'Benefícios (um por linha)' },
                        featured: { type: 'radio', label: 'Destaque', options: booleanOptions },
                    },
                    defaultItemProps: {
                        name: 'Plano',
                        price: 'R$ 97',
                        period: '',
                        originalPrice: '',
                        description: 'Acesso completo aos principais recursos.',
                        features: 'Acesso a todo o conteúdo\nSuporte por e-mail',
                        featured: false,
                    },
                    getItemSummary: (item) => item.name,
                },
            },
            defaultProps: {
                layout: 'cards',
                source: 'manual',
                title: 'Escolha o melhor plano',
                plans: [
                    {
                        name: 'Básico',
                        price: 'R$ 47',
                        period: '/mês',
                        description: 'Para começar.',
                        features: 'Acesso ao conteúdo principal\nSuporte por e-mail',
                        featured: false,
                    },
                    {
                        name: 'Pro',
                        price: 'R$ 97',
                        period: '/mês',
                        description: 'Para quem quer ir além.',
                        features: 'Tudo do Básico\nMentorias ao vivo\nSuporte prioritário',
                        featured: true,
                    },
                ],
            },
            // Os planos vêm dos preços do checkout: ao inserir o bloco (com 2+ preços) e
            // sempre que o vendedor pede para sincronizar.
            resolveData: (data, { changed, trigger, metadata }) => {
                const prices = checkoutPlanPrices(metadata);
                const insert = trigger === 'insert' && prices.length > 1;
                if (!insert && !(changed.syncFromCheckout && trigger !== 'load')) return data;
                if (prices.length === 0) return data;
                return { ...data, props: { ...data.props, plans: plansFromPrices(prices) } };
            },
            // Com os planos do produto, a lista manual (e sua sincronização) não se aplica.
            resolveFields: (data, { fields }) =>
                data.props.source === 'catalog'
                    ? (Object.fromEntries(
                          Object.entries(fields).filter(
                              ([name]) => name !== 'plans' && name !== 'syncFromCheckout',
                          ),
                      ) as typeof fields)
                    : fields,
            render: ({ layout, source, title, description, plans }) =>
                source === 'catalog' ? (
                    <CatalogPlansPreview
                        layout={layout ?? 'cards'}
                        title={title}
                        description={description}
                    />
                ) : (
                    <PlansPreview
                        layout={layout ?? 'cards'}
                        title={title}
                        description={description}
                        plans={plans}
                    />
                ),
        },
        data_table: {
            label: 'Tabela',
            fields: {
                layout: dataTableLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                showLines: { type: 'radio', label: 'Linhas internas', options: booleanOptions },
                rows: {
                    type: 'array',
                    label: 'Linhas',
                    min: 1,
                    max: 12,
                    arrayFields: {
                        label: { type: 'text', label: 'Nome' },
                        value: { type: 'text', label: 'Valor' },
                        detail: { type: 'textarea', label: 'Detalhe' },
                    },
                    defaultItemProps: {
                        label: 'Item',
                        value: 'Incluido',
                        detail: 'Detalhe da linha.',
                    },
                    getItemSummary: (item) => item.label,
                },
            },
            defaultProps: {
                layout: 'table',
                title: 'O que está incluído',
                showLines: true,
                rows: [
                    { label: 'Acesso', value: 'Completo', detail: 'Todos os módulos liberados.' },
                    {
                        label: 'Suporte',
                        value: 'Prioritário',
                        detail: 'Atendimento em horário comercial.',
                    },
                ],
            },
            render: ({ layout, title, showLines, rows }) => (
                <CheckoutDataTable
                    layout={layout ?? 'table'}
                    title={title}
                    showLines={showLines ?? true}
                    rows={rows}
                />
            ),
        },
        stats: {
            label: 'Estatísticas',
            fields: {
                layout: statsLayoutField,
                eyebrow: { type: 'text', label: 'Sobretítulo (opcional)' },
                title: { type: 'text', label: 'Título', contentEditable: true },
                description: { type: 'textarea', label: 'Subtítulo (opcional)' },
                items: {
                    type: 'array',
                    label: 'Metricas',
                    min: 1,
                    max: 8,
                    arrayFields: {
                        value: { type: 'text', label: 'Valor' },
                        label: { type: 'text', label: 'Rótulo' },
                        detail: { type: 'text', label: 'Detalhe' },
                    },
                    defaultItemProps: {
                        value: '98%',
                        label: 'Satisfação',
                        detail: 'entre clientes',
                    },
                    getItemSummary: (item) => item.label,
                },
            },
            defaultProps: {
                layout: 'cards',
                title: 'Resultados em números',
                items: [
                    { value: '98%', label: 'Satisfação', detail: 'entre clientes' },
                    { value: '+2k', label: 'Compras', detail: 'processadas' },
                ],
            },
            render: ({ layout, eyebrow, title, description, items }) => (
                <CheckoutStats
                    layout={layout ?? 'cards'}
                    eyebrow={eyebrow || undefined}
                    title={title}
                    description={description || undefined}
                    items={items}
                />
            ),
        },
        before_after: {
            label: 'Antes e depois',
            fields: {
                layout: beforeAfterLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                beforeTitle: { type: 'text', label: 'Título do antes' },
                beforeText: { type: 'textarea', label: 'Texto antes' },
                beforeImageUrl: imageField('Imagem do antes'),
                afterTitle: { type: 'text', label: 'Título do depois' },
                afterText: { type: 'textarea', label: 'Texto depois' },
                afterImageUrl: imageField('Imagem do depois'),
            },
            defaultProps: {
                layout: 'split',
                title: 'Antes e depois',
                beforeTitle: 'Antes',
                beforeText: 'Processo manual, lento e sem clareza.',
                beforeImageUrl: '',
                afterTitle: 'Depois',
                afterText: 'Fluxo organizado, rápido e previsível.',
                afterImageUrl: '',
            },
            render: (props) => (
                <CheckoutBeforeAfter
                    layout={props.layout ?? 'split'}
                    title={props.title}
                    before={{
                        title: props.beforeTitle,
                        text: props.beforeText,
                        imageUrl: props.beforeImageUrl,
                        imageAlt: `Antes: ${props.beforeTitle}`,
                    }}
                    after={{
                        title: props.afterTitle,
                        text: props.afterText,
                        imageUrl: props.afterImageUrl,
                        imageAlt: `Depois: ${props.afterTitle}`,
                    }}
                />
            ),
        },
        client_logos: {
            label: 'Logos de clientes',
            fields: {
                layout: clientLogosLayoutField,
                title: { type: 'text', label: 'Título', contentEditable: true },
                logos: {
                    type: 'array',
                    label: 'Logos',
                    min: 1,
                    max: 16,
                    arrayFields: {
                        name: { type: 'text', label: 'Nome' },
                        imageUrl: imageField('Imagem da logo'),
                    },
                    defaultItemProps: { name: 'Cliente', imageUrl: '' },
                    getItemSummary: (item) => item.name,
                },
            },
            defaultProps: {
                layout: 'grid',
                title: 'Clientes que confiam',
                logos: [
                    { name: 'Cliente A', imageUrl: '' },
                    { name: 'Cliente B', imageUrl: '' },
                    { name: 'Cliente C', imageUrl: '' },
                ],
            },
            render: ({ layout, title, logos }) => (
                <CheckoutClientLogos layout={layout ?? 'grid'} title={title} logos={logos} />
            ),
        },
        floating_cta: {
            label: 'CTA flutuante',
            fields: {
                layout: floatingCtaLayoutField,
                text: { type: 'text', label: 'Texto' },
                buttonLabel: { type: 'text', label: 'Botão' },
                buttonAction: {
                    type: 'select',
                    label: 'Destino do botão',
                    options: ctaActionOptions,
                },
                buttonUrl: {
                    type: 'text',
                    label: 'URL de destino',
                    placeholder: 'https://exemplo.com/pagina',
                },
                buttonNewTab: {
                    type: 'radio',
                    label: 'Abrir em nova aba',
                    options: booleanOptions,
                },
            },
            defaultProps: {
                layout: 'bar',
                text: 'Pronto para finalizar?',
                buttonLabel: 'Comprar agora',
                buttonAction: 'cart',
                buttonUrl: '',
                buttonNewTab: false,
            },
            resolveFields: (data, { fields }) => ({
                ...fields,
                buttonUrl: { ...fields.buttonUrl, visible: data.props.buttonAction === 'url' },
                buttonNewTab: {
                    ...fields.buttonNewTab,
                    visible: data.props.buttonAction === 'url',
                },
            }),
            render: ({ layout, text, buttonLabel, buttonAction, buttonUrl, buttonNewTab }) => {
                const cta = resolveCta(buttonAction, buttonUrl, buttonNewTab, '#cart-summary');
                return (
                    <CheckoutFloatingCta
                        layout={layout ?? 'bar'}
                        text={text}
                        buttonLabel={cta.visible ? buttonLabel : undefined}
                        href={cta.href}
                        target={cta.target}
                    />
                );
            },
        },
        spacer_divider: {
            label: 'Espaço personalizável',
            fields: {
                layout: spacerDividerLayoutField,
                size: sizeSliderField('Tamanho'),
                height: {
                    type: 'number',
                    label: 'Altura do espaço (px)',
                    min: 8,
                    max: 480,
                },
                label: { type: 'text', label: 'Texto' },
            },
            defaultProps: {
                layout: 'space',
                size: 'md',
                height: 40,
                label: 'Continuar',
            },
            resolveFields: (data, { fields }) => ({
                ...fields,
                size: { ...fields.size, visible: data.props.layout !== 'space' },
                height: { ...fields.height, visible: data.props.layout === 'space' },
                label: { ...fields.label, visible: data.props.layout === 'label' },
            }),
            render: ({ layout, size, height, label }) => (
                <CheckoutDivider
                    layout={layout ?? 'space'}
                    size={size ?? 'md'}
                    height={height}
                    label={label}
                />
            ),
        },
        payment_status: {
            label: 'Status do pagamento',
            fields: {
                title: { type: 'text', label: 'Título', contentEditable: true },
                message: { type: 'textarea', label: 'Mensagem' },
                footnote: { type: 'textarea', label: 'Nota final' },
                buttonLabel: { type: 'text', label: 'Texto do botão' },
                buttonUrl: { type: 'text', label: 'Link do botão' },
            },
            defaultProps: paymentStatusDefaults.success as BuilderProps['payment_status'],
            render: (props) => <PaymentStatusPreview props={props} />,
        },
        footer: {
            label: 'Rodapé',
            fields: {
                layout: footerLayoutField,
                text: { type: 'text', label: 'Texto', contentEditable: true },
                showSecurity: {
                    type: 'radio',
                    label: 'Selo de segurança',
                    options: [
                        { label: 'Exibir', value: true },
                        { label: 'Ocultar', value: false },
                    ],
                },
            },
            defaultProps: {
                layout: 'centered',
                text: 'Pagamento seguro processado pelo Astro.',
                showSecurity: true,
            },
            render: ({ layout, text, showSecurity }) => (
                <CheckoutFooter
                    layout={layout ?? 'centered'}
                    text={text}
                    showSecurity={showSecurity}
                />
            ),
        },
    },
};

export const checkoutBuilderConfig = withComponentSurfaceControls(checkoutBuilderBaseConfig);

function withComponentSurfaceControls(
    config: Config<BuilderProps, BuilderRootProps>,
): Config<BuilderProps, BuilderRootProps> {
    const components = Object.fromEntries(
        Object.entries(config.components).map(([name, definition]) => {
            const render = definition.render;
            return [
                name,
                {
                    ...definition,
                    fields: {
                        surfaceStyle: {
                            type: 'select',
                            label: 'Aparência da caixa deste componente',
                            options: [
                                { label: 'Seguir configuração da página', value: 'inherit' },
                                { label: 'Com caixa', value: 'boxed' },
                                { label: 'Sem caixa', value: 'plain' },
                            ],
                        },
                        ...definition.fields,
                    },
                    defaultProps: { surfaceStyle: 'inherit', ...definition.defaultProps },
                    render: (props: never) => (
                        <div
                            data-checkout-component-frame
                            style={{
                                width: '100%',
                                minWidth: 0,
                                ...checkoutComponentSurfaceVariables(
                                    (props as { surfaceStyle?: ComponentSurfaceStyle })
                                        .surfaceStyle,
                                ),
                            }}
                        >
                            {render(props)}
                        </div>
                    ),
                },
            ];
        }),
    ) as Config<BuilderProps, BuilderRootProps>['components'];
    return { ...config, components };
}

/** Miniaturas dos presets: fundo, cartão, destaque e texto de cada identidade. */
function BrandPresetPicker({ value, onChange }: { value: string; onChange(value: string): void }) {
    const selected = checkoutBrandPresets.find((preset) => preset.value === value);
    const customActive = value === 'custom';
    return (
        <FieldLabel label="Tema da página">
            <div className="checkout-preset-picker">
                <div className="checkout-preset-grid">
                    <button
                        type="button"
                        onClick={() => onChange('custom')}
                        aria-pressed={customActive}
                        data-active={customActive}
                        className="checkout-preset checkout-preset-custom"
                    >
                        <span className="checkout-preset-swatch checkout-preset-custom-swatch">
                            <span className="checkout-preset-surface">
                                <span className="checkout-preset-line" />
                                <span className="checkout-preset-button" />
                            </span>
                        </span>
                        <span className="checkout-preset-name">Personalizado</span>
                    </button>
                    {checkoutBrandPresets.map((preset) => {
                        const [background, surface, accent, text] = preset.swatch;
                        const active = preset.value === value;
                        return (
                            <button
                                key={preset.value}
                                type="button"
                                onClick={() => onChange(preset.value)}
                                aria-pressed={active}
                                data-active={active}
                                className="checkout-preset"
                            >
                                <span className="checkout-preset-swatch" style={{ background }}>
                                    <span
                                        className="checkout-preset-surface"
                                        style={{ background: surface }}
                                    >
                                        <span
                                            className="checkout-preset-line"
                                            style={{ background: text }}
                                        />
                                        <span
                                            className="checkout-preset-button"
                                            style={{
                                                background: accent,
                                                borderRadius:
                                                    preset.theme.buttonShape === 'pill'
                                                        ? 999
                                                        : preset.theme.buttonShape === 'square'
                                                          ? 1
                                                          : 3,
                                            }}
                                        />
                                    </span>
                                </span>
                                <span className="checkout-preset-name">{preset.label}</span>
                            </button>
                        );
                    })}
                </div>
                <p className="checkout-preset-description">
                    {customActive
                        ? 'Sua identidade salva neste checkout. Você pode testar outros temas e voltar quando quiser.'
                        : (selected?.description ??
                          'Escolha um ponto de partida e depois ajuste cores e fontes da sua marca.')}
                </p>
            </div>
        </FieldLabel>
    );
}

type TemplateOption<T extends string> = { value: T; label: string; description: string };

function templateField<T extends string>(label: string, options: TemplateOption<T>[]) {
    return {
        type: 'custom' as const,
        label,
        render: ({ value, onChange }: { value: T; onChange: (value: T) => void }) => (
            <TemplatePicker value={value} options={options} onChange={onChange} />
        ),
    };
}

function TemplatePicker<T extends string>({
    value,
    options,
    onChange,
}: {
    value: T;
    options: TemplateOption<T>[];
    onChange: (value: T) => void;
}) {
    return (
        <div className="checkout-hero-layout-picker">
            {options.map((option, index) => (
                <button
                    key={option.value}
                    type="button"
                    className="checkout-hero-layout-option"
                    data-selected={(value ?? options[0].value) === option.value}
                    aria-pressed={(value ?? options[0].value) === option.value}
                    onClick={() => onChange(option.value)}
                >
                    <span
                        style={{
                            display: 'grid',
                            height: 54,
                            gridTemplateColumns: index === 1 ? '1fr' : 'repeat(3, 1fr)',
                            alignItems: 'center',
                            gap: 4,
                            border: '1px solid var(--border)',
                            borderRadius: 8,
                            background:
                                index === 2
                                    ? 'var(--brand)'
                                    : 'color-mix(in srgb, var(--brand-soft) 72%, var(--surface))',
                            padding: 7,
                        }}
                    >
                        {[1, 2, 3].map((item) => (
                            <i
                                key={item}
                                style={{
                                    display: 'block',
                                    height: index === 1 ? 7 : 28,
                                    borderRadius: 4,
                                    background:
                                        index === 2
                                            ? 'rgb(255 255 255 / 76%)'
                                            : item === 1
                                              ? 'color-mix(in srgb, var(--brand) 42%, var(--surface))'
                                              : 'color-mix(in srgb, var(--brand-soft) 72%, var(--surface-muted))',
                                }}
                            />
                        ))}
                    </span>
                    <span>
                        <strong style={{ display: 'block', fontSize: 12 }}>{option.label}</strong>
                        <small
                            style={{
                                display: 'block',
                                marginTop: 3,
                                color: '#717185',
                                fontSize: 10,
                                lineHeight: 1.35,
                            }}
                        >
                            {option.description}
                        </small>
                    </span>
                </button>
            ))}
        </div>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function VideoPlayer({
    url,
    title,
    caption,
    posterUrl,
    aspectRatio,
    autoplay,
    controls,
}: {
    url: string;
    title: string;
    caption: string;
    posterUrl: string;
    aspectRatio: VideoRatio;
    autoplay: boolean;
    controls: boolean;
}) {
    const source = resolveVideoSource(url, autoplay, controls);
    return (
        <figure style={{ ...card(), margin: 0, overflow: 'hidden', padding: 10 }}>
            <div
                style={{
                    position: 'relative',
                    aspectRatio,
                    overflow: 'hidden',
                    borderRadius: 'calc(var(--checkout-radius) - 6px)',
                    background: '#11131c',
                }}
            >
                {source?.kind === 'embed' && (
                    <iframe
                        title={title || 'Vídeo'}
                        src={source.url}
                        allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            border: 0,
                        }}
                    />
                )}
                {source?.kind === 'direct' && (
                    <video
                        title={title || 'Vídeo'}
                        src={source.url}
                        poster={safeHttpsUrl(posterUrl) ? posterUrl : undefined}
                        autoPlay={autoplay}
                        muted={autoplay}
                        controls={controls}
                        playsInline
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            background: '#08090d',
                        }}
                    />
                )}
                {!source && (
                    <div
                        style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'grid',
                            placeItems: 'center',
                            color: '#fff',
                            textAlign: 'center',
                            background:
                                'radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--checkout-accent) 32%, #171923), #0d0e14 72%)',
                        }}
                    >
                        <div>
                            <span
                                style={{
                                    display: 'grid',
                                    width: 64,
                                    height: 64,
                                    margin: '0 auto',
                                    placeItems: 'center',
                                    border: '1px solid rgb(255 255 255 / 24%)',
                                    borderRadius: '50%',
                                    background: 'var(--checkout-accent)',
                                    boxShadow:
                                        '0 14px 34px color-mix(in srgb, var(--checkout-accent) 38%, transparent)',
                                    fontSize: 24,
                                }}
                            >
                                ▶
                            </span>
                            <strong style={{ display: 'block', marginTop: 16, fontSize: 15 }}>
                                Adicione seu vídeo
                            </strong>
                            <small style={{ display: 'block', marginTop: 5, opacity: 0.62 }}>
                                YouTube, Vimeo ou arquivo HTTPS
                            </small>
                        </div>
                    </div>
                )}
            </div>
            {caption && (
                <figcaption
                    style={{
                        padding: '12px 8px 4px',
                        textAlign: 'center',
                        fontSize: 13,
                        lineHeight: 1.5,
                        opacity: 0.65,
                    }}
                >
                    {caption}
                </figcaption>
            )}
        </figure>
    );
}

function resolveVideoSource(
    value: string,
    autoplay: boolean,
    controls: boolean,
): { kind: 'embed' | 'direct'; url: string } | null {
    try {
        const url = new URL(value);
        if (url.protocol !== 'https:') return null;
        const host = url.hostname.replace(/^www\./, '');
        let id = '';
        if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] ?? '';
        if (host === 'youtube.com' || host === 'm.youtube.com')
            id =
                url.searchParams.get('v') ??
                url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] ??
                '';
        if (/^[\w-]{6,20}$/.test(id))
            return {
                kind: 'embed',
                url: `https://www.youtube-nocookie.com/embed/${id}?autoplay=${autoplay ? 1 : 0}&controls=${controls ? 1 : 0}&rel=0`,
            };
        if (host === 'vimeo.com' || host === 'player.vimeo.com') {
            const vimeoId = url.pathname
                .split('/')
                .filter(Boolean)
                .findLast((part) => /^\d+$/.test(part));
            if (vimeoId)
                return {
                    kind: 'embed',
                    url: `https://player.vimeo.com/video/${vimeoId}?autoplay=${autoplay ? 1 : 0}&controls=${controls ? 1 : 0}`,
                };
        }
        return { kind: 'direct', url: url.toString() };
    } catch {
        return null;
    }
}

function CustomerFormPreview({
    layout,
    title,
    description,
    showPhone,
    showDocument,
}: BuilderProps['checkout_form']) {
    const [values, setValues] = useState({ name: '', email: '', phone: '', document: '' });
    return (
        <CheckoutCustomerForm
            layout={layout}
            title={title}
            description={description}
            showPhone={showPhone}
            showDocument={showDocument}
            values={values}
            onChange={(field, value) => setValues((current) => ({ ...current, [field]: value }))}
        />
    );
}

function PaymentMethodsPreview({
    layout,
    title,
    description,
    showCard,
    showPix,
    showBoleto,
    showWallets,
}: BuilderProps['payment_methods']) {
    const selection = useContext(BuilderPaymentSelectionContext);
    const [localSelected, setLocalSelected] = useState<string>();
    const options = [
        ...(showCard
            ? [
                  {
                      id: 'card',
                      kind: 'card' as const,
                      title: 'Cartão de crédito',
                      description: 'Pague com segurança e parcele sua compra',
                  },
              ]
            : []),
        ...(showPix
            ? [
                  {
                      id: 'pix',
                      kind: 'pix' as const,
                      title: 'Pix',
                      description: 'Aprovação imediata e pagamento por QR Code',
                  },
              ]
            : []),
        ...(showBoleto
            ? [
                  {
                      id: 'boleto',
                      kind: 'boleto' as const,
                      title: 'Boleto bancário',
                      description: 'Compensação em até 3 dias úteis',
                  },
              ]
            : []),
    ];
    const selectedId = selection ? selection.selected : localSelected;
    const effectiveSelectedId = options.some((option) => option.id === selectedId)
        ? selectedId
        : options[0]?.id;
    const select = selection?.select;
    // Mantém a seleção compartilhada coerente quando um método é desligado no painel.
    useEffect(() => {
        if (select && effectiveSelectedId !== selectedId) select(effectiveSelectedId);
    }, [select, effectiveSelectedId, selectedId]);
    return (
        <div>
            <CheckoutPaymentMethods
                layout={layout}
                title={title}
                description={description}
                options={options}
                selectedId={effectiveSelectedId}
                onSelect={(id) => (select ? select(id) : setLocalSelected(id))}
                detail={
                    effectiveSelectedId === 'card' ? (
                        <CheckoutCardPayment
                            embedded
                            secureElement={<CardPaymentFields compact showInstallments />}
                        />
                    ) : effectiveSelectedId === 'pix' ? (
                        <CheckoutPaymentMethodNotice kind="pix" />
                    ) : effectiveSelectedId === 'boleto' ? (
                        <CheckoutPaymentMethodNotice kind="boleto" />
                    ) : undefined
                }
                wallets={
                    showWallets
                        ? [
                              { id: 'applepay', brand: 'applepay' },
                              { id: 'googlepay', brand: 'googlepay' },
                          ]
                        : []
                }
            />
        </div>
    );
}

function VideoBuilderPreview(props: BuilderProps['video']) {
    const follow = useBuilderFollow();
    // O canvas de edição é estático: autoplay dentro do Puck reiniciava a cada remontagem
    // do bloco e desviava a atenção. O comportamento real continua disponível em Testar.
    const editing = !follow;
    const navigation = readNavigation(props.ctaAction, props.ctaPageId);
    return (
        <CheckoutVideo
            url={props.url}
            title={props.title}
            caption={props.caption}
            posterUrl={props.posterUrl}
            format={props.format ?? 'landscape'}
            autoplay={props.autoplay ?? true}
            controls={props.controls ?? false}
            resume={props.resume ?? true}
            preview={editing}
            cta={
                props.ctaEnabled
                    ? {
                          label: props.ctaLabel,
                          sublabel: props.ctaSublabel,
                          reveal: props.ctaReveal,
                          seconds: props.ctaSeconds,
                          onClick:
                              follow && props.ctaAction !== 'none'
                                  ? () => follow(navigation)
                                  : undefined,
                      }
                    : undefined
            }
            onEnded={
                props.endAction === 'next' && follow
                    ? () =>
                          follow(
                              props.endPageId
                                  ? { kind: 'page', pageId: props.endPageId }
                                  : { kind: 'next' },
                          )
                    : undefined
            }
        />
    );
}

function ActionButtonBuilderPreview(props: BuilderProps['cta_button']) {
    const follow = useBuilderFollow();
    const navigation = readNavigation(props.action, props.pageId);
    return (
        <CheckoutActionButton
            label={props.label}
            sublabel={props.sublabel}
            alignment={props.alignment}
            variant={props.variant}
            delaySeconds={props.delaySeconds}
            preview
            onClick={follow && props.action !== 'none' ? () => follow(navigation) : undefined}
        />
    );
}

/** Resumo com o produto real deste checkout (nome e preço), não um texto de exemplo. */
function ProductSummaryPreview({
    id,
    layout,
    title,
    description,
    buttonLabel,
    imageUrl,
    badge,
    recurringLabel,
    mobileOnly,
}: BuilderProps['product_summary'] & { id?: string }) {
    const isStatic = useContext(CheckoutBuilderStaticContext);
    const products = useContext(CheckoutBuilderProductsContext);
    const method = useContext(BuilderPaymentSelectionContext)?.selected;
    const navigate = useBuilderTestNavigation();
    const main = useBuilderMainPrice(products);
    const price = main ? formatMinor(main.amountMinor, main.currency) : 'R$ 97,00';
    const product = {
        name: main?.productName ?? 'Seu produto',
        description: main?.priceName,
        quantity: 'Qtd: 1',
        imageUrl,
        imageAlt: main?.productName ?? 'Produto',
        badge,
        price,
        recurringLabel,
    };
    // `product-header` é um bloco informativo do sistema. Checkouts antigos podem ter
    // persistido outro layout; o id preserva a semântica e impede um segundo CTA.
    if (id === 'product-header' || layout === 'header')
        return (
            <CheckoutOrderHeader
                product={{ ...product, badge: undefined }}
                mobileOnly={mobileOnly !== false}
                editing={!isStatic}
            />
        );
    return (
        <CheckoutCartSummary
            layout={layout ?? 'card'}
            title={title}
            description={description}
            product={product}
            lines={[{ label: 'Subtotal', value: price }]}
            total={price}
            buttonLabel={submitLabel(buttonLabel, method)}
            onSubmit={() =>
                navigate?.(method === 'pix' ? 'pix' : method === 'boleto' ? 'boleto' : 'success')
            }
        />
    );
}

function submitLabel(configured: string | undefined, method?: string) {
    if (configured && configured !== 'Finalizar compra') return configured;
    if (method === 'pix') return 'Pagar com Pix';
    if (method === 'boleto') return 'Gerar boleto';
    return 'Finalizar compra';
}

const samplePixCode =
    '00020126580014br.gov.bcb.pix0136123e4567-e89b-12d3-a456-4266141740005204000053039865406097.005802BR5913LOJA EXEMPLO6009SAO PAULO62070503***6304B14F';

function PendingPaymentPreview({ kind }: { kind: 'pix' | 'boleto' }) {
    const products = useContext(CheckoutBuilderProductsContext);
    const navigate = useBuilderTestNavigation();
    const main = useBuilderMainPrice(products);
    return (
        <div key={kind} style={{ display: 'grid', placeItems: 'center', padding: '32px 0 56px' }}>
            <div style={{ width: '100%', maxWidth: 520 }}>
                <CheckoutPendingPayment
                    kind={kind}
                    amount={main ? formatMinor(main.amountMinor, main.currency) : 'R$ 97,00'}
                    productName={main?.productName ?? 'Seu produto'}
                    code={
                        kind === 'pix'
                            ? samplePixCode
                            : '23793.38128 60000.000003 00000.000400 1 99990000009700'
                    }
                    expiresLabel={kind === 'pix' ? '30:00' : '3 dias'}
                    email="maria@exemplo.com"
                    onCheckStatus={() => navigate?.('success')}
                    action={
                        kind === 'boleto' ? (
                            <button
                                type="button"
                                data-checkout-button-secondary
                                style={{
                                    display: 'inline-flex',
                                    minHeight: 44,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    border: '1px solid var(--checkout-control-border)',
                                    borderRadius: 'var(--checkout-control-radius)',
                                    background: 'var(--checkout-surface)',
                                    color: 'var(--checkout-text)',
                                    font: 'inherit',
                                    fontWeight: 600,
                                }}
                            >
                                Baixar boleto em PDF
                            </button>
                        ) : undefined
                    }
                />
            </div>
        </div>
    );
}

function PaymentStatusPreview({ props }: { props: BuilderProps['payment_status'] }) {
    const pageKind = useContext(CheckoutBuilderPreviewContext)?.pageKind ?? 'success';
    const products = useContext(CheckoutBuilderProductsContext);
    const method = useContext(BuilderPaymentSelectionContext)?.selected;
    const navigate = useBuilderTestNavigation();
    const main = useBuilderMainPrice(products);
    if (pageKind === 'pix' || pageKind === 'boleto')
        return <PendingPaymentPreview kind={pageKind} />;
    const sample = {
        name: 'Maria Souza',
        email: 'maria@exemplo.com',
        product: main?.productName ?? 'Seu produto',
    };
    const details = [
        { label: 'Produto', value: sample.product },
        ...(main ? [{ label: 'Total', value: formatMinor(main.amountMinor, main.currency) }] : []),
        {
            label: 'Pagamento',
            value:
                method === 'pix'
                    ? 'Pix'
                    : method === 'boleto'
                      ? 'Boleto bancário'
                      : 'Cartão de crédito',
        },
    ];
    const status = pageKind === 'failure' ? 'failed' : 'approved';
    const defaults = paymentStatusDefaults[pageKind === 'failure' ? 'failure' : 'success'];
    const screen = { ...defaults, ...props };
    const screenText = (key: 'title' | 'message' | 'footnote' | 'buttonLabel' | 'buttonUrl') => {
        const value = screen[key];
        if (typeof value === 'string' || typeof value === 'number') return String(value);
        const fallback = defaults[key];
        return typeof fallback === 'string' || typeof fallback === 'number' ? String(fallback) : '';
    };
    const buttonLabel = screenText('buttonLabel').trim();
    const buttonUrl = screenText('buttonUrl');
    const testAction = !navigate
        ? undefined
        : status === 'failed'
          ? () => navigate('checkout')
          : buttonUrl && safeHttpsUrl(buttonUrl)
            ? () => window.open(buttonUrl, '_blank', 'noopener,noreferrer')
            : undefined;
    return (
        <div key={status} style={{ display: 'grid', placeItems: 'center', padding: '48px 0 64px' }}>
            <div style={{ width: '100%', maxWidth: 480 }}>
                <CheckoutPaymentResult
                    status={status}
                    title={fillResultText(screenText('title'), sample)}
                    description={fillResultText(screenText('message'), sample)}
                    details={details}
                    footnote={
                        status === 'approved'
                            ? fillResultText(screenText('footnote'), sample)
                            : undefined
                    }
                    action={
                        buttonLabel ? (
                            <button
                                type="button"
                                data-checkout-button-primary
                                onClick={testAction}
                                style={{
                                    display: 'flex',
                                    width: '100%',
                                    minHeight: 50,
                                    padding: '0 22px',
                                    fontSize: 15,
                                    cursor: 'pointer',
                                }}
                            >
                                {buttonLabel}
                            </button>
                        ) : undefined
                    }
                />
            </div>
        </div>
    );
}

function CardPaymentFields({
    compact = false,
    showInstallments,
}: {
    compact?: boolean;
    showInstallments: boolean;
}) {
    return (
        <div style={{ display: 'grid', gap: compact ? 12 : 16 }}>
            <CheckoutInput
                required
                label="Número do cartão *"
                name="cardNumber"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="0000 0000 0000 0000"
            />
            <CheckoutInput
                required
                label="Nome impresso no cartão *"
                name="cardName"
                autoComplete="cc-name"
                placeholder="Como está no cartão"
            />
            <div
                data-checkout-keep-columns
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                    gap: compact ? 10 : 14,
                }}
            >
                <CheckoutInput
                    required
                    label="Validade *"
                    name="cardExpiry"
                    autoComplete="cc-exp"
                    placeholder="MM/AA"
                />
                <CheckoutInput
                    required
                    label="CVV *"
                    name="cardCvv"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    placeholder="123"
                />
                {showInstallments && (
                    <label style={inputLabel()}>
                        <span>Parcelas</span>
                        <select name="installments" defaultValue="1" style={inputControl()}>
                            <option value="1">1x sem juros</option>
                            <option value="2">2x sem juros</option>
                            <option value="3">3x sem juros</option>
                        </select>
                    </label>
                )}
            </div>
        </div>
    );
}

const heroLayouts: { value: Exclude<HeroLayout, 'choose'>; name: string; description: string }[] = [
    { value: 'centered', name: 'Centralizado', description: 'Título em destaque e CTA central.' },
    { value: 'split', name: 'Dividido', description: 'Conteúdo de um lado e imagem do outro.' },
    { value: 'compact', name: 'Compacto', description: 'Mensagem curta com CTA lateral.' },
    {
        value: 'media-card',
        name: 'Imagem em card',
        description: 'Imagem ampla com conteúdo sobreposto.',
    },
    {
        value: 'editorial',
        name: 'Editorial',
        description: 'Título forte, texto e imagem lateral menor.',
    },
];

function HeroLayoutPicker({
    value,
    onChange,
}: {
    value: HeroLayout;
    onChange: (value: HeroLayout) => void;
}) {
    const selected = value ?? 'choose';
    return (
        <div className="checkout-hero-layout-picker">
            {heroLayouts.map((layout) => (
                <button
                    key={layout.value}
                    type="button"
                    className="checkout-hero-layout-option"
                    data-selected={selected === layout.value}
                    aria-pressed={selected === layout.value}
                    onClick={() => onChange(layout.value)}
                >
                    <span className="checkout-hero-layout-preview" data-layout={layout.value}>
                        <span />
                    </span>
                    <span>
                        <strong style={{ display: 'block', fontSize: 12 }}>{layout.name}</strong>
                        <small
                            style={{
                                display: 'block',
                                marginTop: 3,
                                color: '#717185',
                                fontSize: 10,
                                lineHeight: 1.35,
                            }}
                        >
                            {layout.description}
                        </small>
                    </span>
                </button>
            ))}
        </div>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function HeroSection({
    layout,
    eyebrow,
    title,
    description,
    buttonLabel,
    imageUrl,
}: {
    layout: HeroLayout;
    eyebrow: string;
    title: string;
    description: string;
    buttonLabel: string;
    imageUrl: string;
}) {
    const content = (
        <>
            <p style={heroEyebrow()}>{eyebrow}</p>
            <h1
                style={{
                    margin: '14px 0 0',
                    fontSize: 'clamp(34px, 5vw, 62px)',
                    lineHeight: 1.04,
                    letterSpacing: '-.045em',
                }}
            >
                {title}
            </h1>
            <p
                style={{
                    margin: '18px 0 0',
                    maxWidth: 680,
                    fontSize: 17,
                    lineHeight: 1.7,
                    opacity: 0.72,
                }}
            >
                {description}
            </p>
        </>
    );

    if (layout === 'choose') {
        return (
            <section
                style={{
                    ...card(),
                    display: 'grid',
                    minHeight: 220,
                    placeItems: 'center',
                    border: '1.5px dashed color-mix(in srgb, var(--checkout-accent) 42%, var(--checkout-border))',
                    padding: 32,
                    textAlign: 'center',
                }}
            >
                <div>
                    <span
                        style={{
                            display: 'grid',
                            width: 44,
                            height: 44,
                            margin: '0 auto',
                            placeItems: 'center',
                            borderRadius: 13,
                            background:
                                'color-mix(in srgb, var(--checkout-accent) 12%, var(--checkout-surface))',
                            color: 'var(--checkout-accent)',
                            fontSize: 20,
                        }}
                    >
                        ▤
                    </span>
                    <strong style={{ display: 'block', marginTop: 14, fontSize: 18 }}>
                        Escolha um template de apresentação
                    </strong>
                    <span style={{ display: 'block', marginTop: 6, fontSize: 13, opacity: 0.64 }}>
                        Use o primeiro campo do painel lateral para começar.
                    </span>
                </div>
            </section>
        );
    }

    if (layout === 'split') {
        return (
            <section
                style={{
                    ...card(),
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                    alignItems: 'stretch',
                    overflow: 'hidden',
                }}
            >
                <div style={{ alignSelf: 'center', padding: 'clamp(34px, 6vw, 68px)' }}>
                    {content}
                    <Button
                        type="button"
                        className="checkout-primary-button"
                        style={primaryButton()}
                    >
                        {buttonLabel}
                    </Button>
                </div>
                <div
                    role={safeHttpsUrl(imageUrl) ? 'img' : undefined}
                    aria-label={safeHttpsUrl(imageUrl) ? 'Imagem da apresentação' : undefined}
                    style={{
                        minHeight: 'clamp(220px, 48vw, 360px)',
                        margin: 18,
                        overflow: 'hidden',
                        borderRadius: 'calc(var(--checkout-radius) - 4px)',
                        background: safeHttpsUrl(imageUrl)
                            ? `url(${JSON.stringify(imageUrl)}) center / cover no-repeat`
                            : 'radial-gradient(circle at 70% 22%, color-mix(in srgb, var(--checkout-accent) 48%, transparent), transparent 32%), linear-gradient(145deg, color-mix(in srgb, var(--checkout-accent) 16%, var(--checkout-muted)), var(--checkout-muted))',
                    }}
                />
            </section>
        );
    }

    if (layout === 'compact') {
        return (
            <section
                style={{
                    ...card(),
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 24,
                    overflow: 'hidden',
                    padding: 'clamp(28px, 5vw, 48px)',
                }}
            >
                <div style={{ minWidth: 'min(100%, 320px)', flex: '1 1 560px' }}>
                    <p style={heroEyebrow()}>{eyebrow}</p>
                    <h1
                        style={{
                            margin: '10px 0 0',
                            fontSize: 'clamp(28px, 4vw, 44px)',
                            lineHeight: 1.08,
                            letterSpacing: '-.04em',
                        }}
                    >
                        {title}
                    </h1>
                    <p
                        style={{
                            margin: '13px 0 0',
                            maxWidth: 720,
                            fontSize: 15,
                            lineHeight: 1.65,
                            opacity: 0.7,
                        }}
                    >
                        {description}
                    </p>
                </div>
                <Button
                    type="button"
                    className="checkout-primary-button"
                    style={{ ...primaryButton(), flex: '0 0 auto', marginTop: 0 }}
                >
                    {buttonLabel}
                </Button>
            </section>
        );
    }

    if (layout === 'media-card') {
        return (
            <section
                style={{
                    ...card(),
                    position: 'relative',
                    minHeight: 'clamp(360px, 78vw, 520px)',
                    overflow: 'hidden',
                    display: 'grid',
                    alignItems: 'end',
                    padding: 'clamp(20px, 4vw, 34px)',
                    background: safeHttpsUrl(imageUrl)
                        ? `linear-gradient(180deg, rgb(0 0 0 / 10%), rgb(0 0 0 / 68%)), url(${JSON.stringify(imageUrl)}) center / cover no-repeat`
                        : 'linear-gradient(135deg, color-mix(in srgb, var(--checkout-accent) 20%, var(--checkout-muted)), var(--checkout-muted))',
                    color: safeHttpsUrl(imageUrl) ? '#fff' : 'var(--checkout-text)',
                }}
            >
                <div style={{ maxWidth: 760 }}>
                    {content}
                    <Button
                        type="button"
                        className="checkout-primary-button"
                        style={primaryButton()}
                    >
                        {buttonLabel}
                    </Button>
                </div>
            </section>
        );
    }

    if (layout === 'editorial') {
        return (
            <section
                style={{
                    ...fullWidth(),
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1.2fr) minmax(220px, .8fr)',
                    gap: 'clamp(22px, 5vw, 54px)',
                    alignItems: 'center',
                    padding: 'clamp(26px, 5vw, 54px) 0',
                }}
            >
                <div>
                    {content}
                    <Button
                        type="button"
                        className="checkout-primary-button"
                        style={primaryButton()}
                    >
                        {buttonLabel}
                    </Button>
                </div>
                <div
                    role={safeHttpsUrl(imageUrl) ? 'img' : undefined}
                    aria-label={safeHttpsUrl(imageUrl) ? 'Imagem da apresentacao' : undefined}
                    style={{
                        aspectRatio: '4/5',
                        borderRadius: 'var(--checkout-radius)',
                        background: safeHttpsUrl(imageUrl)
                            ? `url(${JSON.stringify(imageUrl)}) center / cover no-repeat`
                            : 'color-mix(in srgb, var(--checkout-accent) 10%, var(--checkout-muted))',
                        boxShadow: 'var(--checkout-shadow)',
                    }}
                />
            </section>
        );
    }

    return (
        <section
            style={{
                ...card(),
                position: 'relative',
                overflow: 'hidden',
                padding: 'clamp(36px, 7vw, 88px) 24px',
                textAlign: 'center',
            }}
        >
            <div
                style={{
                    position: 'absolute',
                    width: 280,
                    height: 280,
                    borderRadius: 999,
                    background: 'var(--checkout-accent)',
                    opacity: 0.1,
                    filter: 'blur(24px)',
                    right: -80,
                    top: -100,
                }}
            />
            <div style={{ position: 'relative', maxWidth: 760, margin: '0 auto' }}>
                {content}
                <Button type="button" className="checkout-primary-button" style={primaryButton()}>
                    {buttonLabel}
                </Button>
            </div>
        </section>
    );
}

const countdownLayouts: { value: CountdownLayout; name: string; description: string }[] = [
    { value: 'cards', name: 'Blocos', description: 'Unidades separadas em cartões.' },
    { value: 'banner', name: 'Faixa de destaque', description: 'Fundo colorido e alto contraste.' },
    { value: 'minimal', name: 'Minimalista', description: 'Linha compacta e elegante.' },
];

function CountdownLayoutPicker({
    value,
    onChange,
}: {
    value: CountdownLayout;
    onChange: (value: CountdownLayout) => void;
}) {
    return (
        <div className="checkout-hero-layout-picker">
            {countdownLayouts.map((layout) => (
                <button
                    key={layout.value}
                    type="button"
                    className="checkout-hero-layout-option"
                    data-selected={(value ?? 'cards') === layout.value}
                    aria-pressed={(value ?? 'cards') === layout.value}
                    onClick={() => onChange(layout.value)}
                >
                    <CountdownTemplatePreview layout={layout.value} />
                    <span>
                        <strong style={{ display: 'block', fontSize: 12 }}>{layout.name}</strong>
                        <small
                            style={{
                                display: 'block',
                                marginTop: 3,
                                color: '#717185',
                                fontSize: 10,
                                lineHeight: 1.35,
                            }}
                        >
                            {layout.description}
                        </small>
                    </span>
                </button>
            ))}
        </div>
    );
}

function CountdownTemplatePreview({ layout }: { layout: CountdownLayout }) {
    if (layout === 'banner') {
        return (
            <span
                style={{
                    display: 'grid',
                    height: 54,
                    gridTemplateColumns: '1fr repeat(3, 12px)',
                    alignItems: 'center',
                    gap: 4,
                    borderRadius: 8,
                    background: 'var(--brand)',
                    padding: 7,
                }}
            >
                <i
                    style={{
                        width: 28,
                        height: 4,
                        borderRadius: 9,
                        background: 'white',
                        opacity: 0.8,
                    }}
                />
                {[1, 2, 3].map((item) => (
                    <i
                        key={item}
                        style={{ height: 20, borderRadius: 3, background: 'white', opacity: 0.9 }}
                    />
                ))}
            </span>
        );
    }
    if (layout === 'minimal') {
        return (
            <span
                style={{
                    display: 'flex',
                    height: 54,
                    alignItems: 'center',
                    gap: 5,
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    background: 'var(--control-bg)',
                    padding: 7,
                }}
            >
                <i
                    style={{ width: 13, height: 13, borderRadius: 99, background: 'var(--brand)' }}
                />
                <i
                    style={{
                        width: 24,
                        height: 4,
                        borderRadius: 9,
                        background: 'color-mix(in srgb, var(--brand) 24%, var(--border))',
                    }}
                />
                <i
                    style={{
                        width: 25,
                        height: 8,
                        marginLeft: 'auto',
                        borderRadius: 4,
                        background: 'var(--brand)',
                    }}
                />
            </span>
        );
    }
    return (
        <span
            style={{
                display: 'grid',
                height: 54,
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 3,
                border: '1px solid var(--border)',
                borderRadius: 8,
                background: 'color-mix(in srgb, var(--brand-soft) 72%, var(--surface))',
                padding: 7,
            }}
        >
            {[1, 2, 3, 4].map((item) => (
                <i
                    key={item}
                    style={{
                        borderRadius: 4,
                        background: '#ddd8ff',
                        boxShadow: 'inset 0 -5px 0 rgb(117 102 234 / 22%)',
                    }}
                />
            ))}
        </span>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function CountdownSection({
    layout,
    title,
    deadline,
}: {
    layout: CountdownLayout;
    title: string;
    deadline: string;
}) {
    const [remaining, setRemaining] = useState<CountdownTime>({
        valid: true,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
    });

    useEffect(() => {
        const update = () => setRemaining(countdownTime(deadline));
        update();
        const interval = window.setInterval(update, 1000);
        return () => window.clearInterval(interval);
    }, [deadline]);

    if (!remaining.valid) {
        return (
            <section style={{ ...card(), padding: 28, textAlign: 'center' }}>
                <strong>{title}</strong>
                <p style={{ margin: '8px 0 0', color: 'var(--checkout-accent)', fontSize: 14 }}>
                    Defina uma data válida.
                </p>
            </section>
        );
    }

    const units = [
        { value: remaining.days, label: 'Dias' },
        { value: remaining.hours, label: 'Horas' },
        { value: remaining.minutes, label: 'Min' },
        { value: remaining.seconds, label: 'Seg' },
    ];

    if (layout === 'banner') {
        return (
            <section
                style={{
                    ...fullWidth(),
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 22,
                    overflow: 'hidden',
                    borderRadius: 'var(--checkout-radius)',
                    background:
                        'linear-gradient(135deg, var(--checkout-accent), color-mix(in srgb, var(--checkout-accent) 72%, #17152d))',
                    boxShadow: 'var(--checkout-shadow)',
                    color: '#fff',
                    padding: 'clamp(24px, 4vw, 38px)',
                }}
            >
                <div>
                    <span
                        style={{
                            display: 'block',
                            fontSize: 11,
                            fontWeight: 800,
                            letterSpacing: '.12em',
                            textTransform: 'uppercase',
                            opacity: 0.72,
                        }}
                    >
                        Oferta por tempo limitado
                    </span>
                    <h2
                        style={{
                            margin: '7px 0 0',
                            fontSize: 'clamp(20px, 3vw, 30px)',
                            letterSpacing: '-.03em',
                        }}
                    >
                        {title}
                    </h2>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {units.map((unit) => (
                        <TimeUnit key={unit.label} {...unit} inverted />
                    ))}
                </div>
            </section>
        );
    }

    if (layout === 'minimal') {
        return (
            <section
                style={{
                    ...card(),
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 18,
                    padding: 22,
                }}
            >
                <span
                    style={{
                        display: 'grid',
                        width: 44,
                        height: 44,
                        flex: '0 0 44px',
                        placeItems: 'center',
                        borderRadius: 999,
                        background:
                            'color-mix(in srgb, var(--checkout-accent) 12%, var(--checkout-surface))',
                        color: 'var(--checkout-accent)',
                        fontSize: 20,
                    }}
                >
                    ◷
                </span>
                <div style={{ minWidth: 180, flex: '1 1 280px' }}>
                    <h2 style={{ margin: 0, fontSize: 17, letterSpacing: '-.02em' }}>{title}</h2>
                    <span style={{ display: 'block', marginTop: 4, fontSize: 12, opacity: 0.58 }}>
                        {formatDeadline(deadline)}
                    </span>
                </div>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 7,
                        color: 'var(--checkout-accent)',
                        fontVariantNumeric: 'tabular-nums',
                        fontWeight: 850,
                    }}
                >
                    {units.map((unit, index) => (
                        <span key={unit.label} style={{ display: 'contents' }}>
                            <span style={{ fontSize: 20 }}>
                                {twoDigits(unit.value)}
                                <small
                                    style={{
                                        marginLeft: 2,
                                        fontSize: 9,
                                        textTransform: 'uppercase',
                                        opacity: 0.62,
                                    }}
                                >
                                    {unit.label.slice(0, 1)}
                                </small>
                            </span>
                            {index < units.length - 1 && <span style={{ opacity: 0.35 }}>:</span>}
                        </span>
                    ))}
                </div>
            </section>
        );
    }

    return (
        <section style={{ ...card(), padding: 'clamp(26px, 5vw, 42px)', textAlign: 'center' }}>
            <span
                style={{
                    color: 'var(--checkout-accent)',
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: '.12em',
                    textTransform: 'uppercase',
                }}
            >
                Não deixe para depois
            </span>
            <h2
                style={{
                    margin: '8px 0 0',
                    fontSize: 'clamp(21px, 3vw, 30px)',
                    letterSpacing: '-.03em',
                }}
            >
                {title}
            </h2>
            <div
                style={{
                    display: 'grid',
                    maxWidth: 620,
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: 10,
                    margin: '24px auto 0',
                }}
            >
                {units.map((unit) => (
                    <TimeUnit key={unit.label} {...unit} />
                ))}
            </div>
            <span style={{ display: 'block', marginTop: 16, fontSize: 11, opacity: 0.5 }}>
                {formatDeadline(deadline)}
            </span>
        </section>
    );
}

function TimeUnit({
    value,
    label,
    inverted = false,
}: {
    value: number;
    label: string;
    inverted?: boolean;
}) {
    return (
        <span
            style={{
                display: 'grid',
                minWidth: 62,
                border: inverted
                    ? '1px solid rgb(255 255 255 / 24%)'
                    : '1px solid var(--checkout-border)',
                borderRadius: 12,
                background: inverted ? 'rgb(255 255 255 / 12%)' : 'var(--checkout-muted)',
                padding: '12px 9px',
                textAlign: 'center',
                backdropFilter: inverted ? 'blur(8px)' : undefined,
            }}
        >
            <strong style={{ fontSize: 23, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                {twoDigits(value)}
            </strong>
            <small
                style={{
                    marginTop: 6,
                    fontSize: 9,
                    fontWeight: 750,
                    letterSpacing: '.08em',
                    textTransform: 'uppercase',
                    opacity: 0.6,
                }}
            >
                {label}
            </small>
        </span>
    );
}

type CountdownTime = {
    valid: boolean;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
};

function countdownTime(deadline: string): CountdownTime {
    const end = new Date(deadline).getTime();
    if (!Number.isFinite(end)) return { valid: false, days: 0, hours: 0, minutes: 0, seconds: 0 };
    const total = Math.max(0, Math.floor((end - Date.now()) / 1000));
    return {
        valid: true,
        days: Math.floor(total / 86400),
        hours: Math.floor((total % 86400) / 3600),
        minutes: Math.floor((total % 3600) / 60),
        seconds: total % 60,
    };
}

function twoDigits(value: number) {
    return String(value).padStart(2, '0');
}

type Palette = { background: string; surface: string; text: string; muted: string; border: string };

const palettes: Record<GrayTone, { light: Palette; dark: Palette }> = {
    neutral: {
        light: {
            background: '#f7f7fb',
            surface: '#ffffff',
            text: '#202235',
            muted: '#f4f4f8',
            border: '#e4e4ec',
        },
        dark: {
            background: '#111318',
            surface: '#1b1e25',
            text: '#f5f7fa',
            muted: '#252932',
            border: '#343945',
        },
    },
    gray: {
        light: {
            background: '#f3f4f6',
            surface: '#ffffff',
            text: '#1f2937',
            muted: '#f3f4f6',
            border: '#dfe2e7',
        },
        dark: {
            background: '#111827',
            surface: '#1f2937',
            text: '#f9fafb',
            muted: '#293548',
            border: '#374151',
        },
    },
    zinc: {
        light: {
            background: '#f4f4f5',
            surface: '#ffffff',
            text: '#27272a',
            muted: '#f4f4f5',
            border: '#e4e4e7',
        },
        dark: {
            background: '#18181b',
            surface: '#27272a',
            text: '#fafafa',
            muted: '#303034',
            border: '#3f3f46',
        },
    },
    slate: {
        light: {
            background: '#f1f5f9',
            surface: '#ffffff',
            text: '#1e293b',
            muted: '#f1f5f9',
            border: '#dbe3ec',
        },
        dark: {
            background: '#0f172a',
            surface: '#1e293b',
            text: '#f8fafc',
            muted: '#27364a',
            border: '#334155',
        },
    },
};

function resolvePalette(theme: BuilderRootProps) {
    const tone = palettes[theme.grayTone] ?? palettes.neutral;
    if (theme.themeMode === 'system') return systemPalette(tone.light, tone.dark);
    const preset = theme.themeMode === 'dark' ? tone.dark : tone.light;
    if (theme.themeMode === 'light' && theme.grayTone === 'neutral') {
        return {
            ...preset,
            background: safeColor(theme.backgroundColor, preset.background),
            surface: safeColor(theme.surfaceColor, preset.surface),
            text: safeColor(theme.textColor, preset.text),
        };
    }
    return preset;
}

function systemPalette(light: Palette, dark: Palette): Palette {
    return {
        background: `light-dark(${light.background}, ${dark.background})`,
        surface: `light-dark(${light.surface}, ${dark.surface})`,
        text: `light-dark(${light.text}, ${dark.text})`,
        muted: `light-dark(${light.muted}, ${dark.muted})`,
        border: `light-dark(${light.border}, ${dark.border})`,
    };
}

function variables(theme: BuilderRootProps) {
    const shared = checkoutThemeVariables(theme, theme);
    return {
        ...shared,
        '--checkout-muted': shared['--checkout-muted-bg'],
    } as React.CSSProperties;
}

function fontStack(font: FontPreset) {
    return checkoutFontStack(font);
}

function fullWidth(): React.CSSProperties {
    return { width: '100%', minWidth: 0, boxSizing: 'border-box' };
}

function card(): React.CSSProperties {
    return {
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        background: 'var(--checkout-card-bg)',
        border: 'var(--checkout-card-border-width) solid var(--checkout-card-border)',
        borderRadius: 'var(--checkout-radius)',
        boxShadow: 'var(--checkout-card-shadow)',
        color: 'var(--checkout-text)',
    };
}

function checkoutCard(): React.CSSProperties {
    return {
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        background: 'var(--checkout-group-bg)',
        border: 'var(--checkout-group-border-width) solid var(--checkout-group-border)',
        borderRadius: 'var(--checkout-radius)',
        boxShadow: 'var(--checkout-group-shadow)',
        color: 'var(--checkout-text)',
    };
}

function heading(): React.CSSProperties {
    return {
        margin: 0,
        fontSize: 'clamp(26px, 4vw, 40px)',
        fontWeight: 'var(--checkout-heading-weight)' as React.CSSProperties['fontWeight'],
        lineHeight: 1.15,
        letterSpacing: '-.035em',
    };
}

function checkoutHeading(): React.CSSProperties {
    return {
        margin: 0,
        fontSize: 22,
        fontWeight: 'var(--checkout-heading-weight)' as React.CSSProperties['fontWeight'],
        lineHeight: 1.25,
        letterSpacing: '-.025em',
    };
}

function checkoutDescription(): React.CSSProperties {
    return { margin: '8px 0 0', fontSize: 14, lineHeight: 1.65, opacity: 0.68 };
}

function checkoutTable(minWidth: number): React.CSSProperties {
    return {
        width: '100%',
        minWidth,
        borderCollapse: 'separate',
        borderSpacing: 0,
        color: 'var(--checkout-text)',
        fontSize: 13,
    };
}

function tableHeadCell(
    align: 'left' | 'center' | 'right',
    showLines: boolean,
): React.CSSProperties {
    return {
        padding: '0 12px 12px',
        borderBottom: showLines ? '1px solid var(--checkout-visual-divider)' : 0,
        color: 'var(--checkout-accent)',
        fontSize: 11,
        fontWeight: 850,
        letterSpacing: '.08em',
        textAlign: align,
        textTransform: 'uppercase',
    };
}

function tableCell(
    align: 'left' | 'center' | 'right',
    index: number,
    showLines: boolean,
): React.CSSProperties {
    return {
        padding: '14px 12px',
        borderTop: showLines && index ? '1px solid var(--checkout-visual-divider)' : 0,
        lineHeight: 1.55,
        opacity: 0.78,
        textAlign: align,
        verticalAlign: 'top',
    };
}

function tablePill(): React.CSSProperties {
    return {
        display: 'inline-flex',
        justifyContent: 'center',
        minWidth: 84,
        borderRadius: 999,
        background: 'color-mix(in srgb, var(--checkout-accent) 10%, transparent)',
        color: 'var(--checkout-accent)',
        padding: '6px 10px',
        fontSize: 11,
        fontWeight: 850,
    };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function imageWidth(size: ImageSize) {
    return { sm: 'min(100%, 360px)', md: 'min(100%, 560px)', lg: 'min(100%, 760px)', full: '100%' }[
        size
    ];
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function imageMinHeight(size: ImageSize) {
    return {
        sm: 'clamp(160px, 42vw, 220px)',
        md: 'clamp(190px, 48vw, 320px)',
        lg: 'clamp(220px, 56vw, 420px)',
        full: 'clamp(220px, 56vw, 420px)',
    }[size];
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function imageAspectRatio(ratio: ImageRatio, shape: ImageShape) {
    if (shape === 'circle' || shape === 'square') return '1/1';
    if (shape === 'pill') return '21/9';
    return ratio === 'auto' ? undefined : ratio;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function imageRadius(shape: ImageShape) {
    return {
        rectangle: '0px',
        soft: 'calc(var(--checkout-radius) - 6px)',
        square: 'calc(var(--checkout-radius) - 6px)',
        circle: '999px',
        pill: '999px',
    }[shape];
}

function heroEyebrow(): React.CSSProperties {
    return {
        margin: 0,
        color: 'var(--checkout-accent)',
        fontSize: 12,
        fontWeight: 800,
        letterSpacing: '.14em',
        textTransform: 'uppercase',
    };
}

function primaryButton(): React.CSSProperties {
    return {
        display: 'inline-flex',
        justifyContent: 'center',
        marginTop: 26,
        border: 0,
        borderRadius: 12,
        background: 'var(--checkout-accent)',
        color: 'white',
        padding: '15px 24px',
        fontSize: 15,
        fontWeight: 800,
        cursor: 'pointer',
        boxShadow: '0 10px 24px color-mix(in srgb, var(--checkout-accent) 22%, transparent)',
    };
}

function numberBadge(): React.CSSProperties {
    return {
        display: 'grid',
        width: 38,
        height: 38,
        placeItems: 'center',
        borderRadius: 999,
        background: 'color-mix(in srgb, var(--checkout-accent) 14%, white)',
        color: 'var(--checkout-accent)',
        fontWeight: 850,
    };
}

function inputControl(): React.CSSProperties {
    return {
        boxSizing: 'border-box',
        minHeight: 46,
        border: '1px solid var(--checkout-border)',
        borderRadius: 11,
        outline: 'none',
        background: 'var(--checkout-surface)',
        color: 'var(--checkout-text)',
        padding: '0 13px',
        font: 'inherit',
        fontSize: 14,
    };
}

function inputLabel(): React.CSSProperties {
    return {
        minWidth: 0,
        display: 'grid',
        gap: 7,
        color: 'var(--checkout-text)',
        fontSize: 12,
        fontWeight: 700,
    };
}

function CheckoutInput({
    label,
    ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
    return (
        <label style={inputLabel()}>
            <span>{label}</span>
            <input {...input} style={{ ...inputControl(), width: '100%' }} />
        </label>
    );
}

function ShippingOption({
    value,
    title,
    detail,
    price,
    defaultChecked = false,
}: {
    value: string;
    title: string;
    detail: string;
    price: string;
    defaultChecked?: boolean;
}) {
    return (
        <label
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                border: '1px solid var(--checkout-border)',
                borderRadius: 12,
                padding: 15,
                cursor: 'pointer',
            }}
        >
            <input
                type="radio"
                name="shippingMethod"
                value={value}
                defaultChecked={defaultChecked}
                style={{ accentColor: 'var(--checkout-accent)' }}
            />
            <span style={{ flex: 1 }}>
                <strong style={{ display: 'block', fontSize: 13 }}>{title}</strong>
                <small style={{ opacity: 0.6 }}>{detail}</small>
            </span>
            <strong style={{ fontSize: 13 }}>{price}</strong>
        </label>
    );
}

function CouponPreview({ layout, title, placeholder, buttonLabel }: BuilderProps['coupon_field']) {
    const [value, setValue] = useState('');
    const [message, setMessage] = useState('');
    return (
        <CheckoutCoupon
            layout={layout}
            title={title}
            placeholder={placeholder}
            buttonLabel={buttonLabel}
            value={value}
            message={
                message && (
                    <p style={{ fontSize: 12, color: 'var(--checkout-accent)' }}>{message}</p>
                )
            }
            onChange={(next) => {
                setValue(next);
                setMessage('');
            }}
            onApply={() => setMessage('Cupom de demonstração aplicado.')}
        />
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function FooterSection({
    layout,
    text,
    showSecurity,
}: {
    layout: FooterLayout;
    text: string;
    showSecurity: boolean;
}) {
    if (layout === 'columns')
        return (
            <footer
                style={{
                    ...card(),
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
                    gap: 18,
                    padding: 24,
                    fontSize: 12,
                    lineHeight: 1.6,
                }}
            >
                <div>
                    <strong>Astro</strong>
                    <p style={{ margin: '8px 0 0', opacity: 0.62 }}>{text}</p>
                </div>
                <div>
                    <strong>Suporte</strong>
                    <p style={{ margin: '8px 0 0', opacity: 0.62 }}>Acesso e compra protegidos.</p>
                </div>
                {showSecurity && (
                    <div>
                        <strong>Segurança</strong>
                        <p style={{ margin: '8px 0 0', opacity: 0.62 }}>
                            Ambiente protegido e pagamento criptografado.
                        </p>
                    </div>
                )}
            </footer>
        );
    if (layout === 'minimal')
        return (
            <footer
                style={{
                    ...fullWidth(),
                    borderTop:
                        'var(--checkout-card-border-width) solid var(--checkout-component-divider)',
                    padding: '18px 0',
                    textAlign: 'center',
                    fontSize: 11,
                    opacity: 0.58,
                }}
            >
                {text}
                {showSecurity ? ' · Pagamento seguro' : ''}
            </footer>
        );
    return (
        <footer
            style={{
                ...fullWidth(),
                padding: '28px 16px',
                textAlign: 'center',
                fontSize: 12,
                lineHeight: 1.6,
                opacity: 0.62,
            }}
        >
            <p style={{ margin: 0 }}>{text}</p>
            {showSecurity && (
                <p style={{ margin: '8px 0 0' }}>Ambiente protegido e pagamento criptografado</p>
            )}
        </footer>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function PlanComparisonSection({
    layout,
    title,
    plans,
}: {
    layout: PlanComparisonLayout;
    title: string;
    plans: { name: string; price: string; description: string; featured: boolean }[];
}) {
    if (layout === 'compact')
        return (
            <section style={{ ...checkoutCard(), padding: 'clamp(18px, 5vw, 28px)' }}>
                <h2 style={checkoutHeading()}>{title}</h2>
                <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
                    {plans.map((plan, index) => (
                        <div
                            key={`${plan.name}-${index}`}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'minmax(0,1fr) auto',
                                gap: 14,
                                alignItems: 'center',
                                borderTop: index
                                    ? 'var(--checkout-card-border-width) solid var(--checkout-component-divider)'
                                    : 0,
                                paddingTop: index ? 12 : 0,
                            }}
                        >
                            <span>
                                <strong>{plan.name}</strong>
                                <small style={{ display: 'block', marginTop: 3, opacity: 0.62 }}>
                                    {plan.description}
                                </small>
                            </span>
                            <strong
                                style={{
                                    color: plan.featured
                                        ? 'var(--checkout-accent)'
                                        : 'var(--checkout-text)',
                                }}
                            >
                                {plan.price}
                            </strong>
                        </div>
                    ))}
                </div>
            </section>
        );
    return (
        <section style={{ ...fullWidth(), padding: '28px 0' }}>
            <h2 style={{ ...heading(), textAlign: 'center' }}>{title}</h2>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns:
                        layout === 'columns'
                            ? `repeat(${Math.min(Math.max(plans.length, 1), 4)}, minmax(0,1fr))`
                            : 'repeat(auto-fit,minmax(min(100%,220px),1fr))',
                    gap: 14,
                    marginTop: 24,
                }}
            >
                {plans.map((plan, index) => (
                    <article
                        key={`${plan.name}-${index}`}
                        style={{
                            ...card(),
                            padding: 22,
                            borderColor: plan.featured ? 'var(--checkout-accent)' : undefined,
                            background: plan.featured
                                ? 'color-mix(in srgb,var(--checkout-accent) 7%,var(--checkout-card-bg))'
                                : undefined,
                        }}
                    >
                        {plan.featured && <span style={heroEyebrow()}>Mais escolhido</span>}
                        <h3 style={{ margin: plan.featured ? '10px 0 0' : 0, fontSize: 20 }}>
                            {plan.name}
                        </h3>
                        <strong
                            style={{
                                display: 'block',
                                marginTop: 12,
                                fontSize: 28,
                                color: 'var(--checkout-accent)',
                            }}
                        >
                            {plan.price}
                        </strong>
                        <p
                            style={{
                                margin: '10px 0 0',
                                fontSize: 13,
                                lineHeight: 1.6,
                                opacity: 0.68,
                            }}
                        >
                            {plan.description}
                        </p>
                    </article>
                ))}
            </div>
        </section>
    );
}

// Kept temporarily only as a migration reference until all table templates have visual snapshots.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function DataTableSection({
    layout,
    title,
    showLines,
    rows,
}: {
    layout: DataTableLayout;
    title: string;
    showLines: boolean;
    rows: { label: string; value: string; detail: string }[];
}) {
    if (layout === 'matrix') {
        return (
            <section style={{ ...checkoutCard(), padding: 'clamp(18px,5vw,28px)' }}>
                <h2 style={checkoutHeading()}>{title}</h2>
                <div style={{ marginTop: 18, overflowX: 'auto' }}>
                    <table style={checkoutTable(520)}>
                        <thead>
                            <tr>
                                <th style={tableHeadCell('left', showLines)}>Item</th>
                                <th style={tableHeadCell('center', showLines)}>Status</th>
                                <th style={tableHeadCell('left', showLines)}>Detalhe</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, index) => (
                                <tr key={`${row.label}-${index}`}>
                                    <td style={tableCell('left', index, showLines)}>
                                        <strong>{row.label}</strong>
                                    </td>
                                    <td style={tableCell('center', index, showLines)}>
                                        <span style={tablePill()}>{row.value}</span>
                                    </td>
                                    <td style={tableCell('left', index, showLines)}>
                                        {row.detail}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        );
    }
    if (layout === 'specs') {
        return (
            <section style={{ ...checkoutCard(), padding: 'clamp(18px,5vw,28px)' }}>
                <h2 style={checkoutHeading()}>{title}</h2>
                <div style={{ marginTop: 18, overflowX: 'auto' }}>
                    <table style={checkoutTable(460)}>
                        <tbody>
                            {rows.map((row, index) => (
                                <tr key={`${row.label}-${index}`}>
                                    <th
                                        style={{
                                            ...tableCell('left', index, showLines),
                                            width: '34%',
                                            fontWeight: 850,
                                        }}
                                    >
                                        {row.label}
                                    </th>
                                    <td
                                        style={{
                                            ...tableCell('left', index, showLines),
                                            color: 'var(--checkout-accent)',
                                            fontWeight: 850,
                                        }}
                                    >
                                        {row.value}
                                    </td>
                                    <td style={tableCell('left', index, showLines)}>
                                        {row.detail}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        );
    }
    return (
        <section style={{ ...checkoutCard(), padding: 'clamp(18px,5vw,28px)' }}>
            <h2 style={checkoutHeading()}>{title}</h2>
            <div style={{ marginTop: 18, overflowX: 'auto' }}>
                <table style={checkoutTable(520)}>
                    <thead>
                        <tr>
                            <th style={tableHeadCell('left', showLines)}>Nome</th>
                            <th style={tableHeadCell('left', showLines)}>Descrição</th>
                            <th style={tableHeadCell('right', showLines)}>Valor</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, index) => (
                            <tr key={`${row.label}-${index}`}>
                                <td style={tableCell('left', index, showLines)}>
                                    <strong>{row.label}</strong>
                                </td>
                                <td style={tableCell('left', index, showLines)}>{row.detail}</td>
                                <td
                                    style={{
                                        ...tableCell('right', index, showLines),
                                        fontWeight: 850,
                                    }}
                                >
                                    {row.value}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function StatsSection({
    layout,
    title,
    items,
}: {
    layout: StatsLayout;
    title: string;
    items: { value: string; label: string; detail: string }[];
}) {
    if (layout === 'editorial' && items.length) {
        const [first, ...rest] = items;
        return (
            <section
                style={{
                    ...card(),
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))',
                    gap: 20,
                    padding: 'clamp(22px,5vw,38px)',
                }}
            >
                <div>
                    <span style={heroEyebrow()}>Números</span>
                    <h2 style={{ ...heading(), marginTop: 10 }}>{title}</h2>
                    <strong
                        style={{
                            display: 'block',
                            marginTop: 20,
                            fontSize: 46,
                            color: 'var(--checkout-accent)',
                        }}
                    >
                        {first.value}
                    </strong>
                    <span>{first.label}</span>
                    <p style={{ margin: '6px 0 0', opacity: 0.62 }}>{first.detail}</p>
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                    {rest.map((item, index) => (
                        <StatMini key={`${item.label}-${index}`} item={item} />
                    ))}
                </div>
            </section>
        );
    }
    return (
        <section style={{ ...fullWidth(), padding: layout === 'strip' ? '12px 0' : '28px 0' }}>
            <h2
                style={{
                    ...checkoutHeading(),
                    textAlign: layout === 'strip' ? 'left' : 'center',
                    fontSize: 24,
                }}
            >
                {title}
            </h2>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,160px),1fr))',
                    gap: layout === 'strip' ? 0 : 12,
                    marginTop: 18,
                }}
            >
                {items.map((item, index) => (
                    <StatMini
                        key={`${item.label}-${index}`}
                        item={item}
                        framed={layout === 'cards'}
                    />
                ))}
            </div>
        </section>
    );
}

function StatMini({
    item,
    framed = true,
}: {
    item: { value: string; label: string; detail: string };
    framed?: boolean;
}) {
    return (
        <article
            style={{
                ...(framed ? card() : fullWidth()),
                padding: framed ? 18 : '12px 0',
                textAlign: 'center',
            }}
        >
            <strong style={{ display: 'block', fontSize: 28, color: 'var(--checkout-accent)' }}>
                {item.value}
            </strong>
            <span style={{ display: 'block', marginTop: 4, fontWeight: 800 }}>{item.label}</span>
            <small style={{ display: 'block', marginTop: 3, opacity: 0.58 }}>{item.detail}</small>
        </article>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function BeforeAfterSection({
    layout,
    title,
    beforeTitle,
    beforeText,
    afterTitle,
    afterText,
}: BuilderProps['before_after']) {
    const item = (name: string, text: string, positive: boolean) => (
        <article
            style={{
                ...card(),
                padding: 22,
                borderColor: positive ? 'var(--checkout-accent)' : undefined,
            }}
        >
            <span
                style={{
                    ...numberBadge(),
                    background: positive ? 'var(--checkout-accent)' : undefined,
                    color: positive ? '#fff' : undefined,
                }}
            >
                {positive ? '✓' : '−'}
            </span>
            <h3 style={{ margin: '16px 0 0', fontSize: 20 }}>{name}</h3>
            <p style={{ margin: '8px 0 0', lineHeight: 1.65, opacity: 0.68 }}>{text}</p>
        </article>
    );
    if (layout === 'timeline')
        return (
            <section style={{ ...checkoutCard(), padding: 'clamp(20px,5vw,34px)' }}>
                <h2 style={checkoutHeading()}>{title}</h2>
                <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
                    {item(beforeTitle, beforeText, false)}
                    {item(afterTitle, afterText, true)}
                </div>
            </section>
        );
    return (
        <section style={{ ...fullWidth(), padding: '28px 0' }}>
            <h2 style={{ ...heading(), textAlign: 'center' }}>{title}</h2>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))',
                    gap: 14,
                    marginTop: 24,
                }}
            >
                {item(beforeTitle, beforeText, false)}
                {item(afterTitle, afterText, true)}
            </div>
        </section>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function ClientLogosSection({
    layout,
    title,
    logos,
}: {
    layout: ClientLogosLayout;
    title: string;
    logos: { name: string; imageUrl: string }[];
}) {
    return (
        <section
            style={{
                ...(layout === 'strip' ? checkoutCard() : fullWidth()),
                padding: layout === 'strip' ? 20 : '28px 0',
                textAlign: 'center',
            }}
        >
            <h2 style={{ ...checkoutHeading(), fontSize: 20 }}>{title}</h2>
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns:
                        layout === 'strip'
                            ? 'repeat(auto-fit,minmax(110px,1fr))'
                            : 'repeat(auto-fit,minmax(min(100%,130px),1fr))',
                    gap: layout === 'cloud' ? 18 : 10,
                    alignItems: 'center',
                    marginTop: 18,
                }}
            >
                {logos.map((logo, index) => (
                    <div
                        key={`${logo.name}-${index}`}
                        style={{
                            ...card(),
                            display: 'grid',
                            minHeight: layout === 'cloud' && index % 2 === 0 ? 86 : 68,
                            placeItems: 'center',
                            padding: 12,
                            opacity: 0.82,
                        }}
                    >
                        {safeHttpsUrl(logo.imageUrl) ? (
                            <>
                                {/* The merchant-controlled URL is runtime data and cannot use Next's static image allowlist. */}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={logo.imageUrl}
                                    alt={logo.name}
                                    loading="lazy"
                                    decoding="async"
                                    style={{ maxHeight: 38, objectFit: 'contain' }}
                                />
                            </>
                        ) : (
                            <strong style={{ fontSize: 13 }}>{logo.name}</strong>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function FloatingCtaSection({
    layout,
    text,
    buttonLabel,
}: {
    layout: FloatingCtaLayout;
    text: string;
    buttonLabel: string;
}) {
    return (
        <section
            style={{
                ...fullWidth(),
                position: 'sticky',
                bottom: 12,
                zIndex: 5,
                display: 'flex',
                justifyContent: layout === 'pill' ? 'center' : 'stretch',
                pointerEvents: 'none',
            }}
        >
            <div
                style={{
                    ...(layout === 'card' ? card() : checkoutCard()),
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    width: layout === 'pill' ? 'auto' : '100%',
                    padding: layout === 'pill' ? '10px 10px 10px 16px' : 14,
                    borderRadius: layout === 'pill' ? 999 : 'var(--checkout-radius)',
                    pointerEvents: 'auto',
                }}
            >
                <strong style={{ fontSize: 13 }}>{text}</strong>
                <Button
                    type="button"
                    className="checkout-primary-button"
                    style={{ ...primaryButton(), marginTop: 0, padding: '11px 16px' }}
                >
                    {buttonLabel}
                </Button>
            </div>
        </section>
    );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function SpacerDividerSection({
    layout,
    size,
    label,
}: {
    layout: SpacerDividerLayout;
    size: SizePreset;
    label: string;
}) {
    const height = spacingValue(size) * 2;
    if (layout === 'space') return <div aria-hidden="true" style={{ ...fullWidth(), height }} />;
    return (
        <div
            style={{
                ...fullWidth(),
                display: 'grid',
                gridTemplateColumns: layout === 'label' ? '1fr auto 1fr' : '1fr',
                alignItems: 'center',
                gap: 12,
                minHeight: height,
            }}
        >
            <span style={{ height: 1, background: 'var(--checkout-visual-divider)' }} />
            {layout === 'label' && (
                <>
                    <span
                        style={{
                            color: 'var(--checkout-accent)',
                            fontSize: 12,
                            fontWeight: 800,
                            textTransform: 'uppercase',
                        }}
                    >
                        {label}
                    </span>
                    <span style={{ height: 1, background: 'var(--checkout-visual-divider)' }} />
                </>
            )}
        </div>
    );
}

function widthValue(size: WidthPreset) {
    return { sm: 760, md: 920, lg: 1120, xl: 1320, full: 1440 }[size] ?? 1120;
}

function spacingValue(size: SizePreset) {
    return { xs: 6, sm: 12, md: 20, lg: 28, xl: 40 }[size] ?? 20;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function slotStyle(gap: SizePreset) {
    return {
        '--checkout-component-gap': `${spacingValue(gap)}px`,
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        display: 'grid',
        alignContent: 'start',
        alignItems: 'stretch',
        gap: spacingValue(gap),
    } as React.CSSProperties;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function logoSize(size: SizePreset) {
    return { xs: 72, sm: 104, md: 144, lg: 192, xl: 256 }[size] ?? 144;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- visual migration reference
function logoRadiusValue(radius: LogoRadius) {
    return { none: 0, sm: 8, md: 16, lg: 28, full: '50%' }[radius] ?? 16;
}

function safeColor(value: string, fallback: string) {
    return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function resolveCta(
    value: unknown,
    url: string,
    newTab: boolean,
    fallbackHref: string,
    defaultAction: CtaAction = 'payment',
): { visible: boolean; native: boolean; href?: string; target?: '_self' | '_blank' } {
    const action = (typeof value === 'string' ? value : defaultAction) as CtaAction;
    if (action === 'hidden') return { visible: false, native: false };
    const destinations: Partial<Record<CtaAction, string>> = {
        payment: '#payment',
        cart: '#cart-summary',
        customer: '#customer-form',
        coupon: '#coupon',
        faq: '#faq',
        guarantee: '#guarantee',
        testimonials: '#testimonials',
        benefits: '#benefits',
        before_after: '#before_after',
        top: '#checkout-top',
    };
    const href =
        action === 'url'
            ? safeHttpsUrl(url)
                ? url
                : fallbackHref
            : (destinations[action] ?? fallbackHref);
    return {
        visible: true,
        native: false,
        href,
        target: newTab && action === 'url' ? ('_blank' as const) : ('_self' as const),
    };
}

function safeHttpsUrl(value: string) {
    try {
        return new URL(value).protocol === 'https:';
    } catch {
        return false;
    }
}

function isProtectedCheckoutForm(id: unknown) {
    return id === 'form-required' || id === 'form-initial';
}

function formatDeadline(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? 'Defina uma data válida'
        : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' }).format(date);
}

/** Benefícios do plano: um por linha no editor. */
/** Pré-visualização dos planos: selecionável no editor quando há preço vinculado. */
function CountdownPreview({ layout, title, deadline }: BuilderProps['countdown']) {
    const isStatic = useContext(CheckoutBuilderStaticContext);
    return (
        <CheckoutCountdown
            layout={layout ?? 'cards'}
            title={title}
            deadline={deadline}
            live={!isStatic}
        />
    );
}

/** Preview interativo: o preço vem do produto vinculado ao checkout. */
function OrderBumpPreview({
    layout,
    priceId,
    title,
    description,
    callToAction,
    badge,
    originalPrice,
    imageUrl,
}: BuilderProps['order_bump']) {
    const products = useOfferablePrices();
    const product = products.find((item) => item.priceId === priceId);
    const [selected, setSelected] = useState(false);
    // O checkout só mostra o bump com um preço adicional vinculado; o editor explica o motivo.
    const hiddenReason = !product
        ? products.length <= 1
            ? 'Oculto no checkout: cadastre outro produto no Catálogo e escolha-o em “Produto oferecido”.'
            : 'Oculto no checkout: escolha o produto oferecido nas configurações deste bloco.'
        : product.isDefault
          ? 'Oculto no checkout: o produto oferecido é o mesmo produto principal. Escolha outro preço.'
          : undefined;
    return (
        <div style={{ display: 'grid', gap: 8 }}>
            {hiddenReason && (
                <p
                    style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        margin: 0,
                        border: '1px solid #f3d38b',
                        borderRadius: 10,
                        background: '#fff8e6',
                        padding: '9px 12px',
                        color: '#8a5a00',
                        fontSize: 12.5,
                        fontWeight: 600,
                        lineHeight: 1.45,
                    }}
                >
                    {hiddenReason}
                </p>
            )}
            <CheckoutOrderBump
                layout={layout ?? 'highlight'}
                title={title || product?.productName || 'Oferta complementar'}
                description={description || undefined}
                callToAction={callToAction}
                badge={badge || undefined}
                originalPrice={originalPrice || undefined}
                imageUrl={imageUrl || undefined}
                imageAlt={title}
                price={product ? formatMinor(product.amountMinor, product.currency) : 'R$ 0,00'}
                selected={selected}
                onChange={setSelected}
            />
        </div>
    );
}

type BuilderProductPlan = {
    id: string;
    name: string;
    badge: string | null;
    features: string[];
    sortOrder: number;
    prices: { id: string; trialDays?: number | null }[];
};

// Planos por produto, compartilhados entre os blocos da tela; expiram para refletir edições.
const productPlansCache = new Map<string, { at: number; plans: Promise<BuilderProductPlan[]> }>();

function fetchProductPlans(productId: string): Promise<BuilderProductPlan[]> {
    const cached = productPlansCache.get(productId);
    if (cached && Date.now() - cached.at < 60_000) return cached.plans;
    const plans = fetch(`/api/products/${encodeURIComponent(productId)}/plans`, {
        cache: 'no-store',
    })
        .then((response) => (response.ok ? response.json() : null))
        .then((body: unknown) => {
            const data = (body as { data?: unknown } | null)?.data;
            return Array.isArray(data) ? (data as BuilderProductPlan[]) : [];
        })
        // Sem a rota (ou sem permissão), cada preço vira um cartão próprio.
        .catch(() => []);
    productPlansCache.set(productId, { at: Date.now(), plans });
    return plans;
}

/** Preços do checkout com os dados do plano de cada um (buscados no catálogo). */
function useCatalogPlanPrices(): CheckoutCatalogPrice[] {
    const products = useContext(CheckoutBuilderProductsContext);
    const staticPreview = useContext(CheckoutBuilderStaticContext);
    const [plansByProduct, setPlansByProduct] = useState<Record<string, BuilderProductPlan[]>>({});
    const productIds = [...new Set(products.map((item) => item.productId))].sort().join(',');
    useEffect(() => {
        // Cards da listagem não buscam nada: mostram os preços como cartões.
        if (staticPreview || !productIds) return;
        let active = true;
        const ids = productIds.split(',');
        void Promise.all(ids.map(fetchProductPlans)).then((lists) => {
            if (active)
                setPlansByProduct(Object.fromEntries(ids.map((id, i) => [id, lists[i] ?? []])));
        });
        return () => {
            active = false;
        };
    }, [productIds, staticPreview]);
    return products.map((item) => {
        const base = item as CheckoutProductPrice & Partial<CheckoutCatalogPrice>;
        for (const plan of plansByProduct[item.productId] ?? []) {
            const price = plan.prices?.find((entry) => entry.id === item.priceId);
            if (!price) continue;
            return {
                ...base,
                planId: plan.id,
                planName: plan.name,
                planBadge: plan.badge,
                planFeatures: plan.features ?? [],
                planSortOrder: plan.sortOrder ?? 0,
                trialDays: price.trialDays ?? base.trialDays ?? null,
            };
        }
        return base;
    });
}

function CatalogPlansPreview({
    layout,
    title,
    description,
}: {
    layout: PlanComparisonLayout;
    title: string;
    description?: string;
}) {
    const prices = useCatalogPlanPrices();
    const products = useContext(CheckoutBuilderProductsContext);
    const selection = useContext(BuilderPriceSelectionContext);
    const main = useBuilderMainPrice(products);
    if (prices.length === 0)
        return (
            <CheckoutPlans
                layout={layout}
                title={title}
                description="Vincule produtos com planos a este checkout para exibir os cartões aqui."
                plans={[]}
            />
        );
    return (
        <CheckoutCatalogPlans
            layout={layout}
            title={title}
            description={description || undefined}
            prices={prices}
            selectedPriceId={main?.priceId}
            onChoosePrice={(priceId) => selection?.select(priceId)}
        />
    );
}

function PlansPreview({
    layout,
    title,
    description,
    plans,
}: {
    layout: PlanComparisonLayout;
    title: string;
    description?: string;
    plans: BuilderProps['plan_comparison']['plans'];
}) {
    const products = useContext(CheckoutBuilderProductsContext);
    const selection = useContext(BuilderPriceSelectionContext);
    const main = useBuilderMainPrice(products);
    const cards = previewPlanCards(plans, products, main?.priceId);
    return (
        <CheckoutPlans
            layout={layout}
            title={title}
            description={description || undefined}
            plans={cards.plans}
            {...(cards.selectable
                ? {
                      selectedIndex: cards.selectedIndex,
                      onSelect: (index: number) => {
                          const priceId = cards.linked[index];
                          if (priceId) selection?.select(priceId);
                      },
                  }
                : {})}
        />
    );
}
