'use client';

import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { useCallback, useEffect, useRef, useState } from 'react';

import { BillingHero } from '@/components/settings/billing-hero';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/ui/modal';
import { showToast } from '@/components/ui/toast';
import type { PlatformBillingAccount, PlatformBillingSummary } from '@/lib/api/types';

type BillingTab = 'plan' | 'usage' | 'history';

interface CheckoutState {
    clientSecret: string;
    stripe: PromiseLike<Stripe | null>;
    planName: string;
}

export function PlatformBillingManager({
    summary,
    account,
    canManage,
}: {
    summary: PlatformBillingSummary;
    account?: PlatformBillingAccount;
    canManage: boolean;
}) {
    const [tab, setTab] = useState<BillingTab>('plan');
    const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
    const [checkout, setCheckout] = useState<CheckoutState | null>(null);
    const [canceling, setCanceling] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const { subscription } = summary;
    const hasContractedPlan = ['active', 'trialing', 'past_due'].includes(subscription.status);
    const closeCheckout = useCallback(() => setCheckout(null), []);
    const closeCancellation = useCallback(() => setCancelOpen(false), []);
    const [cardUpdate, setCardUpdate] = useState<CardUpdateState | null>(null);
    const [preparingCard, setPreparingCard] = useState(false);
    const [resuming, setResuming] = useState(false);
    const closeCardUpdate = useCallback(() => setCardUpdate(null), []);
    // Pelo próprio Astro, o pagamento acontece no checkout do Astro (cartão ou Pix) e o
    // assinante gerencia tudo no portal; a Stripe (legado) usa o formulário embutido.
    const astroBilling = summary.billingProvider === 'astro';
    const exempt = subscription.billingExempt === true;
    const providerManaged =
        subscription.billingProvider === (astroBilling ? 'astro' : 'stripe') &&
        subscription.providerSubscriptionId !== null;
    const returnedSetup = useRef(false);

    // Volta de uma autenticação 3DS com redirecionamento: conclui a troca do cartão.
    useEffect(() => {
        if (returnedSetup.current) return;
        const params = new URLSearchParams(window.location.search);
        const setupIntentId = params.get('setup_intent');
        if (setupIntentId === null) return;
        returnedSetup.current = true;
        params.delete('setup_intent');
        params.delete('setup_intent_client_secret');
        params.delete('redirect_status');
        window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
        void savePaymentMethod(setupIntentId).then((saved) => {
            if (saved) window.location.reload();
        });
    }, []);

    async function openCardUpdate() {
        setPreparingCard(true);
        try {
            const response = await fetch('/api/platform-billing/payment-method', {
                method: 'POST',
            });
            const payload = (await response.json()) as {
                data?: { clientSecret: string; publishableKey: string };
                detail?: string;
            };
            if (!response.ok || payload.data === undefined)
                throw new Error(payload.detail ?? 'Não foi possível preparar a troca de cartão.');
            setCardUpdate({
                clientSecret: payload.data.clientSecret,
                stripe: loadStripe(payload.data.publishableKey),
            });
        } catch (error) {
            showToast({
                tone: 'error',
                description: error instanceof Error ? error.message : 'Tente novamente.',
            });
        } finally {
            setPreparingCard(false);
        }
    }

    async function resumeSubscription() {
        setResuming(true);
        try {
            const response = await fetch('/api/platform-billing/resume', { method: 'POST' });
            const payload = (await response.json()) as { detail?: string };
            if (!response.ok) throw new Error(payload.detail ?? 'Não foi possível reativar.');
            showToast({ tone: 'success', description: 'Assinatura reativada.' });
            window.location.reload();
        } catch (error) {
            showToast({
                tone: 'error',
                description: error instanceof Error ? error.message : 'Tente novamente.',
            });
            setResuming(false);
        }
    }

    async function choosePlan(plan: PlatformBillingSummary['plans'][number]) {
        setSelectedPlan(plan.code);
        try {
            const response = await fetch('/api/platform-billing/checkout', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ planCode: plan.code }),
            });
            const payload = (await response.json()) as {
                data?:
                    | {
                          provider: 'astro';
                          status: 'requires_payment' | 'updated';
                          url: string | null;
                      }
                    | {
                          provider?: undefined;
                          clientSecret: string | null;
                          publishableKey: string;
                          status: 'requires_payment' | 'updated';
                      };
                detail?: string;
            };
            if (!response.ok || payload.data === undefined)
                throw new Error(payload.detail ?? 'Não foi possível preparar a cobrança.');
            if (payload.data.provider === 'astro') {
                if (payload.data.status === 'requires_payment' && payload.data.url) {
                    // Checkout do próprio Astro: volta ao painel com o plano ativo pelos eventos.
                    window.location.assign(payload.data.url);
                    return;
                }
                showToast({
                    tone: 'success',
                    description: 'Plano atualizado. Os novos dados aparecerão em instantes.',
                });
                window.location.reload();
                return;
            }
            if (payload.data.status === 'updated' || payload.data.clientSecret === null) {
                showToast({
                    tone: 'success',
                    description: 'Plano atualizado. Os novos dados aparecerão em instantes.',
                });
                window.location.reload();
                return;
            }
            setCheckout({
                clientSecret: payload.data.clientSecret,
                stripe: loadStripe(payload.data.publishableKey),
                planName: plan.name,
            });
        } catch (error) {
            showToast({
                tone: 'error',
                description: error instanceof Error ? error.message : 'Tente novamente.',
            });
        } finally {
            setSelectedPlan(null);
        }
    }

    async function cancelSubscription() {
        setCanceling(true);
        try {
            const response = await fetch('/api/platform-billing/cancel', { method: 'POST' });
            const payload = (await response.json()) as { detail?: string };
            if (!response.ok) throw new Error(payload.detail ?? 'Não foi possível cancelar.');
            showToast({
                tone: 'success',
                description: 'As próximas cobranças foram interrompidas.',
            });
            setCancelOpen(false);
            window.location.reload();
        } catch (error) {
            showToast({
                tone: 'error',
                description: error instanceof Error ? error.message : 'Tente novamente.',
            });
        } finally {
            setCanceling(false);
        }
    }

    return (
        <div className="space-y-5" data-tour="platform-billing">
            {(exempt || subscription.status === 'trialing') && (
                <section className="flex items-start gap-3 rounded-[22px] border border-success/25 bg-success/10 p-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/12 text-success">
                        <Icon name="gift" className="size-4" />
                    </span>
                    <div>
                        <p className="text-[13px] font-semibold">
                            {exempt
                                ? 'Sua organização é isenta de cobrança do Astro'
                                : 'Você está no teste gratuito de 7 dias'}
                        </p>
                        <p className="mt-1 text-[12px] leading-5 text-muted">
                            {exempt
                                ? 'Use todos os recursos do seu plano sem pagar nada.'
                                : `Use tudo sem custo até ${new Date(subscription.currentPeriodEndsAt).toLocaleDateString('pt-BR')}. Para continuar depois, escolha um plano e pague com cartão ou Pix.`}
                        </p>
                    </div>
                </section>
            )}

            <BillingHero
                summary={summary}
                hasContractedPlan={hasContractedPlan}
                canSubscribe={canManage && summary.billingConfigured && !exempt}
                selectedPlan={selectedPlan}
                onChoosePlan={(plan) => void choosePlan(plan)}
                footer={
                    subscription.status === 'pending' ? undefined : (
                        <div className="mt-5 flex flex-wrap items-center gap-2 text-[12px]">
                            <StatusBadge status={subscription.status} />
                            {hasContractedPlan && (
                                <span className="rounded-full border border-border bg-white px-3 py-1.5 text-muted">
                                    {subscription.cancelAtPeriodEnd
                                        ? `Acesso até ${date(subscription.currentPeriodEndsAt)}`
                                        : subscription.status === 'trialing' &&
                                            subscription.providerSubscriptionId === null
                                          ? `Teste grátis até ${date(subscription.currentPeriodEndsAt)}. Depois, escolha um plano.`
                                          : `Renova em ${date(subscription.currentPeriodEndsAt)}`}
                                </span>
                            )}
                            {hasContractedPlan && subscription.paymentMethod && (
                                <span className="rounded-full border border-border bg-white px-3 py-1.5 text-muted">
                                    Pagamento por {paymentMethod(subscription.paymentMethod)}
                                </span>
                            )}
                        </div>
                    )
                }
            />

            {subscription.status === 'past_due' && (
                <section className="rounded-[18px] border border-warning/20 bg-warning/10 px-5 py-3 text-[12px]">
                    O último pagamento falhou. Regularize até {date(subscription.gracePeriodEndsAt)}{' '}
                    para evitar a interrupção do plano.
                </section>
            )}

            <nav className="ui-tabs" aria-label="Seções da assinatura">
                <TabButton active={tab === 'plan'} onClick={() => setTab('plan')} icon="card">
                    Plano e pagamento
                </TabButton>
                <TabButton active={tab === 'usage'} onClick={() => setTab('usage')} icon="chart">
                    Uso e limites
                </TabButton>
                <TabButton
                    active={tab === 'history'}
                    onClick={() => setTab('history')}
                    icon="clock"
                >
                    Histórico de cobranças
                </TabButton>
            </nav>

            {tab === 'plan' && (
                <div className="space-y-5">
                    <PaymentMethodPanel
                        account={account}
                        astroBilling={astroBilling}
                        providerManaged={providerManaged}
                        canManage={canManage}
                        cancelAtPeriodEnd={subscription.cancelAtPeriodEnd}
                        periodEndsAt={subscription.currentPeriodEndsAt}
                        preparingCard={preparingCard}
                        resuming={resuming}
                        onUpdateCard={() => void openCardUpdate()}
                        onCancel={() => setCancelOpen(true)}
                        onResume={() => void resumeSubscription()}
                    />
                    <section className="glass-panel overflow-hidden rounded-[26px]">
                        <div className="border-b border-border px-5 py-5 sm:px-6">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                                Planos disponíveis
                            </p>
                            <h2 className="mt-1 text-lg font-semibold tracking-[-0.03em]">
                                Escolha seu plano
                            </h2>
                            <p className="mt-1 text-[13px] text-muted">
                                {astroBilling
                                    ? 'Você paga no checkout do Astro, com cartão ou Pix.'
                                    : 'O cartão é preenchido sem sair do painel do Astro.'}
                            </p>
                        </div>
                        <div className="grid lg:grid-cols-3 lg:divide-x lg:divide-border">
                            {summary.plans.map((plan) => {
                                const current =
                                    hasContractedPlan && plan.code === subscription.planCode;
                                const alreadySubscribed =
                                    current && subscription.providerSubscriptionId !== null;
                                const loading = selectedPlan === plan.code;
                                return (
                                    <article
                                        key={plan.id}
                                        className={`relative flex min-h-[292px] flex-col border-b border-border p-6 transition lg:border-b-0 ${current ? 'bg-surface-muted/40' : 'hover:bg-surface-muted/20'}`}
                                    >
                                        {current && (
                                            <span className="absolute inset-x-0 top-0 h-0.5 bg-highlight" />
                                        )}
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <h3 className="text-lg font-semibold">
                                                    {plan.name}
                                                </h3>
                                                <p className="mt-2 text-[13px] leading-5 text-muted">
                                                    {plan.description}
                                                </p>
                                            </div>
                                            {current && (
                                                <span className="rounded-full bg-foreground px-2.5 py-1 text-[10px] font-semibold text-surface">
                                                    Atual
                                                </span>
                                            )}
                                        </div>
                                        <p className="mt-7 text-3xl font-semibold tracking-[-0.05em]">
                                            {plan.pricingType === 'custom'
                                                ? 'Sob consulta'
                                                : money(plan.priceMinor, plan.currency)}
                                            {plan.pricingType === 'fixed' && (
                                                <span className="ml-1 text-[12px] font-medium tracking-normal text-muted">
                                                    /mês
                                                </span>
                                            )}
                                        </p>
                                        <div className="mt-auto pt-7">
                                            <Button
                                                type="button"
                                                variant={
                                                    alreadySubscribed ? 'secondary' : 'primary'
                                                }
                                                disabled={
                                                    !canManage ||
                                                    !summary.billingConfigured ||
                                                    exempt ||
                                                    alreadySubscribed ||
                                                    loading ||
                                                    plan.pricingType === 'custom'
                                                }
                                                onClick={() => void choosePlan(plan)}
                                                className="w-full disabled:cursor-not-allowed disabled:opacity-55"
                                            >
                                                {loading
                                                    ? 'Preparando…'
                                                    : alreadySubscribed
                                                      ? 'Plano atual'
                                                      : current
                                                        ? astroBilling
                                                            ? 'Assinar'
                                                            : 'Cadastrar cartão'
                                                        : plan.pricingType === 'custom'
                                                          ? 'Fale com a Astro'
                                                          : 'Escolher plano'}
                                            </Button>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    </section>
                </div>
            )}

            {tab === 'usage' && (
                <section className="glass-panel rounded-[26px] p-6 sm:p-7">
                    <div>
                        <h2 className="text-lg font-semibold">Uso no ciclo atual</h2>
                        <p className="mt-1 text-[13px] text-muted">
                            Período de {date(subscription.currentPeriodStartsAt)} a{' '}
                            {date(subscription.currentPeriodEndsAt)}.
                        </p>
                    </div>
                    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {summary.usage
                            .filter((item) => item.enabled)
                            .map((item) => (
                                <UsageRow key={item.feature} item={item} />
                            ))}
                        {summary.usage.filter((item) => item.enabled).length === 0 && (
                            <p className="text-[13px] text-muted">
                                Nenhum limite mensurável neste plano.
                            </p>
                        )}
                    </div>
                </section>
            )}

            {tab === 'history' && (
                <div className="space-y-5">
                    <InvoiceList account={account} providerManaged={providerManaged} />
                    <BillingHistory history={summary.history} />
                </div>
            )}

            <Modal
                open={cardUpdate !== null}
                onClose={closeCardUpdate}
                labelledBy="card-update-title"
            >
                {cardUpdate && (
                    <>
                        <ModalHeader
                            eyebrow="Pagamento seguro"
                            title="Trocar cartão"
                            description="O novo cartão passa a ser usado nas próximas renovações do Astro."
                            titleId="card-update-title"
                            onClose={closeCardUpdate}
                        />
                        <ModalBody>
                            <Elements
                                stripe={cardUpdate.stripe}
                                options={{
                                    clientSecret: cardUpdate.clientSecret,
                                    locale: 'pt-BR',
                                    appearance: stripeAppearance,
                                }}
                            >
                                <CardUpdateForm />
                            </Elements>
                        </ModalBody>
                    </>
                )}
            </Modal>

            <Modal
                open={checkout !== null}
                onClose={closeCheckout}
                labelledBy="stripe-payment-title"
            >
                {checkout && (
                    <>
                        <ModalHeader
                            eyebrow="Pagamento seguro"
                            title={`Assinar ${checkout.planName}`}
                            description="Informe o cartão que será usado nesta cobrança e nas próximas renovações."
                            titleId="stripe-payment-title"
                            onClose={closeCheckout}
                        />
                        <ModalBody>
                            <Elements
                                stripe={checkout.stripe}
                                options={{
                                    clientSecret: checkout.clientSecret,
                                    locale: 'pt-BR',
                                    appearance: stripeAppearance,
                                }}
                            >
                                <StripePaymentForm />
                            </Elements>
                        </ModalBody>
                    </>
                )}
            </Modal>

            <Modal
                open={cancelOpen}
                onClose={closeCancellation}
                labelledBy="cancel-subscription-title"
                maxWidth="max-w-lg"
            >
                <ModalHeader
                    eyebrow="Assinatura do Astro"
                    title="Cancelar assinatura?"
                    description="Confirme para interromper todas as próximas cobranças recorrentes."
                    titleId="cancel-subscription-title"
                    onClose={closeCancellation}
                />
                <ModalBody>
                    <div className="rounded-2xl border border-danger/15 bg-danger/5 p-5">
                        <p className="text-[13px] font-semibold">
                            Nenhuma nova cobrança será feita após a confirmação.
                        </p>
                        <p className="mt-2 text-[12px] leading-5 text-muted">
                            Seu plano {subscription.planName} continuará disponível até{' '}
                            <strong className="text-foreground">
                                {date(subscription.currentPeriodEndsAt)}
                            </strong>
                            , pois esse período já está pago. O histórico de cobranças permanecerá
                            acessível.
                        </p>
                    </div>
                </ModalBody>
                <ModalFooter>
                    <Button
                        type="button"
                        variant="secondary"
                        disabled={canceling}
                        onClick={closeCancellation}
                    >
                        Manter assinatura
                    </Button>
                    <Button
                        type="button"
                        variant="danger"
                        disabled={canceling}
                        onClick={() => void cancelSubscription()}
                    >
                        {canceling ? 'Cancelando…' : 'Confirmar cancelamento'}
                    </Button>
                </ModalFooter>
            </Modal>
        </div>
    );
}

interface CardUpdateState {
    clientSecret: string;
    stripe: PromiseLike<Stripe | null>;
}

const stripeAppearance = {
    theme: 'stripe' as const,
    variables: {
        colorPrimary: '#101214',
        borderRadius: '12px',
        fontFamily: 'Inter, system-ui, sans-serif',
    },
};

async function savePaymentMethod(setupIntentId: string) {
    try {
        const response = await fetch('/api/platform-billing/payment-method/confirm', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ setupIntentId }),
        });
        const payload = (await response.json()) as {
            data?: { retriedOpenInvoice: boolean };
            detail?: string;
        };
        if (!response.ok || payload.data === undefined)
            throw new Error(payload.detail ?? 'Não foi possível salvar o cartão.');
        showToast({
            tone: 'success',
            description: payload.data.retriedOpenInvoice
                ? 'Cartão atualizado. Tentamos de novo a cobrança pendente com ele.'
                : 'Cartão atualizado para as próximas renovações.',
        });
        return true;
    } catch (error) {
        showToast({
            tone: 'error',
            description: error instanceof Error ? error.message : 'Tente novamente.',
        });
        return false;
    }
}

