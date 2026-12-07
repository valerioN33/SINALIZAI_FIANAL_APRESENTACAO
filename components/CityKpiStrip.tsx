'use client';

import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, MapPin } from 'lucide-react';
import { CityOverview } from '@/lib/tranquility';

interface CityKpiStripProps {
  overview: CityOverview;
  onSelectNeighborhood: (nome: string) => void;
}

export function CityKpiStrip({ overview, onSelectNeighborhood }: CityKpiStripProps) {
  const topAlert = overview.topAlertNeighborhood;

  return (
    <section
      aria-label="Resumo da cidade"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="rounded-2xl border border-[#D6E0F5] bg-white p-5 shadow-[0_8px_24px_rgba(7,28,86,0.06)] dark:border-[#1D367A] dark:bg-[#1E40AF]">
        <div className="flex items-center justify-between text-xs font-medium text-[#1E40AF]/70 dark:text-[#CBD7F6]">
          <span>Bairros</span>
          <MapPin className="h-4 w-4 text-[#1E40AF] dark:text-[#CBD7F6]" aria-hidden="true" />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tabular-nums text-[#1E40AF] dark:text-white">
            {overview.monitoredNeighborhoods}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#D6E0F5] bg-gradient-to-br from-white via-[#F5F8FD] to-[#E8EEF8] p-5 shadow-[0_8px_24px_rgba(7,28,86,0.06)] dark:border-[#1D367A] dark:bg-none dark:bg-[#1E40AF]">
        <div className="flex items-center justify-between text-xs font-medium text-[#1E40AF]/70 dark:text-[#CBD7F6]">
          <span>Sem relatos</span>
          <CheckCircle2 className="h-4 w-4 text-[#1E40AF] dark:text-[#CBD7F6]" aria-hidden="true" />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tabular-nums text-[#1E40AF] dark:text-[#CBD7F6]">
            {overview.noReportsCount}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#D6E0F5] bg-white p-5 shadow-[0_8px_24px_rgba(7,28,86,0.06)] dark:border-[#1D367A] dark:bg-[#1E40AF]">
        <div className="flex items-center justify-between text-xs font-medium text-[#1E40AF]/70 dark:text-[#CBD7F6]">
          <span>Ocorrências</span>
          <Activity className="h-4 w-4 text-[#1E40AF] dark:text-[#CBD7F6]" aria-hidden="true" />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-bold tabular-nums text-[#1E40AF] dark:text-white">
            {overview.totalReports}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-[#D6E0F5] bg-white p-5 shadow-[0_8px_24px_rgba(7,28,86,0.06)] dark:border-[#1D367A] dark:bg-[#1E40AF]">
        <div className="flex items-center justify-between text-xs font-medium text-[#1E40AF]/70 dark:text-[#CBD7F6]">
          <span>Maior atenção</span>
          <AlertTriangle
            className={`h-4 w-4 ${
              topAlert && topAlert.level === 'Alerta'
                ? 'text-rose-600 dark:text-rose-400'
                : topAlert && topAlert.level === 'Atenção'
                ? 'text-amber-500 dark:text-amber-400'
                : 'text-[#16A34A] dark:text-[#34F59D]'
            }`}
            aria-hidden="true"
          />
        </div>
        {topAlert ? (
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectNeighborhood(topAlert.neighborhood.nome)}
              className="truncate text-left font-display text-lg font-bold text-[#1E40AF] underline-offset-4 hover:text-[#0C2978] hover:underline dark:text-white dark:hover:text-[#34F59D]"
            >
              {topAlert.neighborhood.nome}
            </button>
            <span
              className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                topAlert.level === 'Alerta'
                  ? 'text-rose-700 dark:text-rose-400'
                  : topAlert.level === 'Atenção'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-[#16A34A] dark:text-[#34F59D]'
              }`}
            >
              {topAlert.totalReports} {topAlert.totalReports === 1 ? 'relato' : 'relatos'}
            </span>
          </div>
        ) : (
          <div className="mt-2.5 text-sm font-semibold text-[#1E40AF] dark:text-[#CBD7F6]">
            Sem alertas
          </div>
        )}
      </div>
    </section>
  );
}
