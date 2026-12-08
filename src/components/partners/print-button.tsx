'use client';

import { Icon } from '@/components/ui/icon';

export function PrintButton() {
    return (
        <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#101214] px-4 text-[12px] font-semibold text-white"
        >
            <Icon name="download" className="size-3.5" />
            Salvar em PDF
        </button>
    );
}
