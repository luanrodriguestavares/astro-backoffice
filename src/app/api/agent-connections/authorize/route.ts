import { NextResponse } from 'next/server';

import { clientProblem } from '@/lib/api/problem';
import { apiFetch, AstroApiError } from '@/lib/api/server';

export async function POST(request: Request) {
    try {
        const data = await apiFetch<{ redirectUrl: string }>(
            '/api/v1/agent-connections/authorize',
            { method: 'POST', body: JSON.stringify(await request.json()) },
        );
        return NextResponse.json({ data });
    } catch (error) {
        if (error instanceof AstroApiError)
            return NextResponse.json(clientProblem(error.problem), {
                status: error.problem.status,
            });
        return NextResponse.json(
            { detail: 'Não foi possível autorizar o agente.' },
            { status: 500 },
        );
    }
}
