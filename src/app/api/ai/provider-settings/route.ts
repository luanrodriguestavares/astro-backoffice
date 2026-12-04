import { forwardAi } from '../proxy';

export function GET() {
    return forwardAi(
        '/api/v1/ai/provider-settings',
        { method: 'GET' },
        'Não foi possível consultar o provedor de IA.',
    );
}

export async function PUT(request: Request) {
    return forwardAi(
        '/api/v1/ai/provider-settings',
        {
            method: 'PUT',
            body: await request.text(),
            headers: { 'content-type': 'application/json' },
        },
        'Não foi possível salvar o provedor de IA.',
    );
}
