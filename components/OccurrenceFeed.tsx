'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Loader2,
  MapPin,
  Plus,
  Search,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import {
  OCCURRENCE_TYPES,
  OccurrenceRecord,
  OccurrenceType,
  VoteChoice,
  getApprovalStats,
} from '@/lib/tranquility';
import {
  isKnownNonSalvadorQuery,
  normalizeNeighborhoodName,
} from '@/lib/salvador-neighborhoods';

interface OccurrenceFeedProps {
  occurrences: OccurrenceRecord[];
  selectedNeighborhoodName: string;
  currentVoterId: string | null;
  votingOccurrenceId: string | null;
  isReadOnlyMode?: boolean;
  loading: boolean;
  nowMs: number;
  onSelectNeighborhood: (nome: string) => void;
  onOpenReport: () => void;
  onVote: (occurrenceId: string, vote: VoteChoice) => Promise<void>;
}

function formatRelativeTime(createdAtMs: number, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - createdAtMs);
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Agora mesmo';
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Há ${diffDays} ${diffDays === 1 ? 'dia' : 'dias'}`;
}

export function OccurrenceFeed({
  occurrences,
  selectedNeighborhoodName,
  currentVoterId,
  votingOccurrenceId,
  isReadOnlyMode = false,
  loading,
  nowMs,
  onSelectNeighborhood,
  onOpenReport,
  onVote,
}: OccurrenceFeedProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<OccurrenceType | 'Todos'>('Todos');
  const [onlySelectedBairro, setOnlySelectedBairro] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);

  const blockedCitySearch = isKnownNonSalvadorQuery(searchTerm);

  const filtered = useMemo(() => {
    if (blockedCitySearch) return [];
    const q = normalizeNeighborhoodName(searchTerm);
    return [...occurrences]
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .filter((occ) => {
        if (onlySelectedBairro && occ.bairro !== selectedNeighborhoodName) return false;
        if (onlyMine && currentVoterId && occ.userId !== currentVoterId) return false;
        if (typeFilter !== 'Todos' && occ.tipo !== typeFilter) return false;
        if (!q) return true;
        return (
          occ.bairroNormalizado.includes(q) ||
          normalizeNeighborhoodName(occ.descricao).includes(q) ||
          normalizeNeighborhoodName(occ.localReferencia ?? '').includes(q)
        );
      });
  }, [occurrences, searchTerm, blockedCitySearch, typeFilter, onlySelectedBairro, onlyMine, selectedNeighborhoodName, currentVoterId]);

  return (
    <section
      id="ocorrencias"
      aria-label="Ocorrências comunitárias e moderação por votação Sim e Não"
      className="overflow-hidden rounded-2xl border border-[#D6E0F5] bg-white shadow-[0_8px_28px_rgba(7,28,86,0.06)] dark:border-[#1D367A] dark:bg-[#1E40AF]"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#1E40AF] px-5 py-4 text-white dark:border-[#1D367A] dark:bg-[#1E40AF]">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Ocorrências
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlySelectedBairro((v) => !v)}
            aria-pressed={onlySelectedBairro}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              onlySelectedBairro
                ? 'border-[#22C55E] bg-[#22C55E] text-[#1E40AF]'
                : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Apenas {selectedNeighborhoodName}
          </button>

          {currentVoterId && (
            <button
              type="button"
              onClick={() => setOnlyMine((v) => !v)}
              aria-pressed={onlyMine}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                onlyMine
                  ? 'border-[#22C55E] bg-[#22C55E] text-[#1E40AF]'
                  : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Meus relatos
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 border-b border-[#D6E0F5] bg-[#EFF3FA] px-5 py-3 md:flex-row md:items-center md:justify-between dark:border-[#1D367A] dark:bg-[#1E40AF]">
        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E40AF]/50 dark:text-[#A3B6EB]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar por bairro, rua ou relato..."
            aria-label="Filtrar ocorrências"
            className="w-full rounded-full border border-[#D6E0F5] bg-white py-1.5 pl-10 pr-4 text-sm text-[#1E40AF] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setTypeFilter('Todos')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              typeFilter === 'Todos'
                ? 'bg-[#1E40AF] text-white dark:bg-[#22C55E] dark:text-[#1E40AF]'
                : 'text-[#1E40AF]/75 hover:bg-[#D6E0F5]/60 dark:text-[#CBD7F6] dark:hover:bg-[#0C2978]'
            }`}
          >
            Todos
          </button>
          {OCCURRENCE_TYPES.map((meta) => (
            <button
              key={meta.tipo}
              type="button"
              onClick={() => setTypeFilter(meta.tipo)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === meta.tipo
                  ? 'bg-[#1E40AF] text-white dark:bg-[#22C55E] dark:text-[#1E40AF]'
                  : 'text-[#1E40AF]/75 hover:bg-[#D6E0F5]/60 dark:text-[#CBD7F6] dark:hover:bg-[#0C2978]'
              }`}
            >
              {meta.tipo}
            </button>
          ))}
        </div>
      </div>

      {/* Feed Content */}
      {loading ? (
        <div className="divide-y divide-slate-100 px-5 dark:divide-[#1D367A]">
          {[1, 2, 3].map((row) => (
            <div key={row} className="space-y-2 py-4">
              <div className="h-4 w-48 animate-pulse rounded bg-slate-200 dark:bg-[#0C2978]" />
              <div className="h-4 w-full max-w-xl animate-pulse rounded bg-slate-100 dark:bg-[#0C2978]/70" />
            </div>
          ))}
        </div>
      ) : blockedCitySearch ? (
        <div
          className="px-6 py-10 text-center"
          data-testid="blocked-feed-search"
        >
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-400">
            Apenas bairros de Salvador
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-6 py-10 text-center" data-testid="empty-occurrence-feed">
          <p className="text-sm font-medium text-[#1E40AF] dark:text-white">
            Sem relatos
          </p>
          {!isReadOnlyMode && (
            <button
              type="button"
              onClick={onOpenReport}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0C2978] dark:bg-[#22C55E] dark:text-[#1E40AF] dark:hover:bg-[#1EB354]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Registrar ocorrência
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-[#D6E0F5]/70 dark:divide-[#1D367A]" data-testid="occurrence-list">
          {filtered.map((occ) => {
            const weight = occ.peso ?? occ.pontos;
            const severityText =
              weight >= 3
                ? 'text-rose-700 dark:text-rose-400'
                : weight === 2
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-[#1E40AF] dark:text-[#CBD7F6]';

            const stats = getApprovalStats(occ.confirmCount, occ.rejectCount);
            const isAuthor = Boolean(currentVoterId && occ.userId === currentVoterId);
            const isVotingThis = votingOccurrenceId === occ.id;

            return (
              <li
                key={occ.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F5F8FD] dark:hover:bg-[#0C2978]/35"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-[#A3B6EB]">
                      <button
                        type="button"
                        onClick={() => onSelectNeighborhood(occ.bairro)}
                        className="inline-flex items-center gap-1 font-bold text-[#1E40AF] underline-offset-4 hover:text-[#0C2978] hover:underline dark:text-white dark:hover:text-[#34F59D]"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#34F59D]" aria-hidden="true" />
                        {occ.bairro}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${severityText}`}>{occ.tipo}</span>
                      {occ.periodo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{occ.periodo}</span>
                        </>
                      )}
                      {occ.localReferencia && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Ref.: {occ.localReferencia}</span>
                        </>
                      )}
                    </div>

                    <p className="text-sm leading-relaxed text-slate-800 dark:text-[#E8EEFA]">
                      {occ.descricao}
                    </p>

                    <p className="text-xs text-slate-500 dark:text-[#A3B6EB]">
                      Por {occ.userName}
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      {formatRelativeTime(occ.createdAtMs, nowMs)}
                      {typeof occ.gpsDistanceKm === 'number' && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>GPS {occ.gpsDistanceKm.toFixed(2)} km</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#1E40AF] dark:text-[#CBD7F6]">
                      Peso {weight}
                    </span>

                    {occ.status === 'confirmed' ? (
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#16A34A] dark:text-[#34F59D]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Confirmada
                      </span>
                    ) : (
                      <span className="font-mono text-xs font-medium tabular-nums text-amber-700 dark:text-amber-400">
                        Em votação
                      </span>
                    )}
                  </div>
                </div>

                {/* Voting Progress Bar Row */}
                <div className="flex flex-col gap-2.5 border-t border-[#D6E0F5]/60 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#1D367A]">
                  <div className="flex flex-1 items-center gap-3">
                    <div className="relative h-2 w-full max-w-xs overflow-hidden rounded-full bg-[#EFF3FA] dark:bg-[#1E40AF]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          occ.status === 'confirmed' ? 'bg-[#22C55E]' : 'bg-amber-500'
                        }`}
                        style={{ width: `${stats.approvalPercent}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#1E40AF]/75 dark:text-[#CBD7F6]">
                      {stats.approvalPercent}% Sim ({occ.confirmCount}/{stats.totalVotes})
                    </span>
                  </div>

                  {isAuthor ? (
                    <span className="text-xs text-slate-500 dark:text-[#A3B6EB]">
                      Seu relato · em votação
                    </span>
                  ) : isReadOnlyMode ? (
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      Modo Leitura
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isVotingThis}
                        onClick={() => void onVote(occ.id, 'confirm')}
                        aria-pressed={occ.myVote === 'confirm'}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                          occ.myVote === 'confirm'
                            ? 'border-[#22C55E] bg-[#22C55E] text-[#1E40AF]'
                            : 'border-[#D6E0F5] bg-white text-[#1E40AF] hover:border-[#22C55E] hover:text-[#16A34A] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#CBD7F6] dark:hover:border-[#34F59D] dark:hover:text-[#34F59D]'
                        }`}
                      >
                        {isVotingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : occ.myVote === 'confirm' ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Sim ({occ.confirmCount})
                      </button>

                      <button
                        type="button"
                        disabled={isVotingThis}
                        onClick={() => void onVote(occ.id, 'reject')}
                        aria-pressed={occ.myVote === 'reject'}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                          occ.myVote === 'reject'
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-[#D6E0F5] bg-white text-[#1E40AF] hover:border-rose-500 hover:text-rose-700 dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#CBD7F6] dark:hover:border-rose-500 dark:hover:text-rose-400'
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                        Não ({occ.rejectCount})
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
