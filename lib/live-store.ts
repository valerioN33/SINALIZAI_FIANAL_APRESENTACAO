import fs from 'node:fs';
import {
  MacroZone,
  SALVADOR_NEIGHBORHOODS,
  SalvadorNeighborhood,
  validateNeighborhoodSearch,
} from './salvador-neighborhoods';
import {
  BLUEPRINT_LIMITS,
  INITIAL_REPUTATION_SCORE,
  OccurrenceInput,
  OccurrenceRecord,
  VoteChoice,
  applyVoteCounts,
  clampReputationScore,
  computeAuthorReputationDelta,
  isOccurrenceExpired,
  isReputationBlocked,
  validateOccurrenceInput,
} from './tranquility';

export function listOfficialNeighborhoods(): SalvadorNeighborhood[] {
  return SALVADOR_NEIGHBORHOODS;
}

export function searchOfficialNeighborhoods(
  query: string,
  zona: MacroZone | 'Todas' = 'Todas'
) {
  return validateNeighborhoodSearch(query, zona);
}

const STORE_FILE_PATH = '/tmp/sinalizai-occurrences-v3.json';

interface StoredLiveOccurrence extends OccurrenceRecord {
  votesByVoter: Record<string, VoteChoice>;
}

export type LiveStoreEvent =
  | { type: 'occurrence_created'; occurrence: OccurrenceRecord; serverNowMs: number }
  | {
      type: 'occurrence_updated';
      occurrence: OccurrenceRecord;
      authorReputation?: number;
      serverNowMs: number;
    }
  | { type: 'occurrence_expired'; expiredIds: string[]; serverNowMs: number };

interface LiveStoreState {
  initialized: boolean;
  items: Map<string, StoredLiveOccurrence>;
  reputations: Map<string, number>;
  subscribers: Set<(event: LiveStoreEvent) => void>;
}

const globalForStore = globalThis as typeof globalThis & {
  __sinalizaiLiveStore?: LiveStoreState;
};

function getState(): LiveStoreState {
  if (!globalForStore.__sinalizaiLiveStore) {
    globalForStore.__sinalizaiLiveStore = {
      initialized: false,
      items: new Map<string, StoredLiveOccurrence>(),
      reputations: new Map<string, number>(),
      subscribers: new Set<(event: LiveStoreEvent) => void>(),
    };
  }
  const state = globalForStore.__sinalizaiLiveStore;
  if (!state.initialized) {
    state.initialized = true;
    try {
      if (fs.existsSync(STORE_FILE_PATH)) {
        const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        const itemsList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.items)
          ? parsed.items
          : [];
        const now = Date.now();
        for (const entry of itemsList) {
          if (
            entry &&
            typeof entry.id === 'string' &&
            typeof entry.bairro === 'string' &&
            !isOccurrenceExpired(entry, now)
          ) {
            state.items.set(entry.id, {
              ...entry,
              votesByVoter:
                entry.votesByVoter && typeof entry.votesByVoter === 'object'
                  ? entry.votesByVoter
                  : {},
            });
          }
        }
        if (parsed && typeof parsed.reputations === 'object' && parsed.reputations !== null) {
          for (const [uid, score] of Object.entries(parsed.reputations)) {
            if (typeof score === 'number') {
              state.reputations.set(uid, clampReputationScore(score));
            }
          }
        }
      }
    } catch {
      // Ignore corrupt tmp cache and start cleanly
    }
  }
  return state;
}

function persistStore(state: LiveStoreState): void {
  try {
    const serialized = JSON.stringify({
      items: Array.from(state.items.values()),
      reputations: Object.fromEntries(state.reputations.entries()),
    });
    fs.writeFileSync(STORE_FILE_PATH, serialized, 'utf8');
  } catch {
    // Non-fatal in read-only environments
  }
}

function broadcast(state: LiveStoreState, event: LiveStoreEvent): void {
  for (const listener of state.subscribers) {
    try {
      listener(event);
    } catch {
      // Listener errors are cleaned up on stream abort
    }
  }
}

function toPublicOccurrence(
  item: StoredLiveOccurrence,
  voterId?: string
): OccurrenceRecord {
  const { votesByVoter, ...rest } = item;
  return {
    ...rest,
    myVote: voterId && votesByVoter[voterId] ? votesByVoter[voterId] : null,
    source: 'live',
  };
}

export function getLiveReputationScore(userId: string): number {
  const state = getState();
  return state.reputations.get(userId) ?? INITIAL_REPUTATION_SCORE;
}

export function pruneExpiredLiveOccurrences(nowMs: number = Date.now()): string[] {
  const state = getState();
  const expiredIds: string[] = [];

  for (const [id, item] of state.items.entries()) {
    if (isOccurrenceExpired(item, nowMs)) {
      state.items.delete(id);
      expiredIds.push(id);
    }
  }

  if (expiredIds.length > 0) {
    persistStore(state);
    broadcast(state, {
      type: 'occurrence_expired',
      expiredIds,
      serverNowMs: nowMs,
    });
  }

  return expiredIds;
}

export function listActiveLiveOccurrences(
  voterId?: string,
  nowMs: number = Date.now()
): OccurrenceRecord[] {
  pruneExpiredLiveOccurrences(nowMs);
  const state = getState();
  return Array.from(state.items.values())
    .filter((item) => item.status !== 'rejected')
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .map((item) => toPublicOccurrence(item, voterId));
}

