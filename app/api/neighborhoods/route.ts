import { NextRequest, NextResponse } from 'next/server';
import { MACRO_ZONES, MacroZone, OFFICIAL_NEIGHBORHOOD_COUNT } from '@/lib/salvador-neighborhoods';
import { searchOfficialNeighborhoods } from '@/lib/live-store';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') ?? '';
  const zonaParam = searchParams.get('zona') ?? 'Todas';

  const zona: MacroZone | 'Todas' = MACRO_ZONES.includes(zonaParam as MacroZone)
    ? (zonaParam as MacroZone)
    : 'Todas';

  const result = searchOfficialNeighborhoods(q, zona);

  if (result.blocked) {
    return NextResponse.json(
      {
        error: result.reason,
        blocked: true,
        totalOfficial: OFFICIAL_NEIGHBORHOOD_COUNT,
        neighborhoods: [],
      },
      { status: 422 }
    );
  }

  return NextResponse.json({
    blocked: false,
    totalOfficial: OFFICIAL_NEIGHBORHOOD_COUNT,
    count: result.results.length,
    neighborhoods: result.results,
  });
}
