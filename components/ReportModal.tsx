'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  LightbulbOff,
  Loader2,
  MapPin,
  Navigation,
  Search,
  ShieldAlert,
  Siren,
  Volume2,
  X,
} from 'lucide-react';
import {
  MAX_REPORT_GPS_RADIUS_KM,
  SALVADOR_NEIGHBORHOODS,
  findNeighborhood,
  haversineDistanceKm,
  normalizeNeighborhoodName,
  validateNeighborhoodSearch,
} from '@/lib/salvador-neighborhoods';
import {
  BLUEPRINT_LIMITS,
  OCCURRENCE_TYPES,
  OCCURRENCE_WEIGHTS,
  OccurrencePeriod,
  OccurrenceType,
  ValidatedOccurrencePayload,
  validateOccurrenceInput,
} from '@/lib/tranquility';

interface ReportModalProps {
  isOpen: boolean;
  defaultBairro: string;
  isAuthenticated: boolean;
  reputationScore: number;
  isReputationBlocked: boolean;
  isReadOnlyMode: boolean;
  readOnlyReason?: string;
  onClose: () => void;
  onSubmitOccurrence: (payload: ValidatedOccurrencePayload) => Promise<void>;
}

const QUICK_DESCRIPTIONS_BY_TYPE: Record<OccurrenceType, string[]> = {
  'Troca de tiros': [
    'Troca de tiros agora',
    'Barulho de vários tiros',
    'Confronto próximo à via',
  ],
  'Disparo de arma de fogo': [
    'Barulho de tiro ouvido agora',
    'Disparos próximos ao local',
    'Tiros ouvidos na rua',
  ],
  Assalto: [
    'Movimentação suspeita de assalto',
    'Assalto acontecendo agora',
    'Tentativa de assalto na via',
  ],
  'Iluminação ruim': [
    'Poste apagado na rua',
    'Trecho muito escuro',
  ],
  Outros: [
    'Movimentação suspeita no local',
    'Situação de risco na via',
  ],
};

function getCurrentPeriod(): OccurrencePeriod {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Manhã';
  if (hour >= 12 && hour < 18) return 'Tarde';
  if (hour >= 18 && hour < 24) return 'Noite';
  return 'Madrugada';
}

function getTypeIcon(tipo: OccurrenceType) {
  switch (tipo) {
    case 'Troca de tiros':
      return Siren;
    case 'Disparo de arma de fogo':
      return Volume2;
    case 'Assalto':
      return ShieldAlert;
    case 'Iluminação ruim':
      return LightbulbOff;
    case 'Outros':
    default:
      return AlertTriangle;
  }
}

export function ReportModal(props: ReportModalProps) {
  if (!props.isOpen) return null;
  return <ReportModalForm key={props.defaultBairro || 'Barra'} {...props} />;
}

