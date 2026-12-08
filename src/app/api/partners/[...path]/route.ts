import { NextResponse } from 'next/server';

import { clientProblem } from '@/lib/api/problem';
import { apiFetch, AstroApiError } from '@/lib/api/server';

/** BFF do portal do parceiro: só repassa para /api/v1/partners/me/* com a sessão do cookie. */
const allowedRoots = new Set(['application', 'profile', 'codes', 'payouts', 'badges']);

async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
    try {
        const { path } = await context.params;
        if (path.length === 0 || !allowedRoots.has(path[0] ?? ''))
            return NextResponse.json({ detail: 'Ação inválida.' }, { status: 404 });
        const raw = request.method === 'GET' ? '' : await request.text();
        const data = await apiFetch<unknown>(
            `/api/v1/partners/me/${path.map(encodeURIComponent).join('/')}`,
            {
                method: request.method,
                body: raw.trim() === '' ? undefined : JSON.stringify(JSON.parse(raw) as unknown),
            },
        );
        return NextResponse.json({ data });
    } catch (error) {
        if (error instanceof AstroApiError)
            return NextResponse.json(clientProblem(error.problem), {
                status: error.problem.status,
            });
        return NextResponse.json({ detail: 'Não foi possível concluir agora.' }, { status: 500 });
    }
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
