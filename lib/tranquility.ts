import {
  findNeighborhood,
  haversineDistanceKm,
  normalizeNeighborhoodName,
  SalvadorNeighborhood,
} from './salvador-neighborhoods';

export type OccurrenceType =
  | 'Troca de tiros'
  | 'Disparo de arma de fogo'
  | 'Assalto'
  | 'Iluminação ruim'
  | 'Outros';

export type OccurrencePeriod = 'Manhã' | 'Tarde' | 'Noite' | 'Madrugada';

export type OccurrenceStatus = 'pending' | 'confirmed' | 'rejected';

export type VoteChoice = 'confirm' | 'reject';

export type TranquilityLevel = 'Sem relatos' | 'Tranquilo' | 'Atenção' | 'Alerta';

export type TimeWindow = '120m' | '24h' | '7d' | 'all';

export type SubscriptionStatus = 'trial' | 'active' | 'read_only';

export type AlertWeight = 1 | 2 | 3;

export const CONFIRMATION_THRESHOLD_PERCENT = 60;
export const REJECTION_THRESHOLD_PERCENT = 60;
export const OCCURRENCE_EXPIRATION_MS = 120 * 60 * 1000;
export const CONFIRMED_DURATION_MS = OCCURRENCE_EXPIRATION_MS;
export const MAP_RECALCULATION_WINDOW_MS = OCCURRENCE_EXPIRATION_MS;

export const INITIAL_REPUTATION_SCORE = 5.0;
export const MIN_REPUTATION_TO_POST = 2.0; // score <= 2.0 blocks emitting new alerts (RF06)
export const REJECTION_PENALTY_STARS = 1.0;
export const CONFIRMATION_BONUS_STARS = 0.2;

export const TRIAL_DURATION_DAYS = 90;
export const DAY_MS = 24 * 60 * 60 * 1000;

export interface OccurrenceRecord {
  id: string;
  bairro: string;
  bairroNormalizado: string;
  tipo: OccurrenceType;
  pontos: number;
  peso?: AlertWeight;
  descricao: string;
  localReferencia?: string;
  periodo?: OccurrencePeriod;
  lat?: number;
  lng?: number;
  gpsDistanceKm?: number;
  userId: string;
  userName: string;
  createdAtMs: number;
  status: OccurrenceStatus;
  confirmCount: number;
  rejectCount: number;
  confirmedAtMs: number;
  expiresAtMs: number;
  penaltyApplied?: boolean;
  myVote?: VoteChoice | null;
  source?: 'live' | 'firestore';
}

export const OCCURRENCE_WEIGHTS: Record<OccurrenceType, AlertWeight> = {
  'Troca de tiros': 3,
  'Disparo de arma de fogo': 3,
  Assalto: 2,
  'Iluminação ruim': 1,
  Outros: 1,
};

export interface OccurrenceTypeMeta {
  tipo: OccurrenceType;
  pontos: AlertWeight;
  severidade: 'Alta' | 'Média' | 'Baixa';
  resumo: string;
}

export const OCCURRENCE_TYPES: OccurrenceTypeMeta[] = [
  {
    tipo: 'Troca de tiros',
    pontos: 3,
    severidade: 'Alta',
    resumo: 'Confronto armado em via pública ou área residencial (Peso 3).',
  },
  {
    tipo: 'Disparo de arma de fogo',
    pontos: 3,
    severidade: 'Alta',
    resumo: 'Relato de estampido ou disparo isolado na região (Peso 3).',
  },
  {
    tipo: 'Assalto',
    pontos: 2,
    severidade: 'Média',
    resumo: 'Abordagem, furto ou roubo a pedestres, veículos ou comércio (Peso 2).',
  },
  {
    tipo: 'Iluminação ruim',
    pontos: 1,
    severidade: 'Baixa',
    resumo: 'Poste apagado ou trecho com baixa visibilidade noturna (Peso 1).',
  },
  {
    tipo: 'Outros',
    pontos: 1,
    severidade: 'Baixa',
    resumo: 'Outras situações que afetam a tranquilidade ou mobilidade local (Peso 1).',
  },
];

