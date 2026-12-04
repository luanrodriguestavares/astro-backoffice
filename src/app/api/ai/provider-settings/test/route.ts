import { forwardAi } from '../../proxy';

export async function POST(request: Request) {
    const body = await request.text();
    return forwardAi(
        '/api/v1/ai/provider-settings/test',
        {
            method: 'POST',
            ...(body ? { body, headers: { 'content-type': 'application/json' } } : {}),
        },
        'Não foi possível testar a conexão com a IA.',
    );
}
