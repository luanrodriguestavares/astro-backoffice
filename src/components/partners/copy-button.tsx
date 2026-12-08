'use client';

import { useState } from 'react';

import { Icon } from '@/components/ui/icon';

export function CopyButton({
    value,
    label,
    primary = false,
    aurora = false,
}: {
    value: string;
    label: string;
    primary?: boolean;
    aurora?: boolean;
}) {
    const [copied, setCopied] = useState(false);
    return (
        <button
            type="button"
            onClick={() => {
                void navigator.clipboard.writeText(value).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1_800);
                });
            }}
            className={
                aurora
                    ? 'aurora-cta shrink-0'
                    : `ui-button inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[12px] font-semibold transition ${
                          primary
                              ? 'bg-brand text-brand-contrast hover:-translate-y-px'
                              : 'border border-border bg-[var(--control-bg)] text-muted hover:text-foreground'
                      }`
            }
        >
            {!aurora && <Icon name={copied ? 'check' : 'copy'} className="size-3.5" />}
            {copied ? 'Copiado' : label}
            {aurora && <Icon name={copied ? 'check' : 'copy'} className="size-3.5" />}
        </button>
    );
}
