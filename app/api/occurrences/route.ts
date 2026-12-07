import { NextRequest, NextResponse } from 'next/server';
import {
  createLiveOccurrence,
  getLiveReputationScore,
  listActiveLiveOccurrences,
} from '@/lib/live-store';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const voterId = req.nextUrl.searchParams.get('voterId') ?? undefined;
  const serverNowMs = Date.now();
  const occurrences = listActiveLiveOccurrences(voterId, serverNowMs);
  const reputationScore = voterId ? getLiveReputationScore(voterId) : 5.0;
  return NextResponse.json({ occurrences, reputationScore, serverNowMs });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const serverNowMs = Date.now();
    const result = createLiveOccurrence(
      {
        bairro: typeof body?.bairro === 'string' ? body.bairro : '',
        tipo: typeof body?.tipo === 'string' ? body.tipo : '',
        peso: typeof body?.peso === 'number' ? body.peso : undefined,
        descricao: typeof body?.descricao === 'string' ? body.descricao : '',
        localReferencia:
          typeof body?.localReferencia === 'string' ? body.localReferencia : undefined,
        periodo: typeof body?.periodo === 'string' ? body.periodo : undefined,
        lat: typeof body?.lat === 'number' ? body.lat : undefined,
        lng: typeof body?.lng === 'number' ? body.lng : undefined,
        voterId: typeof body?.voterId === 'string' ? body.voterId : '',
        userName: typeof body?.userName === 'string' ? body.userName : 'Morador',
      },
      serverNowMs
    );

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        occurrence: result.occurrence,
        authorReputation: result.authorReputation,
        serverNowMs: result.serverNowMs,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Requisição inválida ao registrar ocorrência.' }, { status: 400 });
  }
}
