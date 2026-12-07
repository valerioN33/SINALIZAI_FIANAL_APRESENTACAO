import { NextRequest } from 'next/server';
import { pruneExpiredLiveOccurrences, subscribeLiveStore } from '@/lib/live-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Stream already closed
        }
      };

      send({ type: 'connected', serverNowMs: Date.now() });

      const unsubscribe = subscribeLiveStore((event) => {
        send(event);
      });

      const heartbeat = setInterval(() => {
        pruneExpiredLiveOccurrences(Date.now());
        send({ type: 'ping', serverNowMs: Date.now() });
      }, 15000);

      req.signal.addEventListener('abort', () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
