'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

import { Modal } from '@/components/ui/modal';
import { rarityLabel } from '@/lib/partners/format';
import type { PartnerBadge } from '@/lib/partners/types';

import { BadgeMedal } from './partner-ui';

/** Celebra insígnias novas uma única vez: ao fechar, marca como vistas. */
export function BadgeUnlock({ badges }: { badges: PartnerBadge[] }) {
    const [index, setIndex] = useState(0);
    const [open, setOpen] = useState(badges.length > 0);
    const reduceMotion = useReducedMotion();
    const badge = badges[index];

    useEffect(() => {
        if (badges.length > 0) void fetch('/api/partners/badges/seen', { method: 'POST' });
    }, [badges.length]);

    if (badge === undefined) return null;
    const last = index >= badges.length - 1;
    return (
        <Modal
            open={open}
            onClose={() => setOpen(false)}
            labelledBy="badge-unlock-title"
            maxWidth="max-w-md"
        >
            <div className="relative overflow-hidden px-7 pb-8 pt-12 text-center">
                <span className="partner-unlock-rays" aria-hidden="true" />
                <motion.div
                    key={badge.code}
                    initial={reduceMotion ? false : { scale: 0.4, rotate: -12, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                    className="relative mx-auto w-fit"
                >
                    <BadgeMedal
                        name={badge.name}
                        code={badge.code}
                        rarity={badge.rarity}
                        imageUrl={badge.imageUrl}
                        size="xl"
                    />
                </motion.div>
                <p className="relative mt-6 text-[10px] font-semibold uppercase tracking-[.18em] text-brand-strong">
                    Nova insígnia · {rarityLabel[badge.rarity]}
                </p>
                <h2
                    id="badge-unlock-title"
                    className="relative mt-2 text-[26px] font-bold tracking-[-.045em]"
                >
                    {badge.name}
                </h2>
                <p className="relative mx-auto mt-2 max-w-xs text-[13px] leading-5 text-muted">
                    {badge.description}
                </p>
                <button
                    type="button"
                    onClick={() => (last ? setOpen(false) : setIndex((current) => current + 1))}
                    className="ui-button relative mt-7 inline-flex h-11 items-center rounded-full bg-brand px-6 text-[13px] font-semibold text-brand-contrast"
                >
                    {last ? 'Continuar' : `Próxima (${String(badges.length - index - 1)})`}
                </button>
            </div>
        </Modal>
    );
}
