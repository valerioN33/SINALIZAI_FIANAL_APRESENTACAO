'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  NeighborhoodSummary,
  OCCURRENCE_TYPES,
  OccurrenceRecord,
  TranquilityLevel,
} from '@/lib/tranquility';
import {
  MACRO_ZONES,
  normalizeNeighborhoodName,
  validateNeighborhoodSearch,
} from '@/lib/salvador-neighborhoods';

interface NeighborhoodInspectorProps {
  selectedSummary: NeighborhoodSummary;
  allSummaries: NeighborhoodSummary[];
  neighborhoodOccurrences: OccurrenceRecord[];
  statusFilter: TranquilityLevel | 'Todos';
  isReadOnlyMode?: boolean;
  onStatusFilterChange: (level: TranquilityLevel | 'Todos') => void;
  onSelectNeighborhood: (nome: string) => void;
  onReportForNeighborhood: (nome: string) => void;
}

interface AiDigest {
  resumoSituacao: string;
  horariosAtencao: string;
  recomendacoes: string[];
}

export function NeighborhoodInspector({
  selectedSummary,
  allSummaries,
  neighborhoodOccurrences,
  statusFilter,
  isReadOnlyMode = false,
  onStatusFilterChange,
  onSelectNeighborhood,
  onReportForNeighborhood,
}: NeighborhoodInspectorProps) {
  const [activeTab, setActiveTab] = useState<'detalhes' | 'ranking'>('detalhes');
  const [rankingQuery, setRankingQuery] = useState('');
  const [digestState, setDigestState] = useState<{ bairro: string; data: AiDigest } | null>(null);
  const [digestLoading, setDigestLoading] = useState(false);
  const [digestErrorState, setDigestErrorState] = useState<{ bairro: string; message: string } | null>(null);

  const neighborhoodName = selectedSummary.neighborhood.nome;
  const digest = digestState?.bairro === neighborhoodName ? digestState.data : null;
  const digestError = digestErrorState?.bairro === neighborhoodName ? digestErrorState.message : null;

  const handleGenerateDigest = async () => {
    const targetBairro = selectedSummary.neighborhood.nome;
    setDigestLoading(true);
    setDigestErrorState(null);
    try {
      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bairro: targetBairro,
          zona: selectedSummary.neighborhood.zona,
          level: selectedSummary.level,
          tranquilityIndex: selectedSummary.tranquilityIndex,
          totalReports: selectedSummary.totalReports,
          totalPoints: selectedSummary.totalPoints,
          recentReports: neighborhoodOccurrences.slice(0, 6).map((r) => ({
            tipo: r.tipo,
            descricao: r.descricao,
            periodo: r.periodo,
            localReferencia: r.localReferencia,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setDigestErrorState({
          bairro: targetBairro,
          message: data?.error || 'Não foi possível gerar o resumo inteligente.',
        });
      } else {
        setDigestState({ bairro: targetBairro, data: data as AiDigest });
      }
    } catch {
      setDigestErrorState({
        bairro: targetBairro,
        message: 'Falha de rede ao consultar o resumo inteligente.',
      });
    } finally {
      setDigestLoading(false);
    }
  };

  const rankingValidation = validateNeighborhoodSearch(rankingQuery);
  const queryMatchesAnyZone = MACRO_ZONES.some((z) =>
    normalizeNeighborhoodName(z).includes(normalizeNeighborhoodName(rankingQuery))
  );
  const rankingSearchBlocked = rankingValidation.blocked && !queryMatchesAnyZone;

  const sortedRanking = (rankingSearchBlocked ? [] : [...allSummaries])
    .filter((s) => {
      if (statusFilter !== 'Todos' && s.level !== statusFilter) return false;
      const q = normalizeNeighborhoodName(rankingQuery);
      if (!q) return true;
      return (
        s.neighborhood.normalizado.includes(q) ||
        normalizeNeighborhoodName(s.neighborhood.zona).includes(q)
      );
    })
    .sort((a, b) => {
      if (b.totalReports !== a.totalReports) return b.totalReports - a.totalReports;
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return a.neighborhood.nome.localeCompare(b.neighborhood.nome, 'pt-BR');
    });

  const statusTone =
    selectedSummary.level === 'Alerta'
      ? 'text-rose-700 dark:text-rose-400'
      : selectedSummary.level === 'Atenção'
      ? 'text-amber-700 dark:text-amber-400'
      : selectedSummary.level === 'Tranquilo'
      ? 'text-[#16A34A] dark:text-[#34F59D]'
      : 'text-[#1E40AF] dark:text-[#CBD7F6]';

  const StatusIcon =
    selectedSummary.level === 'Alerta'
      ? ShieldAlert
      : selectedSummary.level === 'Atenção'
      ? AlertTriangle
      : selectedSummary.level === 'Tranquilo'
      ? CheckCircle2
      : Info;

  return (
    <aside
      id="bairros"
      aria-label="Detalhes e ranking dos bairros"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#D6E0F5] bg-white shadow-[0_8px_28px_rgba(7,28,86,0.06)] dark:border-[#1D367A] dark:bg-[#1E40AF]"
    >
      {/* Segmented Control */}
      <div className="border-b border-[#D6E0F5] bg-[#EFF3FA] p-2.5 dark:border-[#1D367A] dark:bg-[#1E40AF]">
        <div
          role="tablist"
          aria-label="Visualização do painel de bairros"
          className="grid grid-cols-2 gap-1 rounded-full border border-[#D6E0F5] bg-white p-1 dark:border-[#1D367A] dark:bg-[#1E40AF]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'detalhes'}
            onClick={() => setActiveTab('detalhes')}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'detalhes'
                ? 'bg-[#1E40AF] text-white shadow-sm dark:bg-[#22C55E] dark:text-[#1E40AF]'
                : 'text-[#1E40AF]/75 hover:text-[#1E40AF] dark:text-[#CBD7F6] dark:hover:text-white'
            }`}
          >
            Detalhes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ranking'}
            onClick={() => setActiveTab('ranking')}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'ranking'
                ? 'bg-[#1E40AF] text-white shadow-sm dark:bg-[#22C55E] dark:text-[#1E40AF]'
                : 'text-[#1E40AF]/75 hover:text-[#1E40AF] dark:text-[#CBD7F6] dark:hover:text-white'
            }`}
          >
            Ranking
          </button>
        </div>
      </div>

      {activeTab === 'detalhes' ? (
        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-[#D6E0F5]/80 pb-3.5 dark:border-[#1D367A]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1E40AF]/75 dark:text-[#CBD7F6]">
                  {selectedSummary.neighborhood.zona}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#1E40AF] dark:text-white">
                  {selectedSummary.neighborhood.nome}
                </h2>
                <div className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${statusTone}`}>
                  <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{selectedSummary.level}</span>
                  <span className="text-slate-300 dark:text-[#1D367A]" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-normal text-slate-600 tabular-nums dark:text-[#CBD7F6]">
                    {selectedSummary.totalReports}{' '}
                    {selectedSummary.totalReports === 1 ? 'relato' : 'relatos'} ({selectedSummary.totalPoints} pts)
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0 rounded-xl bg-gradient-to-br from-[#EFF3FA] to-[#E8FAEF] px-3.5 py-2 dark:bg-none dark:bg-[#1E40AF]">
                <span className="block text-[11px] font-medium text-[#1E40AF]/70 dark:text-[#CBD7F6]">Índice</span>
                <span className="font-mono text-2xl font-bold tabular-nums text-[#1E40AF] dark:text-white">
                  {selectedSummary.tranquilityIndex}
                </span>
                <span className="font-mono text-xs text-[#1E40AF]/60 dark:text-[#A3B6EB]">/100</span>
              </div>
            </div>

            {selectedSummary.dominantPeriod && (
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#CBD7F6]">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>
                  Pico:{' '}
                  <strong className="font-semibold text-[#1E40AF] dark:text-white">
                    {selectedSummary.dominantPeriod}
                  </strong>
                </span>
              </div>
            )}

            {selectedSummary.pendingReports > 0 && (
              <p className="text-xs font-medium text-[#1E40AF] dark:text-[#CBD7F6]">
                {selectedSummary.pendingReports} em votação
              </p>
            )}

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[#1E40AF] dark:text-[#CBD7F6]">
                Ocorrências por tipo
              </h3>
              <div className="space-y-2">
                {OCCURRENCE_TYPES.map((meta) => {
                  const count = selectedSummary.byType[meta.tipo] ?? 0;
                  const maxPossible = Math.max(selectedSummary.totalReports, 1);
                  const pct = Math.round((count / maxPossible) * 100);
                  return (
                    <div key={meta.tipo} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-[#CBD7F6]">
                          {meta.tipo}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[#1E40AF] dark:text-white">
                          {count}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFF3FA] dark:bg-[#1E40AF]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            meta.severidade === 'Alta'
                              ? 'bg-rose-600'
                              : meta.severidade === 'Média'
                              ? 'bg-amber-500'
                              : 'bg-[#1E40AF] dark:bg-[#CBD7F6]'
                          }`}
                          style={{ width: `${count > 0 ? Math.max(pct, 8) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#D6E0F5] bg-gradient-to-br from-[#EFF3FA] to-[#E8FAEF] p-3.5 dark:border-[#1D367A] dark:bg-none dark:bg-[#1E40AF]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#1E40AF] dark:text-white">
                  Resumo IA
                </h3>
                <button
                  type="button"
                  onClick={handleGenerateDigest}
                  disabled={digestLoading}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D6E0F5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E40AF] shadow-xs transition-colors hover:bg-[#EFF3FA] disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-white dark:hover:bg-[#0C2978]"
                >
                  {digestLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#34F59D]" aria-hidden="true" />
                  )}
                  {digestLoading ? 'Analisando...' : 'Gerar'}
                </button>
              </div>

              {digestError && (
                <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                  {digestError}
                </p>
              )}

              {digest && (
                <div className="mt-3 space-y-2 rounded-lg bg-white/85 p-3 text-xs text-slate-700 dark:bg-[#1E40AF]/90 dark:text-[#CBD7F6]">
                  <p className="leading-relaxed">{digest.resumoSituacao}</p>
                  {digest.horariosAtencao && (
                    <p className="font-semibold text-[#1E40AF] dark:text-white">
                      Atenção: {digest.horariosAtencao}
                    </p>
                  )}
                  {digest.recomendacoes.length > 0 && (
                    <ul className="list-disc space-y-1 pl-4 text-slate-600 dark:text-[#CBD7F6]">
                      {digest.recomendacoes.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 pt-2">
            <button
              type="button"
              onClick={() => onReportForNeighborhood(selectedSummary.neighborhood.nome)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1E40AF] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(7,28,86,0.22)] transition-colors hover:bg-[#0C2978] dark:bg-[#22C55E] dark:text-[#1E40AF] dark:hover:bg-[#1EB354]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {isReadOnlyMode
                ? `Modo Leitura · ${selectedSummary.neighborhood.nome}`
                : `Registrar em ${selectedSummary.neighborhood.nome}`}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col p-4">
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E40AF]/50 dark:text-[#A3B6EB]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={rankingQuery}
                onChange={(e) => setRankingQuery(e.target.value)}
                placeholder="Buscar bairro ou zona..."
                aria-label="Buscar bairro no ranking"
                className="w-full rounded-full border border-[#D6E0F5] bg-[#EFF3FA] py-2 pl-10 pr-4 text-sm text-[#1E40AF] placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:outline-none dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['Todos', 'Alerta', 'Atenção', 'Tranquilo', 'Sem relatos'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onStatusFilterChange(lvl)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    statusFilter === lvl
                      ? 'bg-[#1E40AF] text-white dark:bg-[#22C55E] dark:text-[#1E40AF]'
                      : 'bg-[#EFF3FA] text-[#1E40AF]/75 hover:text-[#1E40AF] dark:bg-[#1E40AF] dark:text-[#CBD7F6] dark:hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 max-h-[430px] divide-y divide-[#D6E0F5]/60 overflow-y-auto dark:divide-[#1D367A]">
            {rankingSearchBlocked ? (
              <div
                data-testid="ranking-search-blocked"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                {rankingValidation.reason}
              </div>
            ) : sortedRanking.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-[#A3B6EB]">
                Nenhum bairro encontrado com esses filtros.
              </div>
            ) : (
              sortedRanking.map((item) => {
                const isSelected = item.neighborhood.nome === selectedSummary.neighborhood.nome;
                const levelTextColor =
                  item.level === 'Alerta'
                    ? 'text-rose-700 dark:text-rose-400'
                    : item.level === 'Atenção'
                    ? 'text-amber-700 dark:text-amber-400'
                    : item.level === 'Tranquilo'
                    ? 'text-[#16A34A] dark:text-[#34F59D]'
                    : 'text-[#1E40AF] dark:text-[#CBD7F6]';

                return (
                  <button
                    key={item.neighborhood.normalizado}
                    type="button"
                    onClick={() => {
                      onSelectNeighborhood(item.neighborhood.nome);
                      setActiveTab('detalhes');
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-[#EFF3FA] dark:hover:bg-[#0C2978]/50 ${
                      isSelected ? 'bg-[#E3EBF9] dark:bg-[#0C2978]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1E40AF] dark:text-white">
                        {item.neighborhood.nome}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-[#A3B6EB]">
                        {item.neighborhood.zona} · {item.totalReports}{' '}
                        {item.totalReports === 1 ? 'relato' : 'relatos'} ({item.totalPoints} pts)
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-semibold ${levelTextColor}`}>{item.level}</p>
                      <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-[#A3B6EB]">
                        {item.tranquilityIndex}/100
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
