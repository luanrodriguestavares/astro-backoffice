'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CustomSelect } from '@/components/ui/custom-select';
import { Icon } from '@/components/ui/icon';

type Provider = 'gemini' | 'openai' | 'openrouter' | 'groq' | 'custom';

interface Settings {
    enabled: boolean;
    source: 'astro' | 'byok';
    provider: string;
    model: string;
    baseUrl: string | null;
    hasApiKey: boolean;
    lastTestedAt: string | null;
    lastTestSucceeded: boolean | null;
}

const fieldClass =
    'mt-2 h-11 w-full rounded-xl border border-[#e2e2e2] bg-white/70 px-3.5 font-normal outline-none transition placeholder:text-[#a9a9a9] focus:border-brand/70 focus:bg-white focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--brand)_16%,transparent)] disabled:bg-white/35 disabled:text-muted dark:border-white/10 dark:bg-white/[.035] dark:focus:bg-white/[.055]';

const presets: Record<Provider, { label: string; model: string; baseUrl?: string }> = {
    gemini: { label: 'Google Gemini', model: 'gemini-2.5-flash' },
    openai: { label: 'OpenAI', model: 'gpt-4.1-mini', baseUrl: 'https://api.openai.com/v1' },
    openrouter: {
        label: 'OpenRouter',
        model: 'openai/gpt-4.1-mini',
        baseUrl: 'https://openrouter.ai/api/v1',
    },
    groq: {
        label: 'Groq',
        model: 'llama-3.3-70b-versatile',
        baseUrl: 'https://api.groq.com/openai/v1',
    },
    custom: { label: 'Outro provedor compatível', model: '', baseUrl: '' },
};

export function AiProviderSettings({ canManage }: { canManage: boolean }) {
    const [settings, setSettings] = useState<Settings>();
    const [provider, setProvider] = useState<Provider>('gemini');
    const [model, setModel] = useState(presets.gemini.model);
    const [baseUrl, setBaseUrl] = useState('');
    const [apiKey, setApiKey] = useState('');
    const [enabled, setEnabled] = useState(true);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();

    useEffect(() => {
        void fetch('/api/ai/provider-settings')
            .then((response) => response.json())
            .then(({ data }: { data: Settings }) => {
                setSettings(data);
                if (data.source === 'byok' && data.provider in presets) {
                    const selected = data.provider as Provider;
                    setProvider(selected);
                    setModel(data.model);
                    setBaseUrl(data.baseUrl ?? presets[selected].baseUrl ?? '');
                    setEnabled(data.enabled);
                }
            })
            .catch(() => setMessage('Não foi possível carregar a configuração do Aster.'));
    }, []);

    const payload = () => ({
        enabled,
        provider,
        model,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        ...(provider === 'custom' ? { baseUrl: baseUrl.trim() } : {}),
    });

    async function save() {
        setBusy(true);
        setMessage(undefined);
        try {
            const response = await fetch('/api/ai/provider-settings', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(payload()),
            });
            const body = (await response.json()) as { data?: Settings; detail?: string };
            if (!response.ok) throw new Error(body.detail ?? 'Não foi possível salvar.');
            setSettings(body.data);
            setApiKey('');
            setMessage('Configuração salva. A chave ficou protegida no Astro.');
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Não foi possível salvar.');
        } finally {
            setBusy(false);
        }
    }

    async function testConnection() {
        setBusy(true);
        setMessage(undefined);
        try {
            const response = await fetch('/api/ai/provider-settings/test', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: apiKey.trim() ? JSON.stringify(payload()) : '',
            });
            const body = (await response.json()) as {
                data?: { connected: boolean };
                detail?: string;
            };
            if (!response.ok) throw new Error(body.detail ?? 'A conexão falhou.');
            setMessage('Conexão aprovada. O Aster já pode usar este provedor.');
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'A conexão falhou.');
        } finally {
            setBusy(false);
        }
    }

    function changeProvider(next: Provider) {
        setProvider(next);
        setModel(presets[next].model);
        setBaseUrl(presets[next].baseUrl ?? '');
    }

    return (
        <section
            id="aster-byok"
            className="glass-panel scroll-mt-24 rounded-[28px] p-6 xl:col-span-2"
        >
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-[13px] border border-brand/20 bg-brand-soft text-brand">
                        <Icon name="bolt" className="size-4" />
                    </span>
                    <div>
                        <h2 className="text-sm font-semibold">Aster · BYOK</h2>
                        <p className="mt-1 text-[12px] text-muted">
                            Use sua própria chave. Ela é cifrada e nunca volta para o navegador.
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    disabled={!canManage}
                    onClick={() => setEnabled((current) => !current)}
                    className="inline-flex items-center gap-2 text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <span
                        className={`relative h-5 w-9 shrink-0 rounded-full border transition border-transparent ${enabled ? 'bg-brand' : 'bg-[color-mix(in_srgb,var(--foreground)_18%,transparent)]'}`}
                    >
                        <span
                            className={`absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full shadow-sm transition-all ${enabled ? 'left-[18px] bg-brand-contrast' : 'left-0.5 bg-white'}`}
                        />
                    </span>
                    Aster ativo
                </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
                <label className="text-[13px] font-semibold">
                    Provedor
                    <div className="mt-2">
                        <CustomSelect
                            name="provider"
                            value={provider}
                            disabled={!canManage}
                            options={Object.entries(presets).map(([value, option]) => ({
                                value,
                                label: option.label,
                            }))}
                            onValueChange={(value) => changeProvider(value as Provider)}
                        />
                    </div>
                </label>
                <label className="text-[13px] font-semibold">
                    Modelo
                    <input
                        className={fieldClass}
                        value={model}
                        disabled={!canManage}
                        onChange={(event) => setModel(event.target.value)}
                        placeholder="Nome exato do modelo"
                    />
                </label>
                {provider === 'custom' && (
                    <label className="text-[13px] font-semibold md:col-span-2">
                        Endpoint compatível com OpenAI
                        <input
                            className={fieldClass}
                            value={baseUrl}
                            disabled={!canManage}
                            onChange={(event) => setBaseUrl(event.target.value)}
                            placeholder="https://api.seuprovedor.com/v1"
                        />
                    </label>
                )}
                <label className="text-[13px] font-semibold md:col-span-2">
                    Chave da API
                    <input
                        type="password"
                        autoComplete="off"
                        className={`${fieldClass} font-mono`}
                        value={apiKey}
                        disabled={!canManage}
                        onChange={(event) => setApiKey(event.target.value)}
                        placeholder={
                            settings?.hasApiKey
                                ? '•••••••• (chave já protegida; deixe vazio para manter)'
                                : 'Cole a chave do provedor'
                        }
                    />
                </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button
                    type="button"
                    variant="primary"
                    disabled={!canManage || busy}
                    onClick={save}
                >
                    Salvar configuração
                </Button>
                <Button
                    type="button"
                    variant="secondary"
                    disabled={!canManage || busy || (!apiKey && !settings?.hasApiKey)}
                    onClick={testConnection}
                >
                    Testar conexão
                </Button>
                {message && <p className="text-[12px] text-muted">{message}</p>}
            </div>
        </section>
    );
}
