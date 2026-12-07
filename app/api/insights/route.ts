import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

interface InsightReportItem {
  tipo: string;
  descricao: string;
  periodo?: string;
  localReferencia?: string;
}

interface InsightRequestBody {
  bairro: string;
  zona: string;
  level: string;
  tranquilityIndex: number;
  totalReports: number;
  totalPoints: number;
  recentReports: InsightReportItem[];
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return NextResponse.json(
      {
        error:
          'Chave da API Gemini não configurada no ambiente do servidor. Configure GEMINI_API_KEY para gerar resumos.',
      },
      { status: 503 }
    );
  }

  let body: InsightRequestBody;
  try {
    body = (await req.json()) as InsightRequestBody;
  } catch {
    return NextResponse.json({ error: 'Corpo da requisição inválido.' }, { status: 400 });
  }

  if (!body?.bairro || typeof body.bairro !== 'string') {
    return NextResponse.json({ error: 'Bairro obrigatório para análise.' }, { status: 400 });
  }

  const reportsSummary =
    Array.isArray(body.recentReports) && body.recentReports.length > 0
      ? body.recentReports
          .slice(0, 8)
          .map(
            (r, i) =>
              `${i + 1}. [${r.tipo}${r.periodo ? ` · ${r.periodo}` : ''}${
                r.localReferencia ? ` · Ref: ${r.localReferencia}` : ''
              }] ${r.descricao}`
          )
          .join('\n')
      : 'Não há relatos encontrados nessa área na janela selecionada.';

  const prompt = `Você é um analista de segurança urbana em Salvador (BA).
Gere um resumo curto e objetivo em português do Brasil para o bairro "${body.bairro}" (Macro-zona: ${body.zona}).
Dados atuais:
- Status: ${body.level}
- Índice: ${body.tranquilityIndex}/100
- Total de relatos: ${body.totalReports} (pontos: ${body.totalPoints})
Relatos recentes:
${reportsSummary}

Produza:
1. "resumoSituacao": texto bem objetivo (1 a 2 frases). Se total de relatos for 0, informe explicitamente que não há relatos encontrados nessa área e ressalte que a falta de relatos indica que não há crimes ou ocorrências do tipo registrados no momento.
2. "horariosAtencao": frase curta indicando períodos de atenção ou confirmando que não há relatos recentes nessa área.
3. "recomendacoes": exatamente 3 recomendações curtas e práticas de prevenção e mobilidade.`;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Responda sempre em português claro, respeitoso e prático, focado em prevenção urbana comunitária em Salvador (BA). Não invente estatísticas oficiais.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            resumoSituacao: { type: Type.STRING },
            horariosAtencao: { type: Type.STRING },
            recomendacoes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['resumoSituacao', 'horariosAtencao', 'recomendacoes'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return NextResponse.json({
      resumoSituacao: String(parsed.resumoSituacao ?? ''),
      horariosAtencao: String(parsed.horariosAtencao ?? ''),
      recomendacoes: Array.isArray(parsed.recomendacoes)
        ? parsed.recomendacoes.slice(0, 3).map((item: unknown) => String(item))
        : [],
    });
  } catch (error) {
    console.error('Erro ao gerar resumo Gemini:', error);
    return NextResponse.json(
      {
        error:
          'Não foi possível gerar o resumo inteligente agora. Verifique a chave GEMINI_API_KEY ou tente novamente em instantes.',
      },
      { status: 500 }
    );
  }
}
