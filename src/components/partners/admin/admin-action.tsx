'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { showToast } from '@/components/ui/toast';
import { partnerRequest } from '@/lib/partners/client';

export interface ActionField {
    name: string;
    label: string;
    /** money: reais → centavos; percent: % → pontos-base. */
    /** categories: textarea "código;nome;mínimo" por linha → lista de categorias. */
    type?:
        | 'text'
        | 'textarea'
        | 'number'
        | 'money'
        | 'percent'
        | 'url'
        | 'email'
        | 'date'
        | 'select'
        | 'checkbox'
        | 'categories';
    required?: boolean;
    placeholder?: string;
    hint?: string;
    defaultValue?: string | number | boolean | null;
    options?: { value: string; label: string }[];
}

const inputClass =
    'h-10 w-full rounded-xl border border-border bg-[var(--control-bg)] px-3 text-[12.5px] outline-none transition focus:border-brand/60';

/**
 * Ação administrativa do Astro Partners: botão que abre um formulário curto, envia ao BFF
 * `/api/platform-admin/partners/...` e recarrega a página. Campos vazios viram `null`.
 */
export function AdminAction({
    label,
    title,
    description,
    icon,
    tone = 'secondary',
    path,
    method = 'POST',
    fields = [],
    submitLabel = 'Confirmar',
    extra,
    dropEmpty = false,
    size = 'sm',
}: {
    label: string;
    title: string;
    description?: string;
    icon?: IconName;
    tone?: 'primary' | 'secondary' | 'danger';
    path: string;
    method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    fields?: ActionField[];
    submitLabel?: string;
    /** Valores fixos somados ao corpo (ex.: `{ status: 'paid' }`). */
    extra?: Record<string, string | number | boolean>;
    /** Omite campos vazios em vez de enviar `null`. */
    dropEmpty?: boolean;
    size?: 'sm' | 'md';
}) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);

    async function run(values: Record<string, unknown>) {
        setBusy(true);
        try {
            const filled = dropEmpty
                ? Object.fromEntries(Object.entries(values).filter(([, value]) => value !== null))
                : values;
            const body = { ...filled, ...extra };
            await partnerRequest(`/api/platform-admin/partners${path}`, {
                method,
                ...(method === 'DELETE' ? {} : { body: JSON.stringify(body) }),
            });
            showToast({ tone: 'success', title: 'Feito', description: title });
            setOpen(false);
            router.refresh();
        } catch (error) {
            showToast({ tone: 'error', description: (error as Error).message });
        } finally {
            setBusy(false);
        }
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const values: Record<string, unknown> = {};
        for (const field of fields) {
            if (field.type === 'categories') {
                values[field.name] = String(form.get(field.name) ?? '')
                    .split('\n')
                    .map((line) => line.split(';').map((part) => part.trim()))
                    .filter((parts) => parts.length === 3)
                    .map(([code, name, min]) => ({ code, name, minClients: Number(min) }));
                continue;
            }
            if (field.type === 'checkbox') {
                values[field.name] = form.get(field.name) === 'on';
                continue;
            }
            const raw = String(form.get(field.name) ?? '').trim();
            if (raw === '') {
                values[field.name] = null;
                continue;
            }
            // Formato brasileiro: "1.234,56" e também "1234.56".
            const decimal = Number(
                raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw,
            );
            values[field.name] =
                field.type === 'money' || field.type === 'percent'
                    ? Math.round(decimal * 100)
                    : field.type === 'number'
                      ? decimal
                      : raw;
        }
        void run(values);
    }

    return (
        <>
            <Button
                type="button"
                variant={tone}
                onClick={() => setOpen(true)}
                className={size === 'sm' ? 'h-8! rounded-full! px-3! text-[11.5px]!' : ''}
            >
                {icon && <Icon name={icon} className="size-3.5" />}
                {label}
            </Button>
            {open &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[80] grid place-items-center bg-black/40 p-4 backdrop-blur-sm"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget && !busy) setOpen(false);
                        }}
                    >
                        <form
                            onSubmit={submit}
                            className="astro-themed-page max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[24px] border border-border bg-surface p-6 shadow-2xl"
                        >
                            <h2 className="text-[16px] font-semibold tracking-[-.02em]">{title}</h2>
                            {description && (
                                <p className="mt-1 text-[12px] leading-5 text-muted">
                                    {description}
                                </p>
                            )}
                            <div className="mt-5 space-y-3.5">
                                {fields.map((field) => (
                                    <FieldInput key={field.name} field={field} />
                                ))}
                            </div>
                            <div className="mt-6 flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => setOpen(false)}
                                    disabled={busy}
                                >
                                    Cancelar
                                </Button>
                                <Button type="submit" variant="primary" disabled={busy}>
                                    {busy ? 'Salvando…' : submitLabel}
                                </Button>
                            </div>
                        </form>
                    </div>,
                    document.body,
                )}
        </>
    );
}

function FieldInput({ field }: { field: ActionField }) {
    const initial = field.defaultValue;
    const shown =
        initial === null || initial === undefined || typeof initial === 'boolean'
            ? ''
            : field.type === 'money' || field.type === 'percent'
              ? (Number(initial) / 100).toString().replace('.', ',')
              : String(initial);
    if (field.type === 'checkbox')
        return (
            <label className="flex items-center gap-2.5 text-[12.5px]">
                <input
                    type="checkbox"
                    name={field.name}
                    defaultChecked={initial === true}
                    className="accent-brand"
                />
                {field.label}
            </label>
        );
    const common = {
        name: field.name,
        required: field.required ?? false,
        placeholder: field.placeholder,
        defaultValue: shown,
    };
    return (
        <label className="block text-[11.5px] font-medium">
            <span className="mb-1.5 block">
                {field.label}
                {field.type === 'money' && ' (R$)'}
                {field.type === 'percent' && ' (%)'}
            </span>
            {field.type === 'textarea' || field.type === 'categories' ? (
                <textarea
                    {...common}
                    rows={field.name.toLowerCase().includes('terms') ? 12 : 3}
                    className={`${inputClass} h-auto py-2.5`}
                />
            ) : field.type === 'select' ? (
                <select {...common} className={inputClass}>
                    {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                            {option.label}
                        </option>
                    ))}
                </select>
            ) : (
                <input
                    {...common}
                    type={
                        field.type === 'url'
                            ? 'url'
                            : field.type === 'email'
                              ? 'email'
                              : field.type === 'date'
                                ? 'date'
                                : 'text'
                    }
                    inputMode={
                        field.type === 'money' ||
                        field.type === 'percent' ||
                        field.type === 'number'
                            ? 'decimal'
                            : undefined
                    }
                    className={inputClass}
                />
            )}
            {field.hint && (
                <span className="mt-1 block text-[10.5px] font-normal text-muted">
                    {field.hint}
                </span>
            )}
        </label>
    );
}
