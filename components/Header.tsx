'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  onOpenReport: () => void;
}

export function Header({ onOpenReport }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#1E40AF]/95 text-white backdrop-blur-sm dark:border-[#1D367A] dark:bg-[#1E40AF]/95">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        <a
          href="#topo"
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#34F59D] rounded-md"
        >
          <BrandLogo variant="onDark" size="md" />
        </a>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#CBD7F6]"
        >
          <a
            href="#mapa"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#34F59D] hover:underline underline-offset-4"
          >
            Mapa
          </a>
          <a
            href="#bairros"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#34F59D] hover:underline underline-offset-4"
          >
            Bairros
          </a>
          <a
            href="#ocorrencias"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#34F59D] hover:underline underline-offset-4"
          >
            Ocorrências
          </a>
          <a
            href="#canais-oficiais"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#34F59D] hover:underline underline-offset-4"
          >
            Canais Oficiais
          </a>
        </nav>

        <button
          type="button"
          data-testid="header-report-button"
          onClick={onOpenReport}
          className="inline-flex items-center gap-2 rounded-full bg-[#22C55E] px-5 py-2 text-sm font-semibold text-[#1E40AF] shadow-[0_4px_14px_rgba(34,197,94,0.3)] transition-colors hover:bg-[#1EB354] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Registrar Ocorrência
        </button>
      </div>
    </header>
  );
}