function CardUpdateForm() {
    const stripe = useStripe();
    const elements = useElements();
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!stripe || !elements) return;
        setSubmitting(true);
        setError(null);
        const result = await stripe.confirmSetup({
            elements,
            confirmParams: { return_url: `${window.location.origin}/settings?view=plan` },
            redirect: 'if_required',
        });
        if (result.error) {
            setError(result.error.message ?? 'Não foi possível validar o cartão.');
            setSubmitting(false);
            return;
        }
        if (await savePaymentMethod(result.setupIntent.id)) {
            window.setTimeout(() => window.location.reload(), 700);
            return;
        }
        setSubmitting(false);
    }

    return (
        <form onSubmit={(event) => void submit(event)}>
            <PaymentElement options={{ layout: 'tabs' }} />
            {error && (
                <p className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-[12px] text-danger">
                    {error}
                </p>
            )}
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-border pt-5">
                <p className="max-w-xs text-[11px] leading-5 text-muted">
                    Os dados completos do cartão não passam pelos servidores do Astro.
                </p>
                <Button type="submit" variant="primary" disabled={!stripe || submitting}>
                    {submitting ? 'Salvando…' : 'Salvar cartão'}
                </Button>
            </div>
        </form>
    );
}

function PaymentMethodPanel({
    account,
    astroBilling,
    providerManaged,
    canManage,
    cancelAtPeriodEnd,
    periodEndsAt,
    preparingCard,
    resuming,
    onUpdateCard,
    onCancel,
    onResume,
}: {
    account?: PlatformBillingAccount;
    astroBilling: boolean;
    providerManaged: boolean;
    canManage: boolean;
    cancelAtPeriodEnd: boolean;
    periodEndsAt: string;
    preparingCard: boolean;
    resuming: boolean;
    onUpdateCard(): void;
    onCancel(): void;
    onResume(): void;
}) {
    const card = account?.card ?? null;
    const adminOnly = canManage ? undefined : 'Somente administradores podem alterar a cobrança';
    return (
        <section className="glass-panel rounded-[26px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-border bg-surface-muted text-muted">
                    <Icon name="card" className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                        Forma de pagamento
                    </p>
                    {astroBilling ? (
                        <>
                            <p className="mt-1 text-[14px] font-semibold">
                                {providerManaged
                                    ? 'Cartão ou Pix, pelo checkout do Astro'
                                    : 'Nenhuma assinatura ativa'}
                            </p>
                            <p className="mt-0.5 text-[12px] text-muted">
                                {!providerManaged
                                    ? 'Escolha um plano abaixo para assinar com cartão ou Pix.'
                                    : cancelAtPeriodEnd
                                      ? `Cancelamento agendado: acesso até ${date(periodEndsAt)}`
                                      : `Próxima cobrança em ${date(periodEndsAt)}`}
                            </p>
                        </>
                    ) : !providerManaged ? (
                        <>
                            <p className="mt-1 text-[14px] font-semibold">
                                Nenhum cartão cadastrado
                            </p>
                            <p className="mt-0.5 text-[12px] text-muted">
                                O cartão aparece aqui quando você assinar um plano.
                            </p>
                        </>
                    ) : card ? (
                        <>
                            <p className="mt-1 text-[14px] font-semibold">
                                {cardBrand(card.brand)} •••• {card.last4}
                            </p>
                            <p className="mt-0.5 text-[12px] text-muted">
                                {card.expMonth && card.expYear
                                    ? `Validade ${String(card.expMonth).padStart(2, '0')}/${String(card.expYear).slice(-2)} · `
                                    : ''}
                                {cancelAtPeriodEnd
                                    ? `Cancelamento agendado: acesso até ${date(periodEndsAt)}`
                                    : `Próxima cobrança em ${date(periodEndsAt)}`}
                            </p>
                        </>
                    ) : (
                        <>
                            <p className="mt-1 text-[14px] font-semibold">
                                {account?.available === false
                                    ? 'Não foi possível consultar o cartão agora'
                                    : 'Cartão não identificado'}
                            </p>
                            <p className="mt-0.5 text-[12px] text-muted">
                                {account?.available === false
                                    ? 'Tente recarregar a página em instantes.'
                                    : 'Cadastre um cartão para as próximas renovações.'}
                            </p>
                        </>
                    )}
                </div>
                {astroBilling && providerManaged && (
                    <div className="flex flex-wrap items-center gap-2">
                        {account?.manageUrl && (
                            <a
                                href={account.manageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-10 items-center rounded-xl border border-border bg-white px-4 text-[13px] font-semibold hover:bg-surface-muted"
                            >
                                Gerenciar assinatura
                            </a>
                        )}
                        {!cancelAtPeriodEnd && (
                            <Button
                                type="button"
                                variant="ghost"
                                className="!h-10 text-danger hover:text-danger"
                                disabled={!canManage}
                                title={adminOnly ?? 'Interromper as próximas cobranças'}
                                onClick={onCancel}
                            >
                                Cancelar assinatura
                            </Button>
                        )}
                    </div>
                )}
                {!astroBilling && providerManaged && (
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            className="!h-10"
                            disabled={!canManage || preparingCard}
                            title={adminOnly}
                            onClick={onUpdateCard}
                        >
                            {preparingCard
                                ? 'Preparando…'
                                : card
                                  ? 'Trocar cartão'
                                  : 'Cadastrar cartão'}
                        </Button>
                        {cancelAtPeriodEnd ? (
                            <Button
                                type="button"
                                variant="primary"
                                className="!h-10"
                                disabled={!canManage || resuming}
                                title={adminOnly}
                                onClick={onResume}
                            >
                                {resuming ? 'Reativando…' : 'Reativar assinatura'}
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                variant="ghost"
                                className="!h-10 text-danger hover:text-danger"
                                disabled={!canManage}
                                title={adminOnly ?? 'Interromper as próximas cobranças'}
                                onClick={onCancel}
                            >
                                Cancelar assinatura
                            </Button>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}

function InvoiceList({
    account,
    providerManaged,
}: {
    account?: PlatformBillingAccount;
    providerManaged: boolean;
}) {
    const invoices = account?.invoices ?? [];
    return (
        <section className="glass-panel overflow-hidden rounded-[26px]">
            <div className="px-6 py-5 sm:px-7">
                <h2 className="text-lg font-semibold">Faturas</h2>
                <p className="mt-1 text-[13px] text-muted">
                    Pagamentos da sua assinatura do Astro, com recibo para baixar.
                </p>
            </div>
            <div className="border-t border-border">
                {invoices.length === 0 ? (
                    <p className="px-6 py-10 text-center text-[13px] text-muted">
                        {account?.available === false
                            ? 'Não foi possível consultar as faturas agora. Tente em instantes.'
                            : providerManaged
                              ? 'Nenhuma fatura emitida ainda.'
                              : 'Você está no período gratuito: nenhuma fatura foi emitida.'}
                    </p>
                ) : (
                    <ul className="divide-y divide-border">
                        {invoices.map((invoice) => (
                            <li
                                key={invoice.id}
                                className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-[13px] sm:px-7"
                            >
                                <span className="w-28 text-muted">{date(invoice.createdAt)}</span>
                                <span className="min-w-0 flex-1 font-medium">
                                    {invoice.number ?? 'Fatura'}
                                </span>
                                <StatusBadge status={invoiceStatus(invoice.status)} />
                                <span className="w-28 text-right font-semibold tabular-nums">
                                    {money(invoice.amountMinor, invoice.currency)}
                                </span>
                                <span className="flex w-40 justify-end gap-3">
                                    {invoice.hostedUrl && (
                                        <a
                                            href={invoice.hostedUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="font-semibold text-brand-strong hover:underline"
                                        >
                                            {invoice.status === 'open' ? 'Pagar' : 'Ver'}
                                        </a>
                                    )}
                                    {invoice.pdfUrl && (
                                        <a
                                            href={invoice.pdfUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 font-semibold text-brand-strong hover:underline"
                                        >
                                            <Icon name="download" className="size-3.5" />
                                            PDF
                                        </a>
                                    )}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}

function invoiceStatus(status: string) {
    if (status === 'open') return 'open_invoice';
    if (status === 'uncollectible') return 'failed';
    if (status === 'void') return 'void';
    return status;
}

function cardBrand(brand: string) {
    const names: Record<string, string> = {
        visa: 'Visa',
        mastercard: 'Mastercard',
        amex: 'American Express',
        elo: 'Elo',
        hipercard: 'Hipercard',
        discover: 'Discover',
        diners: 'Diners',
        jcb: 'JCB',
    };
    return names[brand] ?? 'Cartão';
}

function StripePaymentForm() {
    const stripe = useStripe();
    const elements = useElements();
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!stripe || !elements) return;
        setSubmitting(true);
        setError(null);
        const result = await stripe.confirmPayment({
            elements,
            confirmParams: {
                return_url: `${window.location.origin}/settings?view=plan&billing=paid`,
            },
            redirect: 'if_required',
        });
        if (result.error) {
            setError(result.error.message ?? 'Não foi possível confirmar o pagamento.');
            setSubmitting(false);
            return;
        }
        showToast({
            tone: 'success',
            description: 'Pagamento confirmado. Atualizando sua assinatura…',
        });
        window.setTimeout(() => window.location.reload(), 900);
    }

    return (
        <form onSubmit={(event) => void submit(event)}>
            <PaymentElement options={{ layout: 'tabs' }} />
            {error && (
                <p className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-[12px] text-danger">
                    {error}
                </p>
            )}
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-border pt-5">
                <p className="max-w-xs text-[11px] leading-5 text-muted">
                    Os dados completos do cartão não passam pelos servidores do Astro.
                </p>
                <Button type="submit" variant="primary" disabled={!stripe || submitting}>
                    {submitting ? 'Confirmando…' : 'Confirmar assinatura'}
                </Button>
            </div>
        </form>
    );
}

function TabButton({
    active,
    onClick,
    icon,
    children,
}: {
    active: boolean;
    onClick(): void;
    icon: IconName;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            data-active={active}
            aria-pressed={active}
            className="ui-tab flex min-w-max flex-1 items-center justify-center gap-2 px-4 py-3 text-[13px] font-semibold"
        >
            <Icon name={icon} className="size-4" />
            {children}
        </button>
    );
}

function BillingHistory({ history }: { history: PlatformBillingSummary['history'] }) {
    return (
        <section className="glass-panel overflow-hidden rounded-[26px]">
            <div className="flex items-center justify-between px-6 py-5 sm:px-7">
                <div>
                    <h2 className="text-lg font-semibold">Histórico de cobranças</h2>
                    <p className="mt-1 text-[13px] text-muted">
                        Pagamentos, renovações, falhas e alterações dos últimos 50 eventos.
                    </p>
                </div>
                <span className="rounded-full border border-border bg-surface-muted px-3 py-1.5 text-[11px] font-semibold text-muted">
                    {history.length} registros
                </span>
            </div>
            <div className="max-h-[520px] overflow-auto border-t border-border">
                {history.length === 0 ? (
                    <div className="px-6 py-14 text-center">
                        <Icon name="file" className="mx-auto size-6 text-muted" />
                        <p className="mt-3 text-[13px] text-muted">
                            Nenhuma cobrança foi registrada ainda.
                        </p>
                    </div>
                ) : (
                    <table className="w-full min-w-[700px] text-left text-[13px]">
                        <thead className="sticky top-0 bg-surface/95 text-muted backdrop-blur-xl">
                            <tr>
                                <th className="px-6 py-3 font-medium">Data</th>
                                <th className="px-6 py-3 font-medium">Cobrança</th>
                                <th className="px-6 py-3 font-medium">Situação</th>
                                <th className="px-6 py-3 text-right font-medium">Valor</th>
                                <th className="px-6 py-3 font-medium">Comprovante</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {history.map((item) => (
                                <tr key={item.id}>
                                    <td className="px-6 py-4 text-muted">
                                        {dateTime(item.occurredAt)}
                                    </td>
                                    <td className="px-6 py-4">
                                        <p className="font-medium">{eventLabel(item.type)}</p>
                                        {item.failureReason && (
                                            <p className="mt-1 max-w-xs text-[11px] text-danger">
                                                {item.failureReason}
                                            </p>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <StatusBadge status={item.status} />
                                    </td>
                                    <td className="px-6 py-4 text-right font-semibold">
                                        {money(item.amountMinor, item.currency)}
                                    </td>
                                    <td className="px-6 py-4">
                                        {item.receiptUrl ? (
                                            <a
                                                href={item.receiptUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-semibold text-brand-strong hover:underline"
                                            >
                                                Abrir fatura
                                            </a>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </section>
    );
}

function UsageRow({ item }: { item: PlatformBillingSummary['usage'][number] }) {
    const label =
        typeof item.metadata.label === 'string' ? item.metadata.label : featureLabel(item.feature);
    // Limites em centavos (volume de vendas) aparecem em reais.
    const format = (value: number) =>
        item.feature.endsWith('_minor') ? money(value, 'BRL') : value.toLocaleString('pt-BR');
    return (
        <div className="flex min-h-[112px] flex-col rounded-2xl border border-border bg-surface-muted/25 p-4">
            <p className="text-[12px] font-semibold leading-5 text-muted">{label}</p>
            {item.limit === null ? (
                <p className="mt-auto pt-3 text-[15px] font-semibold">Ilimitado</p>
            ) : (
                <>
                    <p className="mt-auto pt-3 text-[15px] font-semibold tabular-nums">
                        {format(item.used)}
                        <span className="ml-1 text-[12px] font-normal text-muted">
                            de {format(item.limit)}
                        </span>
                    </p>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                        <span
                            className="block h-full rounded-full bg-brand transition-[width]"
                            style={{ width: `${Math.max(2, item.usagePercent ?? 0)}%` }}
                        />
                    </div>
                </>
            )}
        </div>
    );
}

function StatusBadge({ status }: { status: string }) {
    const label: Record<string, string> = {
        active: 'Ativo',
        trialing: 'Em teste',
        past_due: 'Pagamento pendente',
        canceled: 'Cancelado',
        paid: 'Pago',
        failed: 'Falhou',
        pending: 'Aguardando contratação',
        updated: 'Atualizado',
        open_invoice: 'Em aberto',
        void: 'Anulada',
    };
    return (
        <span className="inline-flex rounded-full border border-border bg-surface-muted/60 px-2.5 py-1 text-[11px] font-semibold">
            {label[status] ?? status}
        </span>
    );
}

function money(value: number, currency: string) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(value / 100);
}

function date(value: string | null) {
    return value ? new Intl.DateTimeFormat('pt-BR').format(new Date(value)) : '—';
}

function dateTime(value: string) {
    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
    }).format(new Date(value));
}

function paymentMethod(value: string) {
    return value.toLowerCase() === 'card' ? 'cartão' : value.toUpperCase();
}

function eventLabel(value: string) {
    return (
        (
            {
                'invoice.paid': 'Cobrança paga',
                'invoice.payment_failed': 'Falha na cobrança',
                'customer.subscription.updated': 'Assinatura atualizada',
                'customer.subscription.deleted': 'Assinatura encerrada',
                'subscription.completed': 'Assinatura ativada',
                'subscription.renewed': 'Renovação',
                'subscription.payment_failed': 'Falha na cobrança',
                'subscription.cancelled': 'Cancelamento',
                'subscription.plan_changed': 'Plano alterado',
            } as Record<string, string>
        )[value] ?? value
    );
}

function featureLabel(value: string) {
    return (
        (
            {
                'commerce.orders': 'Pedidos processados',
                'commerce.sales_volume_minor': 'Vendas do ciclo',
                'analytics.events': 'Eventos de analytics',
                api_keys: 'Chaves de API',
                'notifications.sale_email': 'E-mail por venda',
                'checkout.abandoned_recovery': 'Recuperação de carrinho',
            } as Record<string, string>
        )[value] ?? value
    );
}