export function createLiveOccurrence(
  input: OccurrenceInput & { voterId?: string; userName?: string },
  nowMs: number = Date.now()
):
  | { ok: true; occurrence: OccurrenceRecord; authorReputation: number; serverNowMs: number }
  | { ok: false; status: number; error: string } {
  pruneExpiredLiveOccurrences(nowMs);

  const voterId = (input.voterId ?? '').trim();
  if (!BLUEPRINT_LIMITS.idPattern.test(voterId)) {
    return { ok: false, status: 400, error: 'Identificador de dispositivo inválido.' };
  }

  const state = getState();
  const currentRep = state.reputations.get(voterId) ?? INITIAL_REPUTATION_SCORE;
  if (isReputationBlocked(currentRep)) {
    return {
      ok: false,
      status: 403,
      error: `Sua reputação atual é ${currentRep.toFixed(1)} estrelas (<= 2.0). Novos envios estão bloqueados.`,
    };
  }

  const validation = validateOccurrenceInput(input);
  if (!validation.valid) {
    const firstMsg = Object.values(validation.errors)[0] || 'Dados da ocorrência inválidos.';
    return { ok: false, status: 400, error: firstMsg };
  }

  const cleanUserName = (input.userName ?? 'Morador').trim().slice(0, 120) || 'Morador';
  const id = `occ_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

  const record: StoredLiveOccurrence = {
    id,
    bairro: validation.payload.bairro,
    bairroNormalizado: validation.payload.bairroNormalizado,
    tipo: validation.payload.tipo,
    pontos: validation.payload.pontos,
    peso: validation.payload.peso,
    descricao: validation.payload.descricao,
    localReferencia: validation.payload.localReferencia,
    periodo: validation.payload.periodo,
    lat: validation.payload.lat,
    lng: validation.payload.lng,
    gpsDistanceKm: validation.payload.gpsDistanceKm,
    userId: voterId,
    userName: cleanUserName,
    createdAtMs: nowMs,
    status: 'pending',
    confirmCount: 0,
    rejectCount: 0,
    confirmedAtMs: 0,
    expiresAtMs: 0,
    penaltyApplied: false,
    votesByVoter: {},
    source: 'live',
  };

  state.items.set(id, record);
  if (!state.reputations.has(voterId)) {
    state.reputations.set(voterId, INITIAL_REPUTATION_SCORE);
  }
  persistStore(state);

  const publicRecord = toPublicOccurrence(record, voterId);
  broadcast(state, {
    type: 'occurrence_created',
    occurrence: toPublicOccurrence(record),
    serverNowMs: nowMs,
  });

  return {
    ok: true,
    occurrence: publicRecord,
    authorReputation: state.reputations.get(voterId) ?? INITIAL_REPUTATION_SCORE,
    serverNowMs: nowMs,
  };
}

export function castLiveVote(
  occurrenceId: string,
  voterId: string,
  vote: string,
  nowMs: number = Date.now()
):
  | { ok: true; occurrence: OccurrenceRecord; authorReputation: number; serverNowMs: number }
  | { ok: false; status: number; error: string } {
  pruneExpiredLiveOccurrences(nowMs);

  const cleanOccId = occurrenceId.trim();
  const cleanVoterId = voterId.trim();
  if (!BLUEPRINT_LIMITS.idPattern.test(cleanOccId) || !BLUEPRINT_LIMITS.idPattern.test(cleanVoterId)) {
    return { ok: false, status: 400, error: 'Identificadores inválidos para votação.' };
  }

  if (vote !== 'confirm' && vote !== 'reject') {
    return { ok: false, status: 400, error: 'Voto inválido. Escolha Sim ou Não.' };
  }

  const state = getState();
  const existing = state.items.get(cleanOccId);
  if (!existing) {
    return { ok: false, status: 404, error: 'Ocorrência não encontrada ou já expirada.' };
  }

  if (existing.userId === cleanVoterId) {
    return {
      ok: false,
      status: 403,
      error: 'O autor do relato aguarda a confirmação dos demais dispositivos.',
    };
  }

  const updatedVotes: Record<string, VoteChoice> = {
    ...existing.votesByVoter,
    [cleanVoterId]: vote,
  };

  let confirmCount = 0;
  let rejectCount = 0;
  for (const choice of Object.values(updatedVotes)) {
    if (choice === 'confirm') confirmCount += 1;
    else rejectCount += 1;
  }

  const nextVotingState = applyVoteCounts(existing, confirmCount, rejectCount, nowMs);
  const delta = computeAuthorReputationDelta(existing.status, nextVotingState.status);
  const currentAuthorRep = state.reputations.get(existing.userId) ?? INITIAL_REPUTATION_SCORE;
  const nextAuthorRep = clampReputationScore(currentAuthorRep + delta);
  state.reputations.set(existing.userId, nextAuthorRep);

  const updatedRecord: StoredLiveOccurrence = {
    ...existing,
    ...nextVotingState,
    votesByVoter: updatedVotes,
  };

  state.items.set(cleanOccId, updatedRecord);
  persistStore(state);

  broadcast(state, {
    type: 'occurrence_updated',
    occurrence: toPublicOccurrence(updatedRecord),
    authorReputation: nextAuthorRep,
    serverNowMs: nowMs,
  });

  return {
    ok: true,
    occurrence: toPublicOccurrence(updatedRecord, cleanVoterId),
    authorReputation: nextAuthorRep,
    serverNowMs: nowMs,
  };
}

export function subscribeLiveStore(listener: (event: LiveStoreEvent) => void): () => void {
  const state = getState();
  state.subscribers.add(listener);
  return () => {
    state.subscribers.delete(listener);
  };
}
