import { NextResponse } from 'next/server';

import { getNotificationFeed } from '@/lib/notifications/server';

export async function GET(request: Request) {
    const limit = Number(new URL(request.url).searchParams.get('limit') ?? 5);
    const feed = await getNotificationFeed(Number.isFinite(limit) ? limit : 5);
    // `summary` alimenta a bandeja do Astro Desktop (total recebido no dia).
    return NextResponse.json({
        data: feed.items,
        ...(feed.receivedToday === undefined
            ? {}
            : { summary: { receivedToday: feed.receivedToday } }),
    });
}
