import { NextRequest, NextResponse } from 'next/server';
import { castLiveVote } from '@/lib/live-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const voterId = typeof body?.voterId === 'string' ? body.voterId : '';
    const vote = typeof body?.vote === 'string' ? body.vote : '';
    const serverNowMs = Date.now();

    const result = castLiveVote(id, voterId, vote, serverNowMs);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      occurrence: result.occurrence,
      authorReputation: result.authorReputation,
      serverNowMs: result.serverNowMs,
    });
  } catch {
    return NextResponse.json({ error: 'Requisição inválida ao registrar voto.' }, { status: 400 });
  }
}