export const OCCURRENCE_PERIODS: OccurrencePeriod[] = [
  'Manhã',
  'Tarde',
  'Noite',
  'Madrugada',
];

export const TIME_WINDOWS: { id: TimeWindow; label: string; ms: number | null }[] = [
  { id: '120m', label: 'Últimos 120 min', ms: MAP_RECALCULATION_WINDOW_MS },
  { id: '24h', label: '24 horas', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 dias', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: 'all', label: 'Todo período', ms: null },
];

export const BLUEPRINT_LIMITS = {
  userNameMin: 1,
  userNameMax: 120,
  photoDataUrlMax: 60000,
  photoDataUrlPattern: /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
  bairroMin: 2,
  bairroMax: 100,
  bairroNormalizadoPattern: /^[a-z0-9 '\-/]+$/,
  descricaoMin: 3,
  descricaoMax: 280,
  localReferenciaMax: 80,
  idPattern: /^[a-zA-Z0-9_-]{1,128}$/,
} as const;

export interface OccurrenceInput {
  bairro: string;
  tipo: string;
  peso?: number;
  descricao: string;
  localReferencia?: string;
  periodo?: string;
  lat?: number;
  lng?: number;
}

export interface ValidatedOccurrencePayload {
  bairro: string;
  bairroNormalizado: string;
  tipo: OccurrenceType;
  pontos: AlertWeight;
  peso: AlertWeight;
  descricao: string;
  localReferencia?: string;
  periodo?: OccurrencePeriod;
  lat?: number;
  lng?: number;
  gpsDistanceKm?: number;
}

export function clampReputationScore(score: number): number {
  if (!Number.isFinite(score)) return INITIAL_REPUTATION_SCORE;
  return Math.round(Math.max(0, Math.min(5, score)) * 10) / 10;
}

export function isReputationBlocked(score: number): boolean {
  return clampReputationScore(score) <= MIN_REPUTATION_TO_POST;
}

export function computeAuthorReputationDelta(
  previousStatus: OccurrenceStatus,
  nextStatus: OccurrenceStatus
): number {
  if (previousStatus !== 'rejected' && nextStatus === 'rejected') {
    return -REJECTION_PENALTY_STARS;
  }
  if (previousStatus === 'rejected' && nextStatus !== 'rejected') {
    return REJECTION_PENALTY_STARS;
  }
  if (previousStatus !== 'confirmed' && nextStatus === 'confirmed') {
    return CONFIRMATION_BONUS_STARS;
  }
  if (previousStatus === 'confirmed' && nextStatus !== 'confirmed') {
    return -CONFIRMATION_BONUS_STARS;
  }
  return 0;
}

export interface AccountAccessState {
  mode: SubscriptionStatus;
  trialDayNumber: number;
  trialDaysRemaining: number;
  isReadOnly: boolean;
  canPublishOrVote: boolean;
  statusLabel: string;
}

export function getAccountAccessState(
  trialStartedAtMs: number,
  subscriptionStatus: SubscriptionStatus = 'trial',
  nowMs: number = Date.now()
): AccountAccessState {
  if (subscriptionStatus === 'active') {
    return {
      mode: 'active',
      trialDayNumber: 0,
      trialDaysRemaining: 0,
      isReadOnly: false,
      canPublishOrVote: true,
      statusLabel: 'Assinatura ativa (acesso completo)',
    };
  }

  const safeStart =
    Number.isFinite(trialStartedAtMs) && trialStartedAtMs > 0 ? trialStartedAtMs : nowMs;
  const elapsedDays = Math.max(0, Math.floor((nowMs - safeStart) / DAY_MS));
  const trialDayNumber = elapsedDays + 1;

  if (subscriptionStatus === 'read_only' || trialDayNumber > TRIAL_DURATION_DAYS) {
    return {
      mode: 'read_only',
      trialDayNumber,
      trialDaysRemaining: 0,
      isReadOnly: true,
      canPublishOrVote: false,
      statusLabel: `Modo Leitura ativo (dia ${trialDayNumber}, após ${TRIAL_DURATION_DAYS} dias sem assinatura)`,
    };
  }

  const trialDaysRemaining = Math.max(1, TRIAL_DURATION_DAYS - elapsedDays);
  return {
    mode: 'trial',
    trialDayNumber,
    trialDaysRemaining,
    isReadOnly: false,
    canPublishOrVote: true,
    statusLabel: `Trial irrestrito · Dia ${trialDayNumber} de ${TRIAL_DURATION_DAYS} (${trialDaysRemaining} ${trialDaysRemaining === 1 ? 'dia restante' : 'dias restantes'})`,
  };
}

export function validateOccurrenceInput(
  input: OccurrenceInput
): { valid: true; payload: ValidatedOccurrencePayload } | { valid: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const matchedNeighborhood = findNeighborhood(input.bairro ?? '');
  if (!matchedNeighborhood) {
    errors.bairro = 'Selecione um bairro oficial de Salvador na lista.';
  } else if (
    matchedNeighborhood.nome.length < BLUEPRINT_LIMITS.bairroMin ||
    matchedNeighborhood.nome.length > BLUEPRINT_LIMITS.bairroMax ||
    !BLUEPRINT_LIMITS.bairroNormalizadoPattern.test(matchedNeighborhood.normalizado)
  ) {
    errors.bairro = 'Nome de bairro fora do padrão esperado.';
  }

  const tipo = input.tipo as OccurrenceType;
  if (!Object.prototype.hasOwnProperty.call(OCCURRENCE_WEIGHTS, tipo)) {
    errors.tipo = 'Escolha um tipo de ocorrência válido.';
  }

  const requestedPeso = input.peso ?? (OCCURRENCE_WEIGHTS[tipo] ?? 1);
  if (requestedPeso !== 1 && requestedPeso !== 2 && requestedPeso !== 3) {
    errors.peso = 'O peso do alerta deve ser 1, 2 ou 3.';
  }

  const descricao = (input.descricao ?? '').trim();
  if (descricao.length < BLUEPRINT_LIMITS.descricaoMin) {
    errors.descricao = `Descreva o ocorrido com pelo menos ${BLUEPRINT_LIMITS.descricaoMin} caracteres.`;
  } else if (descricao.length > BLUEPRINT_LIMITS.descricaoMax) {
    errors.descricao = `A descrição pode ter no máximo ${BLUEPRINT_LIMITS.descricaoMax} caracteres.`;
  }

  const localReferencia = (input.localReferencia ?? '').trim();
  if (localReferencia.length > BLUEPRINT_LIMITS.localReferenciaMax) {
    errors.localReferencia = `O ponto de referência pode ter no máximo ${BLUEPRINT_LIMITS.localReferenciaMax} caracteres.`;
  }

  const periodo = input.periodo ? (input.periodo.trim() as OccurrencePeriod) : undefined;
  if (periodo && !OCCURRENCE_PERIODS.includes(periodo)) {
    errors.periodo = 'Período do dia inválido.';
  }

  const hasCoords =
    typeof input.lat === 'number' &&
    Number.isFinite(input.lat) &&
    typeof input.lng === 'number' &&
    Number.isFinite(input.lng);

  const gpsDistanceKm =
    hasCoords && matchedNeighborhood
      ? haversineDistanceKm(
          input.lat as number,
          input.lng as number,
          matchedNeighborhood.lat,
          matchedNeighborhood.lng
        )
      : undefined;

  if (Object.keys(errors).length > 0 || !matchedNeighborhood) {
    return { valid: false, errors };
  }

  const finalWeight = (requestedPeso === 1 || requestedPeso === 2 || requestedPeso === 3
    ? requestedPeso
    : OCCURRENCE_WEIGHTS[tipo]) as AlertWeight;

  const payload: ValidatedOccurrencePayload = {
    bairro: matchedNeighborhood.nome,
    bairroNormalizado: matchedNeighborhood.normalizado,
    tipo,
    pontos: finalWeight,
    peso: finalWeight,
    descricao,
  };

  if (hasCoords && typeof gpsDistanceKm === 'number') {
    payload.lat = Math.round((input.lat as number) * 1_000_000) / 1_000_000;
    payload.lng = Math.round((input.lng as number) * 1_000_000) / 1_000_000;
    payload.gpsDistanceKm = gpsDistanceKm;
  }

  if (localReferencia.length > 0) {
    payload.localReferencia = localReferencia;
  }

  if (periodo) {
    payload.periodo = periodo;
  }

  return { valid: true, payload };
}

export function validateUserProfileInput(input: {
  name: string;
  photoDataUrl?: string;
}): { valid: true; name: string; photoDataUrl: string } | { valid: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const name = (input.name ?? '').trim();
  const photoDataUrl = (input.photoDataUrl ?? '').trim();

  if (name.length < BLUEPRINT_LIMITS.userNameMin) {
    errors.name = 'Informe seu nome para exibição.';
  } else if (name.length > BLUEPRINT_LIMITS.userNameMax) {
    errors.name = `O nome pode ter no máximo ${BLUEPRINT_LIMITS.userNameMax} caracteres.`;
  }

  if (photoDataUrl.length > 0) {
    if (photoDataUrl.length > BLUEPRINT_LIMITS.photoDataUrlMax) {
      errors.photoDataUrl = 'A imagem de perfil excede o limite compacto de 60 KB.';
    } else if (!BLUEPRINT_LIMITS.photoDataUrlPattern.test(photoDataUrl)) {
      errors.photoDataUrl = 'Formato de imagem inválido (use JPEG, PNG ou WebP).';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, name, photoDataUrl };
}

export function getApprovalStats(
  confirmCount: number,
  rejectCount: number
): {
  totalVotes: number;
  approvalPercent: number;
  rejectionPercent: number;
  isConfirmed: boolean;
  isRejected: boolean;
} {
  const safeConfirm = Math.max(0, Math.floor(confirmCount));
  const safeReject = Math.max(0, Math.floor(rejectCount));
  const totalVotes = safeConfirm + safeReject;
  const approvalPercent = totalVotes > 0 ? Math.round((safeConfirm / totalVotes) * 100) : 0;
  const rejectionPercent = totalVotes > 0 ? Math.round((safeReject / totalVotes) * 100) : 0;
  const isConfirmed =
    totalVotes > 0 && safeConfirm * 100 >= totalVotes * CONFIRMATION_THRESHOLD_PERCENT;
  const isRejected =
    totalVotes > 0 && safeReject * 100 >= totalVotes * REJECTION_THRESHOLD_PERCENT;
  return { totalVotes, approvalPercent, rejectionPercent, isConfirmed, isRejected };
}

export function applyVoteCounts(
  current: Pick<OccurrenceRecord, 'status' | 'confirmedAtMs' | 'expiresAtMs' | 'penaltyApplied'>,
  nextConfirmCount: number,
  nextRejectCount: number,
  nowMs: number
): {
  status: OccurrenceStatus;
  confirmCount: number;
  rejectCount: number;
  confirmedAtMs: number;
  expiresAtMs: number;
  penaltyApplied: boolean;
} {
  const safeConfirm = Math.max(0, Math.floor(nextConfirmCount));
  const safeReject = Math.max(0, Math.floor(nextRejectCount));
  const { isConfirmed, isRejected } = getApprovalStats(safeConfirm, safeReject);

  if (isRejected) {
    return {
      status: 'rejected',
      confirmCount: safeConfirm,
      rejectCount: safeReject,
      confirmedAtMs: 0,
      expiresAtMs: 0,
      penaltyApplied: true,
    };
  }

  if (isConfirmed) {
    const keepExistingWindow =
      current.status === 'confirmed' &&
      current.confirmedAtMs > 0 &&
      current.expiresAtMs > nowMs;
    const confirmedAtMs = keepExistingWindow ? current.confirmedAtMs : nowMs;
    const expiresAtMs = confirmedAtMs + CONFIRMED_DURATION_MS;
    return {
      status: 'confirmed',
      confirmCount: safeConfirm,
      rejectCount: safeReject,
      confirmedAtMs,
      expiresAtMs,
      penaltyApplied: false,
    };
  }

  return {
    status: 'pending',
    confirmCount: safeConfirm,
    rejectCount: safeReject,
    confirmedAtMs: 0,
    expiresAtMs: 0,
    penaltyApplied: false,
  };
}

export function isOccurrenceExpired(
  occ: Pick<OccurrenceRecord, 'status' | 'expiresAtMs' | 'createdAtMs'>,
  nowMs: number
): boolean {
  if (typeof occ.createdAtMs === 'number' && occ.createdAtMs > 0 && nowMs >= occ.createdAtMs + OCCURRENCE_EXPIRATION_MS) {
    return true;
  }
  return occ.status === 'confirmed' && occ.expiresAtMs > 0 && nowMs >= occ.expiresAtMs;
}

export function filterActiveOccurrences(
  occurrences: OccurrenceRecord[],
  nowMs: number
): OccurrenceRecord[] {
  return occurrences.filter(
    (occ) => occ.status !== 'rejected' && !isOccurrenceExpired(occ, nowMs)
  );
}

export function formatRemainingTime(expiresAtMs: number, nowMs: number): string {
  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function filterOccurrencesByWindow(
  occurrences: OccurrenceRecord[],
  window: TimeWindow,
  nowMs: number = Date.now()
): OccurrenceRecord[] {
  const active = filterActiveOccurrences(occurrences, nowMs);
  const def = TIME_WINDOWS.find((w) => w.id === window);
  if (!def || def.ms === null) {
    return active;
  }
  const cutoff = nowMs - def.ms;
  return active.filter((occ) => occ.createdAtMs >= cutoff);
}

// Azul: 0 relatos | Verde: 1-3 relatos | Amarelo: 4-8 relatos | Vermelho: >= 9 relatos
export function getTranquilityLevel(totalReports: number): TranquilityLevel {
  if (totalReports >= 9) return 'Alerta';
  if (totalReports >= 4) return 'Atenção';
  if (totalReports >= 1) return 'Tranquilo';
  return 'Sem relatos';
}

export function getTranquilityIndex(totalPoints: number): number {
  const raw = Math.round(100 - totalPoints * 8);
  return Math.max(8, Math.min(100, raw));
}

export interface NeighborhoodSummary {
  neighborhood: SalvadorNeighborhood;
  totalReports: number;
  pendingReports: number;
  totalPoints: number;
  tranquilityIndex: number;
  level: TranquilityLevel;
  byType: Record<OccurrenceType, number>;
  dominantPeriod: OccurrencePeriod | null;
  latestReportMs: number | null;
}

export function computeNeighborhoodSummary(
  neighborhood: SalvadorNeighborhood,
  occurrences: OccurrenceRecord[]
): NeighborhoodSummary {
  const matched = occurrences.filter(
    (occ) =>
      occ.status !== 'rejected' &&
      (occ.bairroNormalizado === neighborhood.normalizado ||
        normalizeNeighborhoodName(occ.bairro) === neighborhood.normalizado)
  );

  const byType: Record<OccurrenceType, number> = {
    'Troca de tiros': 0,
    'Disparo de arma de fogo': 0,
    Assalto: 0,
    'Iluminação ruim': 0,
    Outros: 0,
  };

  const periodCounts: Record<OccurrencePeriod, number> = {
    Manhã: 0,
    Tarde: 0,
    Noite: 0,
    Madrugada: 0,
  };

  let totalReports = 0;
  let pendingReports = 0;
  let totalPoints = 0;
  let latestReportMs: number | null = null;

  for (const occ of matched) {
    if (occ.status === 'pending') {
      pendingReports += 1;
    }

    // Active non-rejected reports (or confirmed reports) contribute to the 120-min map score;
    // alerts reaching 60%+ rejection are excluded immediately (RF03 + RF05).
    totalReports += 1;
    const points = occ.peso ?? occ.pontos ?? OCCURRENCE_WEIGHTS[occ.tipo] ?? 1;
    totalPoints += points;
    if (byType[occ.tipo] !== undefined) {
      byType[occ.tipo] += 1;
    }
    if (occ.periodo && periodCounts[occ.periodo] !== undefined) {
      periodCounts[occ.periodo] += 1;
    }
    if (latestReportMs === null || occ.createdAtMs > latestReportMs) {
      latestReportMs = occ.createdAtMs;
    }
  }

  let dominantPeriod: OccurrencePeriod | null = null;
  let maxPeriodCount = 0;
  for (const p of OCCURRENCE_PERIODS) {
    if (periodCounts[p] > maxPeriodCount) {
      maxPeriodCount = periodCounts[p];
      dominantPeriod = p;
    }
  }

  return {
    neighborhood,
    totalReports,
    pendingReports,
    totalPoints,
    tranquilityIndex: getTranquilityIndex(totalPoints),
    level: getTranquilityLevel(totalReports),
    byType,
    dominantPeriod,
    latestReportMs,
  };
}

export interface CityOverview {
  monitoredNeighborhoods: number;
  noReportsCount: number;
  tranquilCount: number;
  attentionCount: number;
  alertCount: number;
  tranquilPercent: number;
  totalReports: number;
  pendingReports: number;
  averageIndex: number;
  topAlertNeighborhood: NeighborhoodSummary | null;
  summaries: NeighborhoodSummary[];
}

export function buildCityOverview(
  neighborhoods: SalvadorNeighborhood[],
  occurrences: OccurrenceRecord[]
): CityOverview {
  const summaries = neighborhoods.map((n) => computeNeighborhoodSummary(n, occurrences));

  let noReportsCount = 0;
  let tranquilCount = 0;
  let attentionCount = 0;
  let alertCount = 0;
  let indexSum = 0;
  let activeTotal = 0;
  let pendingTotal = 0;
  let topAlertNeighborhood: NeighborhoodSummary | null = null;

  for (const summary of summaries) {
    indexSum += summary.tranquilityIndex;
    activeTotal += summary.totalReports;
    pendingTotal += summary.pendingReports;

    if (summary.level === 'Sem relatos') noReportsCount += 1;
    else if (summary.level === 'Tranquilo') tranquilCount += 1;
    else if (summary.level === 'Atenção') attentionCount += 1;
    else alertCount += 1;

    if (
      summary.totalReports > 0 &&
      (!topAlertNeighborhood ||
        summary.totalReports > topAlertNeighborhood.totalReports ||
        (summary.totalReports === topAlertNeighborhood.totalReports &&
          summary.totalPoints > topAlertNeighborhood.totalPoints))
    ) {
      topAlertNeighborhood = summary;
    }
  }

  const count = summaries.length || 1;
  return {
    monitoredNeighborhoods: summaries.length,
    noReportsCount,
    tranquilCount,
    attentionCount,
    alertCount,
    tranquilPercent: Math.round(((noReportsCount + tranquilCount) / count) * 100),
    totalReports: activeTotal,
    pendingReports: pendingTotal,
    averageIndex: Math.round(indexSum / count),
    topAlertNeighborhood,
    summaries,
  };
}
