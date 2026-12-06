import { NextResponse } from 'next/server';

import { clientProblem } from '@/lib/api/problem';
import { apiFetch, AstroApiError } from '@/lib/api/server';

export async function POST(request: Request) {
    try {
        const body = (await request.json()) as { setupIntentId?: unknown };
        const result = await apiFetch<{ accepted: true; retriedOpenInvoice: boolean }>(
            '/api/v1/platform/billing/payment-method/confirm',
            {
                method: 'POST',
                body: JSON.stringify({ setupIntentId: body.setupIntentId }),
            },
        );
        return NextResponse.json({ data: result });
    } catch (error) {
        if (error instanceof AstroApiError)
            return NextResponse.json(clientProblem(error.problem), {
                status: error.problem.status,
            });
        return NextResponse.json({ detail: 'Não foi possível salvar o cartão.' }, { status: 500 });
    }
}
