'use client';

import React from 'react';
import { Phone } from 'lucide-react';
import { Channel3DSymbol, ChannelSymbolKey } from './Channel3DSymbols';

const OFFICIAL_CHANNELS: Array<{
  name: string;
  number: string;
  telHref: string;
  symbol: ChannelSymbolKey;
}> = [
  {
    name: 'Polícia Militar',
    number: '190',
    telHref: 'tel:190',
    symbol: 'police',
  },
  {
    name: 'Central da Mulher',
    number: '180',
    telHref: 'tel:180',
    symbol: 'woman',
  },
  {
    name: 'Disque Denúncia',
    number: '181',
    telHref: 'tel:181',
    symbol: 'megaphone',
  },
  {
    name: 'SAMU',
    number: '192',
    telHref: 'tel:192',
    symbol: 'medical',
  },
  {
    name: 'Bombeiros',
    number: '193',
    telHref: 'tel:193',
    symbol: 'fire',
  },
  {
    name: 'Fala Salvador',
    number: '156',
    telHref: 'tel:156',
    symbol: 'bulb',
  },
];

export function MethodologySection() {
  return (
    <section
      id="canais-oficiais"
      aria-label="Canais oficiais em Salvador"
      className="mx-auto w-full max-w-2xl"
    >
      <div
        data-testid="official-channels-card"
        className="flex flex-col rounded-2xl border border-[#1D367A]/40 bg-[#1E40AF] p-6 text-white shadow-[0_14px_34px_rgba(7,28,86,0.28)]"
      >
        <div className="h-[3px] w-8 rounded-full bg-[#22C55E]" aria-hidden="true" />
        <div className="mt-3">
          <h2 className="font-display text-base font-bold text-white">
            Canais Oficiais · Salvador
          </h2>
        </div>

        <ul className="mt-4 divide-y divide-white/10">
          {OFFICIAL_CHANNELS.map(({ name, number, telHref, symbol }) => (
            <li key={telHref}>
              <a
                href={telHref}
                aria-label={`Ligar para ${name} no ${number}`}
                className="group flex min-h-[56px] items-center justify-between gap-3 py-2.5 transition-colors hover:text-[#34F59D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34F59D]"
              >
                <span className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/15 transition-transform duration-150 group-hover:scale-105 group-hover:bg-white/[0.14]">
                    <Channel3DSymbol symbol={symbol} />
                  </span>
                  <span className="truncate text-sm font-semibold text-white group-hover:text-[#34F59D]">
                    {name}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 font-mono text-base font-bold tabular-nums text-[#34F59D]">
                  <span>{number}</span>
                  <Phone className="h-3.5 w-3.5 opacity-75 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