function ReportModalForm({
  defaultBairro,
  reputationScore,
  isReputationBlocked,
  isReadOnlyMode,
  readOnlyReason,
  onClose,
  onSubmitOccurrence,
}: ReportModalProps) {
  const initialBairro = defaultBairro || 'Barra';
  const [bairroInput, setBairroInput] = useState(initialBairro);
  const [bairro, setBairro] = useState(initialBairro);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const manualBairroEditedRef = useRef(false);

  const [tipo, setTipo] = useState<OccurrenceType>('Assalto');
  const [localReferencia, setLocalReferencia] = useState('');
  const [descricao, setDescricao] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(
    null
  );
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  const bairroSearch = useMemo(
    () => validateNeighborhoodSearch(bairroInput),
    [bairroInput]
  );

  const bairroSuggestions = useMemo(() => {
    if (bairroSearch.blocked) return [];
    const results = bairroInput.trim() ? bairroSearch.results : SALVADOR_NEIGHBORHOODS;
    if (!gpsCoords) return results.slice(0, 6);

    const norm = normalizeNeighborhoodName(bairroInput);
    return [...results]
      .sort((a, b) => {
        const aStarts = norm ? a.normalizado.startsWith(norm) : false;
        const bStarts = norm ? b.normalizado.startsWith(norm) : false;
        if (aStarts !== bStarts) return aStarts ? -1 : 1;
        const dA = haversineDistanceKm(gpsCoords.lat, gpsCoords.lng, a.lat, a.lng);
        const dB = haversineDistanceKm(gpsCoords.lat, gpsCoords.lng, b.lat, b.lng);
        return dA - dB;
      })
      .slice(0, 6);
  }, [bairroSearch, bairroInput, gpsCoords]);

  const resolvedTypedNeighborhood = useMemo(
    () => findNeighborhood(bairroInput),
    [bairroInput]
  );

  const selectedNeighborhood = useMemo(
    () => resolvedTypedNeighborhood ?? (bairroInput.trim() ? undefined : findNeighborhood(bairro)),
    [resolvedTypedNeighborhood, bairroInput, bairro]
  );

  const gpsDistanceKm = useMemo(() => {
    if (!gpsCoords || !selectedNeighborhood) return null;
    return haversineDistanceKm(
      gpsCoords.lat,
      gpsCoords.lng,
      selectedNeighborhood.lat,
      selectedNeighborhood.lng
    );
  }, [gpsCoords, selectedNeighborhood]);

  const canSubmitWithSelectedNeighborhood = Boolean(selectedNeighborhood && !bairroSearch.blocked);

  const applyGpsCoordinates = useCallback((pos: GeolocationPosition) => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    setGpsCoords({
      lat,
      lng,
      accuracy: Math.round(pos.coords.accuracy),
    });
    setGpsStatus('ready');
    setGpsMessage(null);

    if (!manualBairroEditedRef.current) {
      let nearestName: string | null = null;
      let nearestDist = Infinity;
      for (const n of SALVADOR_NEIGHBORHOODS) {
        const dist = haversineDistanceKm(lat, lng, n.lat, n.lng);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestName = n.nome;
        }
      }
      if (nearestName && nearestDist <= MAX_REPORT_GPS_RADIUS_KM) {
        setBairro(nearestName);
        setBairroInput(nearestName);
      }
    }
  }, []);

  const requestGpsLock = useCallback(() => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('error');
      setGpsMessage('GPS indisponível no navegador. O envio continua liberado.');
      return;
    }
    setGpsStatus('locating');
    setGpsMessage('Buscando localização (opcional)...');
    navigator.geolocation.getCurrentPosition(
      (pos) => applyGpsCoordinates(pos),
      () => {
        setGpsStatus('error');
        setGpsMessage('Trava de GPS desativada · Bairro selecionado manualmente.');
      },
      { enableHighAccuracy: false, timeout: 6_000, maximumAge: 30_000 }
    );
  }, [applyGpsCoordinates]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleSelectTipo = (nextTipo: OccurrenceType) => {
    setTipo(nextTipo);
    if (errors.tipo) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.tipo;
        return next;
      });
    }
  };

  const handleQuickPhrase = (phrase: string) => {
    setDescricao(phrase);
    if (errors.descricao) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.descricao;
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyMode) {
      setErrors({
        form:
          readOnlyReason ||
          'Conta em Modo Leitura após 90 dias sem assinatura. Ative um plano em Minha Conta para emitir novos alertas.',
      });
      return;
    }

    if (isReputationBlocked) {
      setErrors({
        form: `Sua reputação atual é ${reputationScore.toFixed(1)} estrelas (<= 2.0). Novos envios estão bloqueados.`,
      });
      return;
    }

    if (bairroSearch.blocked) {
      setErrors({
        bairro: bairroSearch.reason || 'Apenas os 171 bairros oficiais de Salvador são permitidos.',
      });
      return;
    }

    const effectiveBairro = resolvedTypedNeighborhood?.nome ?? (bairroInput.trim() ? '' : bairro);
    if (!effectiveBairro) {
      setErrors({
        bairro: 'Selecione um bairro de Salvador na lista de sugestões.',
      });
      return;
    }

    const result = validateOccurrenceInput({
      bairro: effectiveBairro,
      tipo,
      peso: OCCURRENCE_WEIGHTS[tipo],
      descricao,
      localReferencia,
      periodo: getCurrentPeriod(),
      lat: gpsCoords?.lat,
      lng: gpsCoords?.lng,
    });

    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      await onSubmitOccurrence(result.payload);
      setDescricao('');
      setLocalReferencia('');
      setBairroInput('');
      onClose();
    } catch (err) {
      let friendlyMsg = 'Não foi possível publicar o alerta. Tente novamente.';
      if (err instanceof Error) {
        const trimmed = err.message.trim();
        if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
          friendlyMsg =
            'Não foi possível salvar no banco de dados agora. Recarregue a página e tente novamente.';
        } else {
          friendlyMsg = err.message;
        }
      }
      setErrors({ form: friendlyMsg });
    } finally {
      setSubmitting(false);
    }
  };

  const blockedFromPosting = isReadOnlyMode || isReputationBlocked;
  const quickPhrases = QUICK_DESCRIPTIONS_BY_TYPE[tipo] ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E40AF]/75 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="flex max-h-[82svh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#D6E0F5] bg-white shadow-[0_24px_60px_rgba(7,28,86,0.45)] dark:border-[#1D367A] dark:bg-[#1E40AF]">
        {/* Clean Header */}
        <div className="flex shrink-0 items-center justify-between bg-[#1E40AF] px-5 py-3.5 text-white border-b border-white/10">
          <h2
            id="report-modal-title"
            className="font-display text-base font-bold text-white sm:text-lg"
          >
            Registrar ocorrência
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de registro"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#CBD7F6] transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden" noValidate>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {isReadOnlyMode && (
              <div
                data-testid="report-readonly-blocked"
                className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Conta em Modo Leitura. Ative uma assinatura em Minha Conta para publicar alertas.</span>
              </div>
            )}

            {isReputationBlocked && (
              <div
                data-testid="report-reputation-blocked"
                className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Envio bloqueado pela reputação ({reputationScore.toFixed(1)} ★).</span>
              </div>
            )}

            {errors.form && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200">
                {errors.form}
              </div>
            )}

            {/* Bairro Autocomplete + GPS Status */}
            <div data-testid="gps-lock-box" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="report-bairro-input"
                  className="block text-xs font-semibold text-[#1E40AF] dark:text-[#E8EEFA]"
                >
                  Bairro em Salvador
                </label>
                <button
                  type="button"
                  onClick={requestGpsLock}
                  disabled={gpsStatus === 'locating'}
                  data-testid="gps-verify-button"
                  className="inline-flex items-center gap-1 rounded-full border border-[#D6E0F5] bg-[#EFF3FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E40AF] transition-colors hover:bg-[#E3EBF9] disabled:opacity-60 dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA]"
                >
                  {gpsStatus === 'locating' ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                  )}
                  {gpsCoords ? 'Atualizar GPS' : 'Usar GPS (opcional)'}
                </button>
              </div>

              <div>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1E40AF] dark:text-[#34F59D]"
                    aria-hidden="true"
                  />
                  <input
                    id="report-bairro-input"
                    data-testid="report-bairro-input"
                    type="text"
                    role="combobox"
                    aria-autocomplete="list"
                    autoComplete="off"
                    value={bairroInput}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      manualBairroEditedRef.current = true;
                      setBairroInput(val);
                      setShowSuggestions(true);
                      const exact = findNeighborhood(val);
                      if (exact) {
                        setBairro(exact.nome);
                      }
                      if (errors.bairro) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next.bairro;
                          return next;
                        });
                      }
                    }}
                    placeholder="Digite o bairro (ex.: Barra, Pituba)..."
                    aria-label="Digite o bairro de Salvador"
                    aria-expanded={showSuggestions && bairroSuggestions.length > 0 && !resolvedTypedNeighborhood}
                    aria-controls="report-bairro-suggestions"
                    className="w-full min-h-[44px] rounded-xl border border-[#D6E0F5] bg-[#F5F8FD] py-2 pl-10 pr-10 text-sm font-medium text-[#1E40AF] placeholder:font-normal placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:outline-none dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-white"
                  />
                  {bairroInput && (
                    <button
                      type="button"
                      aria-label="Limpar bairro"
                      data-testid="clear-report-bairro"
                      onClick={() => {
                        manualBairroEditedRef.current = true;
                        setBairroInput('');
                        setShowSuggestions(true);
                      }}
                      className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-[#EFF3FA] hover:text-[#1E40AF] dark:hover:bg-[#0C2978] dark:hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {showSuggestions &&
                  !bairroSearch.blocked &&
                  !resolvedTypedNeighborhood &&
                  bairroSuggestions.length > 0 && (
                    <ul
                      id="report-bairro-suggestions"
                      data-testid="report-bairro-suggestions"
                      role="listbox"
                      aria-label="Sugestões de bairros"
                      className="mt-1.5 divide-y divide-[#D6E0F5]/70 overflow-hidden rounded-xl border border-[#D6E0F5] bg-white shadow-lg dark:divide-[#1D367A] dark:border-[#24418F] dark:bg-[#1E40AF]"
                    >
                      {bairroSuggestions.map((n) => {
                        const distKm = gpsCoords
                          ? haversineDistanceKm(gpsCoords.lat, gpsCoords.lng, n.lat, n.lng)
                          : null;
                        return (
                          <li key={n.slug}>
                            <button
                              type="button"
                              onClick={() => {
                                manualBairroEditedRef.current = true;
                                setBairro(n.nome);
                                setBairroInput(n.nome);
                                setShowSuggestions(false);
                                if (errors.bairro) {
                                  setErrors((prev) => {
                                    const next = { ...prev };
                                    delete next.bairro;
                                    return next;
                                  });
                                }
                              }}
                              className="flex min-h-[42px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs text-[#1E40AF] transition-colors hover:bg-[#EFF3FA] dark:text-white dark:hover:bg-[#0C2978]"
                            >
                              <span className="font-semibold">{n.nome}</span>
                              <span className="shrink-0 text-[11px] text-slate-500 dark:text-[#A3B6EB]">
                                {distKm !== null
                                  ? distKm < 1
                                    ? `${Math.max(10, Math.round(distKm * 1000))} m`
                                    : `${distKm.toFixed(1)} km`
                                  : n.zona}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
              </div>

              {bairroSearch.blocked && (
                <p
                  data-testid="report-bairro-blocked"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  {bairroSearch.reason}
                </p>
              )}

              <div
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                  canSubmitWithSelectedNeighborhood
                    ? 'border-[#22C55E]/60 bg-[#E8FAEF] text-[#1E40AF] dark:border-[#34F59D]/50 dark:bg-[#22C55E]/15 dark:text-[#E8EEFA]'
                    : 'border-[#D6E0F5] bg-[#EFF3FA] text-[#1E40AF] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#E8EEFA]'
                }`}
              >
                {gpsStatus === 'locating' ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#1E40AF] dark:text-[#34F59D]" aria-hidden="true" />
                ) : canSubmitWithSelectedNeighborhood ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A] dark:text-[#34F59D]" aria-hidden="true" />
                ) : (
                  <Navigation className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                )}
                <span className="truncate">
                  {gpsStatus === 'locating'
                    ? 'Buscando GPS (opcional)...'
                    : !selectedNeighborhood
                    ? 'Escolha um bairro oficial na lista acima'
                    : gpsCoords && gpsDistanceKm !== null
                    ? `${selectedNeighborhood.nome} · Envio liberado (GPS ${gpsDistanceKm.toFixed(1)} km)`
                    : gpsMessage || `${selectedNeighborhood.nome} · Envio liberado (trava de GPS desativada)`}
                </span>
              </div>

              {errors.gps && (
                <p className="font-medium text-rose-600 dark:text-rose-400">{errors.gps}</p>
              )}
              {errors.bairro && (
                <p className="font-medium text-rose-600 dark:text-rose-400">{errors.bairro}</p>
              )}
            </div>

            {/* Step 1: Big 1-Tap Occurrence Type Buttons */}
            <div>
              <span className="block text-xs font-semibold text-[#1E40AF] dark:text-[#E8EEFA]">
                O que está acontecendo?
              </span>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {OCCURRENCE_TYPES.map((item) => {
                  const selected = tipo === item.tipo;
                  const Icon = getTypeIcon(item.tipo);

                  return (
                    <button
                      key={item.tipo}
                      type="button"
                      onClick={() => handleSelectTipo(item.tipo)}
                      aria-pressed={selected}
                      className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-rose-600 bg-rose-600 text-white shadow-sm dark:border-rose-500 dark:bg-rose-600'
                          : 'border-[#D6E0F5] bg-[#F5F8FD] text-[#1E40AF] hover:bg-[#EFF3FA] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#E8EEFA] dark:hover:bg-[#0C2978]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.tipo}</span>
                    </button>
                  );
                })}
              </div>
              {errors.tipo && (
                <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {errors.tipo}
                </p>
              )}
            </div>

            {/* Step 2: 1-Tap Quick Phrases + Short Description */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="report-descricao"
                  className="block text-xs font-semibold text-[#1E40AF] dark:text-[#E8EEFA]"
                >
                  Descrição rápida
                </label>
                <div className="flex items-center gap-2">
                  {descricao && (
                    <button
                      type="button"
                      onClick={() => setDescricao('')}
                      className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      Limpar
                    </button>
                  )}
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {descricao.length}/{BLUEPRINT_LIMITS.descricaoMax}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Frases rápidas">
                {quickPhrases.map((phrase) => {
                  const active = descricao.trim() === phrase;
                  return (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => handleQuickPhrase(phrase)}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#1E40AF] bg-[#1E40AF] text-white dark:border-[#22C55E] dark:bg-[#22C55E] dark:text-[#1E40AF]'
                          : 'border-[#D6E0F5] bg-[#EFF3FA] text-[#1E40AF] hover:bg-[#E3EBF9] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA] dark:hover:bg-[#0C2978]'
                      }`}
                    >
                      {phrase}
                    </button>
                  );
                })}
              </div>

              <textarea
                id="report-descricao"
                rows={2}
                maxLength={BLUEPRINT_LIMITS.descricaoMax}
                value={descricao}
                onChange={(e) => {
                  setDescricao(e.target.value);
                  if (errors.descricao) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.descricao;
                      return next;
                    });
                  }
                }}
                placeholder="Toque em uma opção acima ou escreva rapidamente..."
                className="w-full resize-none rounded-xl border border-[#D6E0F5] bg-white px-3 py-2 text-sm text-[#1E40AF] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white"
              />
              {errors.descricao && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {errors.descricao}
                </p>
              )}

              <input
                id="report-referencia"
                type="text"
                maxLength={BLUEPRINT_LIMITS.localReferenciaMax}
                value={localReferencia}
                onChange={(e) => setLocalReferencia(e.target.value)}
                aria-label="Ponto de referência (opcional)"
                placeholder="Ponto de referência (opcional, ex.: perto da praça)"
                className="w-full rounded-xl border border-[#D6E0F5] bg-white px-3 py-2 text-xs text-[#1E40AF] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white"
              />
              {errors.localReferencia && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {errors.localReferencia}
                </p>
              )}
            </div>
          </div>

          {/* Sticky Ergonomic Bottom Action Bar */}
          <div className="relative z-10 flex shrink-0 items-center justify-between gap-2.5 border-t border-[#D6E0F5] bg-white px-5 py-3.5 dark:border-[#1D367A] dark:bg-[#1E40AF]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-full border border-[#D6E0F5] bg-white px-4 py-2 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-[#EFF3FA] dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#E8EEFA] dark:hover:bg-[#0C2978]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-testid="submit-occurrence-button"
              disabled={submitting || blockedFromPosting}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(225,29,72,0.3)] transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Enviar alerta agora
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
