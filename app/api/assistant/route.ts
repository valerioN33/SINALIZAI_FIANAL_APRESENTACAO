import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { listActiveLiveOccurrences } from '@/lib/live-store';
import {
  ASSISTANT_RADIUS_KM,
  OFFICIAL_NEIGHBORHOOD_COUNT,
  SALVADOR_NEIGHBORHOODS,
  extractNeighborhoodsFromQuestion,
  filterNeighborhoodsWithinRadius,
  findNeighborhood,
  haversineDistanceKm,
  isKnownNonSalvadorQuery,
} from '@/lib/salvador-neighborhoods';
import {
  OccurrenceRecord,
  buildCityOverview,
  computeNeighborhoodSummary,
  filterOccurrencesByWindow,
} from '@/lib/tranquility';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantRequestBody {
  question?: string;
  history?: ChatHistoryTurn[];
  centerBairro?: string;
  centerLat?: number;
  centerLng?: number;
  occurrences?: OccurrenceRecord[];
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return NextResponse.json(
      {
        error:
          'Chave da API Gemini não configurada no servidor (GEMINI_API_KEY) para consultas do assistente.',
      },
      { status: 503 }
    );
  }

  let body: AssistantRequestBody;
  try {
    body = (await req.json()) as AssistantRequestBody;
  } catch {
    return NextResponse.json({ error: 'Corpo da requisição inválido.' }, { status: 400 });
  }

  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (question.length < 3 || question.length > 500) {
    return NextResponse.json(
      { error: 'Digite ou fale uma pergunta entre 3 e 500 caracteres.' },
      { status: 400 }
    );
  }

  // Resolve reference location in Salvador
  let centerLat: number | null = null;
  let centerLng: number | null = null;
  let centerLabel = '';

  if (
    typeof body.centerLat === 'number' &&
    Number.isFinite(body.centerLat) &&
    typeof body.centerLng === 'number' &&
    Number.isFinite(body.centerLng) &&
    body.centerLat >= -13.1 &&
    body.centerLat <= -12.7 &&
    body.centerLng >= -38.6 &&
    body.centerLng <= -38.25
  ) {
    centerLat = body.centerLat;
    centerLng = body.centerLng;
    centerLabel =
      typeof body.centerBairro === 'string' && body.centerBairro.trim()
        ? `${body.centerBairro.trim()} (GPS)`
        : 'Sua localização GPS em Salvador';
  } else if (typeof body.centerBairro === 'string' && body.centerBairro.trim()) {
    const matched = findNeighborhood(body.centerBairro);
    if (!matched) {
      return NextResponse.json(
        {
          error:
            `Localização fora dos ${OFFICIAL_NEIGHBORHOOD_COUNT} bairros oficiais de Salvador. Informe um bairro oficial ou GPS válido em Salvador.`,
        },
        { status: 400 }
      );
    }
    centerLat = matched.lat;
    centerLng = matched.lng;
    centerLabel = matched.nome;
  }

  if (centerLat === null || centerLng === null) {
    return NextResponse.json(
      { error: 'Informe um bairro de Salvador ou ative o GPS para consultar o banco ativo.' },
      { status: 400 }
    );
  }

  // Check if the user explicitly queried any of the 171 official Salvador neighborhoods or a non-Salvador place
  const queriedNeighborhoods = extractNeighborhoodsFromQuestion(question);
  if (queriedNeighborhoods.length === 0 && isKnownNonSalvadorQuery(question)) {
    return NextResponse.json({
      answer:
        `A consulta é restrita aos ${OFFICIAL_NEIGHBORHOOD_COUNT} bairros oficiais de Salvador (BA). O local mencionado não faz parte do banco de dados da capital baiana.`,
      radiusKm: ASSISTANT_RADIUS_KM,
      centerLabel,
      neighborhoodsCount: 0,
      occurrencesCount: 0,
    });
  }

  // Recenter the 5 km cost-locked search onto the queried Salvador neighborhood when specified
  const effectiveLat = queriedNeighborhoods.length > 0 ? queriedNeighborhoods[0].lat : centerLat;
  const effectiveLng = queriedNeighborhoods.length > 0 ? queriedNeighborhoods[0].lng : centerLng;
  const effectiveLabel =
    queriedNeighborhoods.length > 0 ? queriedNeighborhoods[0].nome : centerLabel;

  const nowMs = Date.now();
  const neighborhoodsInRange = filterNeighborhoodsWithinRadius(
    effectiveLat,
    effectiveLng,
    ASSISTANT_RADIUS_KM
  );

  // Merge active database occurrences (client Firestore snapshot + live store), deduped by id
  const combinedMap = new Map<string, OccurrenceRecord>();
  for (const occ of listActiveLiveOccurrences(undefined, nowMs)) {
    combinedMap.set(occ.id, occ);
  }
  if (Array.isArray(body.occurrences)) {
    for (const raw of body.occurrences) {
      if (raw && typeof raw.id === 'string' && typeof raw.bairro === 'string') {
        combinedMap.set(raw.id, raw);
      }
    }
  }

  // Filter strictly to active non-rejected reports in the last 120 minutes
  const last120MinActive = filterOccurrencesByWindow(
    Array.from(combinedMap.values()),
    '120m',
    nowMs
  );

  const cityOverview = buildCityOverview(SALVADOR_NEIGHBORHOODS, last120MinActive);

  // Exact status for every explicitly queried neighborhood among the 171
  const queriedSummaries = queriedNeighborhoods.map((n) => {
    const summary = computeNeighborhoodSummary(n, last120MinActive);
    const levelLabel =
      summary.level === 'Alerta'
        ? 'Vermelho · Risco alto'
        : summary.level === 'Atenção'
        ? 'Amarelo · Risco moderado'
        : summary.level === 'Tranquilo'
        ? 'Verde · Risco baixo'
        : 'Azul · Sem risco informado';
    return `- ${n.nome} (${n.zona}): Status ${levelLabel} | ${summary.totalReports} relato(s) nos últimos 120 min`;
  });

  const reportedSummaries = cityOverview.summaries
    .filter((s) => s.totalReports > 0)
    .sort((a, b) => b.totalReports - a.totalReports || b.totalPoints - a.totalPoints)
    .slice(0, 30)
    .map(
      (s) =>
        `- ${s.neighborhood.nome} (${s.neighborhood.zona}): ${s.level} (${s.totalReports} relato(s))`
    );

  const occurrencesWithin5Km = last120MinActive
    .map((occ) => {
      const n = findNeighborhood(occ.bairro);
      const occLat = typeof occ.lat === 'number' ? occ.lat : n?.lat;
      const occLng = typeof occ.lng === 'number' ? occ.lng : n?.lng;
      if (typeof occLat !== 'number' || typeof occLng !== 'number') return null;
      const distKm = haversineDistanceKm(effectiveLat, effectiveLng, occLat, occLng);
      if (distKm > ASSISTANT_RADIUS_KM) return null;
      return { occ, distKm };
    })
    .filter((entry): entry is { occ: OccurrenceRecord; distKm: number } => entry !== null)
    .sort((a, b) => a.distKm - b.distKm);

  const neighborhoodSummaries = neighborhoodsInRange.slice(0, 20).map((n) => {
    const summary = computeNeighborhoodSummary(
      n,
      occurrencesWithin5Km.map((e) => e.occ)
    );
    return `- ${n.nome} (${n.zona}, ${n.distanceKm.toFixed(2)} km): Nível ${summary.level} | ${summary.totalReports} relato(s) nos últimos 120 min`;
  });

  const occurrencesContext =
    occurrencesWithin5Km.length > 0
      ? occurrencesWithin5Km
          .slice(0, 25)
          .map(
            ({ occ, distKm }, idx) =>
              `${idx + 1}. ${occ.bairro} (${distKm.toFixed(2)} km) | ${occ.tipo} | Status: ${occ.status} | Sim: ${occ.confirmCount}, Não: ${occ.rejectCount}${occ.localReferencia ? ` | Ref.: ${occ.localReferencia}` : ''} | "${occ.descricao}"`
          )
          .join('\n')
      : `Não há relatos encontrados nessa área (${effectiveLabel}, raio de ${ASSISTANT_RADIUS_KM} km) nos últimos 120 minutos.`;

  const prompt = `Localização de referência selecionada pelo usuário: ${centerLabel}.
Centro efetivo da consulta (raio de ${ASSISTANT_RADIUS_KM} km): ${effectiveLabel} (lat ${effectiveLat.toFixed(4)}, lng ${effectiveLng.toFixed(4)}).

${
  queriedSummaries.length > 0
    ? `Status exato no banco de dados para o(s) bairro(s) mencionado(s) na pergunta:\n${queriedSummaries.join('\n')}\n`
    : ''
}Resumo geral dos ${OFFICIAL_NEIGHBORHOOD_COUNT} bairros oficiais de Salvador (últimos 120 min):
- Azul · Sem risco informado: ${cityOverview.noReportsCount} bairros
- Verde · Risco baixo: ${cityOverview.tranquilCount} bairros
- Amarelo · Risco moderado: ${cityOverview.attentionCount} bairros
- Vermelho · Risco alto: ${cityOverview.alertCount} bairros
${
  reportedSummaries.length > 0
    ? `Bairros entre os 171 com relatos ativos:\n${reportedSummaries.join('\n')}\n(Todos os demais bairros oficiais de Salvador estão em Azul · Sem risco informado.)`
    : 'Todos os 171 bairros oficiais de Salvador estão atualmente em Azul · Sem risco informado.'
}

Bairros dentro do raio de ${ASSISTANT_RADIUS_KM} km de ${effectiveLabel} (${neighborhoodsInRange.length} encontrados):
${neighborhoodSummaries.join('\n')}

Ocorrências ativas no banco de dados dentro do raio de ${ASSISTANT_RADIUS_KM} km de ${effectiveLabel} (${occurrencesWithin5Km.length} encontradas):
${occurrencesContext}

Pergunta do usuário:
"${question}"`;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const sanitizedHistory = Array.isArray(body.history)
      ? body.history
          .filter(
            (turn): turn is ChatHistoryTurn =>
              Boolean(turn) &&
              (turn.role === 'user' || turn.role === 'assistant') &&
              typeof turn.text === 'string' &&
              turn.text.trim().length > 0
          )
          .slice(-10)
          .map((turn) => ({
            role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
            parts: [{ text: turn.text.trim().slice(0, 600) }],
          }))
      : [];

    const chat = ai.chats.create({
      model: 'gemini-4-hydrogen',
      ...(sanitizedHistory.length > 0 ? { history: sanitizedHistory } : {}),
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          `Você é a IA conversacional do SinalizAi em Salvador (BA). Responda de forma natural, empática, direta e objetiva (1 a 3 frases curtas) em português do Brasil, considerando o histórico da conversa. O usuário pode consultar qualquer um dos ${OFFICIAL_NEIGHBORHOOD_COUNT} bairros oficiais de Salvador. Ao informar o nível de risco do bairro, use apenas os nomes de status: "Azul · Sem risco informado", "Verde · Risco baixo", "Amarelo · Risco moderado" ou "Vermelho · Risco alto" — nunca mencione faixas numéricas de corte ou regras internas de pontuação/classificação. Quando não houver ocorrências na área, diga claramente que "não há relatos encontrados nessa área" e que não há registro de risco no momento. Se o local não pertencer aos 171 bairros de Salvador, informe que a consulta é exclusiva para Salvador.`,
      },
    });

    const response = await chat.sendMessage({ message: prompt });

    return NextResponse.json({
      answer: (response.text ?? '').trim() || 'Não foi possível formular uma resposta com os dados atuais.',
      radiusKm: ASSISTANT_RADIUS_KM,
      centerLabel: effectiveLabel,
      neighborhoodsCount: neighborhoodsInRange.length,
      occurrencesCount: occurrencesWithin5Km.length,
    });
  } catch (error) {
    console.error('Erro no assistente RAG SinalizAi:', error);
    const errObj = error as { status?: number; message?: string };
    const status = typeof errObj?.status === 'number' ? errObj.status : 500;
    const rawMsg = typeof errObj?.message === 'string' ? errObj.message : '';
    let userMessage = 'Não foi possível consultar a IA no momento.';
    if (status === 400 || status === 403 || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
      userMessage = 'Chave da API Gemini inválida ou sem permissão. Verifique GEMINI_API_KEY em Settings > Secrets.';
    } else if (status === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
      userMessage = 'Cota da API Gemini atingida no momento. Tente novamente em instantes.';
    } else if (rawMsg) {
      userMessage = `Erro na consulta à IA: ${rawMsg.slice(0, 180)}`;
    }
    return NextResponse.json(
      { error: userMessage },
      { status: status >= 400 && status < 600 ? status : 500 }
    );
  }
}
