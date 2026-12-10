import { NextResponse } from 'next/server';

import { clientProblem } from '@/lib/api/problem';
import { apiFetch, AstroApiError } from '@/lib/api/server';

export async function POST(
    _request: Request,
    context: { params: Promise<{ id: string; decision: string }> },
) {
    try {
        const { id, decision } = await context.params;
        if (decision !== 'approve' && decision !== 'reject')
            return NextResponse.json({ detail: 'Decisão inválida.' }, { status: 400 });
        const data = await apiFetch(
            `/api/v1/agent-publication-requests/${encodeURIComponent(id)}/${decision}`,
            { method: 'POST', body: '{}' },
        );
        return NextResponse.json({ data });
    } catch (error) {
        if (error instanceof AstroApiError)
            return NextResponse.json(clientProblem(error.problem), {
                status: error.problem.status,
            });
        return NextResponse.json(
            { detail: 'Não foi possível decidir a publicação.' },
            { status: 500 },
        );
    }
}
