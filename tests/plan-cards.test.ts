import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { previewPlanCards } from '../src/lib/checkout/plan-cards';

const prices = [
    { priceId: 'pri_basic', amountMinor: 2_990, currency: 'BRL' },
    { priceId: 'pri_pro', amountMinor: 5_990, currency: 'BRL' },
];
const plans = [
    { name: 'Basic', price: 'R$ 29,90', priceId: 'pri_basic', description: '', featured: true },
    // Texto digitado divergente do preço real (o caso TaskFlow): o cartão segue o preço cobrado.
    { name: 'Pro', price: 'R$ 29,90', priceId: 'pri_pro', description: '', featured: false },
];

void describe('preview plan cards', () => {
    void it('marks the plan of the summary price, not the featured one', () => {
        const cards = previewPlanCards(plans, prices, 'pri_pro');
        assert.equal(cards.selectedIndex, 1);
        assert.equal(cards.selectable, true);
    });

    void it('follows a plan change to the selected price', () => {
        const cards = previewPlanCards(plans, prices, 'pri_basic');
        assert.equal(cards.selectedIndex, 0);
        assert.equal(cards.linked[1], 'pri_pro');
    });

    void it('shows the linked amount instead of contradicting manual text', () => {
        const cards = previewPlanCards(plans, prices, 'pri_pro');
        assert.match(cards.plans[1]?.price ?? '', /59,90/);
    });

    void it('keeps unlinked plans as a showcase without selection', () => {
        const cards = previewPlanCards(
            [
                {
                    name: 'Enterprise',
                    price: 'Sob consulta',
                    priceId: 'pri_other',
                    description: '',
                    featured: false,
                },
            ],
            prices,
            'pri_pro',
        );
        assert.equal(cards.selectable, false);
        assert.equal(cards.selectedIndex, undefined);
        assert.equal(cards.plans[0]?.price, 'Sob consulta');
    });
});
