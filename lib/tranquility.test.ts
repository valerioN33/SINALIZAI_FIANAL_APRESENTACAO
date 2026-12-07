import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_RADIUS_KM,
  MAX_REPORT_GPS_RADIUS_KM,
  OFFICIAL_NEIGHBORHOOD_COUNT,
  SALVADOR_NEIGHBORHOODS,
  extractNeighborhoodsFromQuestion,
  filterNeighborhoodsWithinRadius,
  findNeighborhood,
  haversineDistanceKm,
  isKnownNonSalvadorQuery,
  normalizeNeighborhoodName,
  projectSalvadorCoord,
  searchNeighborhoods,
  validateNeighborhoodSearch,
} from './salvador-neighborhoods';
import {
  CONFIRMED_DURATION_MS,
  DAY_MS,
  INITIAL_REPUTATION_SCORE,
  OCCURRENCE_EXPIRATION_MS,
  OCCURRENCE_WEIGHTS,
  OccurrenceRecord,
  REJECTION_PENALTY_STARS,
  TRIAL_DURATION_DAYS,
  applyVoteCounts,
  buildCityOverview,
  clampReputationScore,
  computeAuthorReputationDelta,
  computeNeighborhoodSummary,
  filterActiveOccurrences,
  filterOccurrencesByWindow,
  formatRemainingTime,
  getAccountAccessState,
  getApprovalStats,
  getTranquilityIndex,
  getTranquilityLevel,
  isOccurrenceExpired,
  isReputationBlocked,
  validateOccurrenceInput,
  validateUserProfileInput,
} from './tranquility';

function makeOccurrence(overrides: Partial<OccurrenceRecord>): OccurrenceRecord {
  return {
    id: 'occ_test_1',
    bairro: 'Cabula',
    bairroNormalizado: 'cabula',
    tipo: 'Assalto',
    pontos: 2,
    peso: 2,
    descricao: 'Ocorrência de teste para validação comunitária.',
    userId: 'user_1',
    userName: 'Morador Teste',
    createdAtMs: 1_750_000_000_000,
    status: 'pending',
    confirmCount: 0,
    rejectCount: 0,
    confirmedAtMs: 0,
    expiresAtMs: 0,
    ...overrides,
  };
}

test('normalizes Salvador neighborhood names removing accents and punctuation', () => {
  assert.equal(normalizeNeighborhoodName('Itapuã'), 'itapua');
  assert.equal(normalizeNeighborhoodName('Caminho das Árvores'), 'caminho das arvores');
  assert.equal(normalizeNeighborhoodName('  São Cristóvão  '), 'sao cristovao');
  assert.ok(findNeighborhood('itapua'));
  assert.equal(findNeighborhood('Rio Vermelho')?.zona, 'Orla Atlântica');
});

test('projects Salvador coordinates strictly within SVG canvas bounds and filters 5km radius', () => {
  for (const n of SALVADOR_NEIGHBORHOODS) {
    assert.ok(n.x >= 72 && n.x <= 928, `${n.nome} x out of bounds: ${n.x}`);
    assert.ok(n.y >= 58 && n.y <= 702, `${n.nome} y out of bounds: ${n.y}`);
  }
  const barra = findNeighborhood('Barra')!;
  const paripe = findNeighborhood('Paripe')!;
  const pBarra = projectSalvadorCoord(barra.lat, barra.lng);
  const pParipe = projectSalvadorCoord(paripe.lat, paripe.lng);
  assert.ok(pParipe.y < pBarra.y);

  // RF08: 5 km RAG radius cost lock
  const nearBarra = filterNeighborhoodsWithinRadius(barra.lat, barra.lng, ASSISTANT_RADIUS_KM);
  assert.ok(nearBarra.length > 0);
  assert.ok(nearBarra.every((n) => n.distanceKm <= ASSISTANT_RADIUS_KM));
  assert.ok(nearBarra.some((n) => n.nome === 'Barra'));
  assert.equal(nearBarra.some((n) => n.nome === 'Paripe'), false);
});

test('contains all 171 official Salvador neighborhoods with unique slugs and blocks Copacabana', () => {
  assert.equal(SALVADOR_NEIGHBORHOODS.length, OFFICIAL_NEIGHBORHOOD_COUNT);
  assert.equal(OFFICIAL_NEIGHBORHOOD_COUNT, 171);

  const uniqueNorms = new Set(SALVADOR_NEIGHBORHOODS.map((n) => n.normalizado));
  const uniqueSlugs = new Set(SALVADOR_NEIGHBORHOODS.map((n) => n.slug));
  assert.equal(uniqueNorms.size, 171);
  assert.equal(uniqueSlugs.size, 171);

  assert.ok(findNeighborhood('Aquarius'));
  assert.ok(findNeighborhood('Boa Viagem'));
  assert.equal(isKnownNonSalvadorQuery('Boa Viagem'), false);

  const orla = searchNeighborhoods('', 'Orla Atlântica');
  assert.ok(orla.length >= 20);
  assert.ok(orla.every((n) => n.zona === 'Orla Atlântica'));

  const barraSearch = searchNeighborhoods('barra');
  assert.ok(barraSearch.some((n) => n.nome === 'Barra'));

  assert.equal(findNeighborhood('Copacabana'), undefined);
  assert.equal(searchNeighborhoods('Copacabana').length, 0);
  assert.equal(isKnownNonSalvadorQuery('Copacabana'), true);

  const blockedSearch = validateNeighborhoodSearch('Copacabana');
  assert.equal(blockedSearch.blocked, true);
  assert.equal(blockedSearch.results.length, 0);
  assert.ok(blockedSearch.reason && blockedSearch.reason.includes('171 bairros oficiais'));

  const allowedSearch = validateNeighborhoodSearch('Pituba');
  assert.equal(allowedSearch.blocked, false);
  assert.ok(allowedSearch.results.some((n) => n.nome === 'Pituba'));
});

test('RF04: allows optional GPS without 1 km lock and enforces Peso 1, 2 or 3 on occurrence input', () => {
  const itapua = findNeighborhood('Itapuã')!;
  const barra = findNeighborhood('Barra')!;

  // Missing GPS coordinates is allowed when GPS lock is disabled
  const withoutGps = validateOccurrenceInput({
    bairro: 'Itapuã',
    tipo: 'Assalto',
    peso: 2,
    descricao: 'Relato de teste sem GPS confirmado.',
  });
  assert.equal(withoutGps.valid, true);
  if (withoutGps.valid) {
    assert.equal(withoutGps.payload.lat, undefined);
    assert.equal(withoutGps.payload.gpsDistanceKm, undefined);
  }

  // GPS > 1 km away is also allowed for testing
  assert.ok(haversineDistanceKm(barra.lat, barra.lng, itapua.lat, itapua.lng) > MAX_REPORT_GPS_RADIUS_KM);
  const farGps = validateOccurrenceInput({
    bairro: 'Itapuã',
    tipo: 'Assalto',
    peso: 2,
    descricao: 'Relato enviado de outro bairro para teste.',
    lat: barra.lat,
    lng: barra.lng,
  });
  assert.equal(farGps.valid, true);

  // Invalid peso (> 3) must still fail
  const badWeight = validateOccurrenceInput({
    bairro: 'Itapuã',
    tipo: 'Assalto',
    peso: 5,
    descricao: 'Relato com peso fora de 1-3.',
    lat: itapua.lat,
    lng: itapua.lng,
  });
  assert.equal(badWeight.valid, false);

  // Valid GPS within 1 km + Peso 3 passes
  const valid = validateOccurrenceInput({
    bairro: 'itapua',
    tipo: 'Troca de tiros',
    peso: 3,
    descricao: 'Confronto próximo à avenida principal agora à noite.',
    localReferencia: 'Av. Dorival Caymmi',
    periodo: 'Noite',
    lat: itapua.lat + 0.002,
    lng: itapua.lng + 0.002,
  });
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.payload.bairro, 'Itapuã');
    assert.equal(valid.payload.bairroNormalizado, 'itapua');
    assert.equal(valid.payload.pontos, OCCURRENCE_WEIGHTS['Troca de tiros']);
    assert.equal(valid.payload.peso, 3);
    assert.ok(typeof valid.payload.gpsDistanceKm === 'number' && valid.payload.gpsDistanceKm <= 1);
    assert.equal(valid.payload.periodo, 'Noite');
  }
});

test('validates user profile input and photoDataUrl regex/size limits', () => {
  assert.equal(validateUserProfileInput({ name: '  ' }).valid, false);
  assert.equal(
    validateUserProfileInput({
      name: 'Maria Clara',
      photoDataUrl: 'https://example.com/photo.jpg',
    }).valid,
    false
  );
  assert.equal(
    validateUserProfileInput({
      name: 'Maria Clara',
      photoDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    }).valid,
    true
  );
});

test('RF05: enforces 60/40 community moderation, 120-min expiry, and rejection penalty', () => {
  const baseNow = 1_750_000_000_000;

  assert.deepEqual(getApprovalStats(0, 0), {
    totalVotes: 0,
    approvalPercent: 0,
    rejectionPercent: 0,
    isConfirmed: false,
    isRejected: false,
  });

  // 3 confirms + 2 rejects = 60% Sim -> confirmed!
  const confirmedState = applyVoteCounts(
    { status: 'pending', confirmedAtMs: 0, expiresAtMs: 0 },
    3,
    2,
    baseNow
  );
  assert.equal(confirmedState.status, 'confirmed');
  assert.equal(confirmedState.confirmedAtMs, baseNow);
  assert.equal(confirmedState.expiresAtMs, baseNow + CONFIRMED_DURATION_MS);
  assert.equal(CONFIRMED_DURATION_MS, 120 * 60 * 1000);

  // 2 confirms + 3 rejects = 60% Não -> rejected!
  const rejectedState = applyVoteCounts(
    { status: 'pending', confirmedAtMs: 0, expiresAtMs: 0 },
    2,
    3,
    baseNow + 1000
  );
  assert.equal(rejectedState.status, 'rejected');
  assert.equal(rejectedState.penaltyApplied, true);
  assert.equal(rejectedState.confirmedAtMs, 0);
  assert.equal(rejectedState.expiresAtMs, 0);

  // Author score penalty calculation on rejection transition
  assert.equal(computeAuthorReputationDelta('pending', 'rejected'), -REJECTION_PENALTY_STARS);
  assert.equal(computeAuthorReputationDelta('confirmed', 'rejected'), -REJECTION_PENALTY_STARS);

  // Expiration boundary at 119m59s vs 120m00s for both confirmed and pending occurrences
  const confirmedOcc = makeOccurrence({
    createdAtMs: baseNow,
    ...confirmedState,
  });
  const pendingOcc = makeOccurrence({
    id: 'occ_pending_exp',
    createdAtMs: baseNow,
    status: 'pending',
  });
  assert.equal(isOccurrenceExpired(confirmedOcc, baseNow + OCCURRENCE_EXPIRATION_MS - 1000), false);
  assert.equal(isOccurrenceExpired(pendingOcc, baseNow + OCCURRENCE_EXPIRATION_MS - 1000), false);
  assert.equal(
    formatRemainingTime(confirmedOcc.expiresAtMs, baseNow + CONFIRMED_DURATION_MS - 65_000),
    '01:05'
  );
  assert.equal(isOccurrenceExpired(confirmedOcc, baseNow + OCCURRENCE_EXPIRATION_MS), true);
  assert.equal(isOccurrenceExpired(pendingOcc, baseNow + OCCURRENCE_EXPIRATION_MS), true);
  assert.equal(filterActiveOccurrences([confirmedOcc, pendingOcc], baseNow + OCCURRENCE_EXPIRATION_MS).length, 0);
  assert.equal(filterOccurrencesByWindow([confirmedOcc, pendingOcc], 'all', baseNow + OCCURRENCE_EXPIRATION_MS).length, 0);
});

test('RF03: enforces Azul (0), Verde (1-3), Amarelo (4-8), Vermelho (>=9) and 120-min recalculation excluding rejected alerts', () => {
  assert.equal(getTranquilityLevel(0), 'Sem relatos');
  assert.equal(getTranquilityLevel(1), 'Tranquilo');
  assert.equal(getTranquilityLevel(3), 'Tranquilo');
  assert.equal(getTranquilityLevel(4), 'Atenção');
  assert.equal(getTranquilityLevel(8), 'Atenção');
  assert.equal(getTranquilityLevel(9), 'Alerta');
  assert.equal(getTranquilityIndex(0), 100);
  assert.ok(getTranquilityIndex(20) >= 8);

  const now = 1_750_000_000_000;
  const cabula = findNeighborhood('Cabula')!;
  const barra = findNeighborhood('Barra')!;
  const pituba = findNeighborhood('Pituba')!;

  const cabulaReports = Array.from({ length: 9 }, (_, idx) =>
    makeOccurrence({
      id: `occ_cab_${idx}`,
      bairro: 'Cabula',
      bairroNormalizado: 'cabula',
      tipo: 'Assalto',
      pontos: 2,
      peso: 2,
      status: idx === 0 ? 'confirmed' : 'pending',
      createdAtMs: now - (idx + 1) * 3 * 60_000,
      confirmedAtMs: idx === 0 ? now - 3 * 60_000 : 0,
      expiresAtMs: idx === 0 ? now + 117 * 60_000 : 0,
    })
  );

  const barraReports = Array.from({ length: 4 }, (_, idx) =>
    makeOccurrence({
      id: `occ_bar_${idx}`,
      bairro: 'Barra',
      bairroNormalizado: 'barra',
      tipo: 'Iluminação ruim',
      pontos: 1,
      peso: 1,
      status: 'pending',
      createdAtMs: now - (idx + 1) * 4 * 60_000,
    })
  );

  const pitubaReports = Array.from({ length: 2 }, (_, idx) =>
    makeOccurrence({
      id: `occ_pit_${idx}`,
      bairro: 'Pituba',
      bairroNormalizado: 'pituba',
      tipo: 'Outros',
      pontos: 1,
      peso: 1,
      status: 'pending',
      createdAtMs: now - (idx + 1) * 5 * 60_000,
    })
  );

  const rejectedReport = makeOccurrence({
    id: 'occ_rejected',
    bairro: 'Cabula',
    bairroNormalizado: 'cabula',
    tipo: 'Troca de tiros',
    pontos: 3,
    peso: 3,
    status: 'rejected',
    createdAtMs: now - 5 * 60_000,
  });
  const olderThan120m = makeOccurrence({
    id: 'occ_old',
    bairro: 'Pituba',
    bairroNormalizado: 'pituba',
    tipo: 'Assalto',
    pontos: 2,
    peso: 2,
    status: 'pending',
    createdAtMs: now - 135 * 60_000,
  });

  // 120m window excludes >120m old and rejected alerts
  const windowed120m = filterOccurrencesByWindow(
    [...cabulaReports, ...barraReports, ...pitubaReports, rejectedReport, olderThan120m],
    '120m',
    now
  );
  assert.equal(windowed120m.length, 15);

  const cabulaSummary = computeNeighborhoodSummary(cabula, windowed120m);
  assert.equal(cabulaSummary.totalReports, 9);
  assert.equal(cabulaSummary.level, 'Alerta'); // >= 9 relatos = Vermelho

  const barraSummary = computeNeighborhoodSummary(barra, windowed120m);
  assert.equal(barraSummary.totalReports, 4);
  assert.equal(barraSummary.level, 'Atenção'); // 4-8 relatos = Amarelo

  const pitubaSummary = computeNeighborhoodSummary(pituba, windowed120m);
  assert.equal(pitubaSummary.totalReports, 2);
  assert.equal(pitubaSummary.level, 'Tranquilo'); // 1-3 relatos = Verde

  const overview = buildCityOverview(SALVADOR_NEIGHBORHOODS, windowed120m);
  assert.equal(overview.monitoredNeighborhoods, 171);
  assert.equal(overview.alertCount, 1);
  assert.equal(overview.attentionCount, 1);
  assert.equal(overview.tranquilCount, 1);
  assert.equal(overview.noReportsCount, 168);
  assert.equal(overview.topAlertNeighborhood?.neighborhood.nome, 'Cabula');
});

test('RF06 & RF07: enforces star reputation block (<= 2.0) and 90-day trial to Day-91 Read-Only transition', () => {
  assert.equal(clampReputationScore(6.2), 5.0);
  assert.equal(clampReputationScore(-1), 0.0);
  assert.equal(isReputationBlocked(5.0), false);
  assert.equal(isReputationBlocked(2.1), false);
  assert.equal(isReputationBlocked(2.0), true);
  assert.equal(isReputationBlocked(0.0), true);

  const t0 = 1_750_000_000_000;
  const day1 = getAccountAccessState(t0, 'trial', t0);
  assert.equal(day1.mode, 'trial');
  assert.equal(day1.trialDayNumber, 1);
  assert.equal(day1.trialDaysRemaining, TRIAL_DURATION_DAYS);
  assert.equal(day1.isReadOnly, false);

  const day90 = getAccountAccessState(t0, 'trial', t0 + 89 * DAY_MS);
  assert.equal(day90.mode, 'trial');
  assert.equal(day90.trialDayNumber, 90);
  assert.equal(day90.isReadOnly, false);

  // Day 91 without subscription -> Read-Only Mode!
  const day91 = getAccountAccessState(t0, 'trial', t0 + 90 * DAY_MS);
  assert.equal(day91.mode, 'read_only');
  assert.equal(day91.trialDayNumber, 91);
  assert.equal(day91.isReadOnly, true);
  assert.equal(day91.canPublishOrVote, false);

  // Active subscription overrides Day 91+ Read-Only
  const subscribed = getAccountAccessState(t0, 'active', t0 + 120 * DAY_MS);
  assert.equal(subscribed.mode, 'active');
  assert.equal(subscribed.isReadOnly, false);
  assert.equal(subscribed.canPublishOrVote, true);
});

test('live-store enforces GPS lock, 60/40 rejection penalty, reputation <= 2.0 block, and 120-min expiration', async () => {
  const fs = await import('node:fs');
  const {
    castLiveVote,
    createLiveOccurrence,
    getLiveReputationScore,
    listActiveLiveOccurrences,
    pruneExpiredLiveOccurrences,
  } = await import('./live-store');

  const t0 = 1_800_000_000_000;
  const pituba = findNeighborhood('Pituba')!;

  // Non-Salvador neighborhood blocked
  const blockedOcc = createLiveOccurrence(
    {
      bairro: 'Copacabana',
      tipo: 'Assalto',
      peso: 2,
      descricao: 'Tentativa fora de Salvador deve ser bloqueada.',
      lat: pituba.lat,
      lng: pituba.lng,
      voterId: 'dev_phone_1',
    },
    t0
  );
  assert.equal(blockedOcc.ok, false);

  // Create valid occurrence in Pituba with GPS <= 1 km
  const created = createLiveOccurrence(
    {
      bairro: 'Pituba',
      tipo: 'Assalto',
      peso: 2,
      descricao: 'Relato em tempo real na Av. Paulo VI.',
      localReferencia: 'Av. Paulo VI',
      periodo: 'Noite',
      lat: pituba.lat,
      lng: pituba.lng,
      voterId: 'dev_phone_1',
      userName: 'Celular 1',
    },
    t0
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const occId = created.occurrence.id;
  assert.equal(getLiveReputationScore('dev_phone_1'), INITIAL_REPUTATION_SCORE);

  // Author cannot self-confirm
  assert.equal(castLiveVote(occId, 'dev_phone_1', 'confirm', t0 + 1000).ok, false);

  // 2 confirmations + 1 rejection (66.7% Sim) -> confirmed for 120 min + author bonus capped at 5.0
  assert.equal(castLiveVote(occId, 'dev_phone_2', 'reject', t0 + 2000).ok, true);
  assert.equal(castLiveVote(occId, 'dev_phone_3', 'confirm', t0 + 3000).ok, true);
  const tConfirmed = t0 + 4000;
  const v4 = castLiveVote(occId, 'dev_phone_4', 'confirm', tConfirmed);
  assert.equal(v4.ok, true);
  if (v4.ok) {
    assert.equal(v4.occurrence.status, 'confirmed');
    assert.equal(v4.occurrence.expiresAtMs, tConfirmed + CONFIRMED_DURATION_MS);
  }

  // Test rejection removing occurrence from active feed AND penalizing author reputation (5.0 -> 4.0 -> ... -> <= 2.0 block)
  const spammerId = 'dev_spammer_test';
  for (let i = 1; i <= 3; i++) {
    const repOcc = createLiveOccurrence(
      {
        bairro: 'Pituba',
        tipo: 'Outros',
        peso: 1,
        descricao: `Alerta contestado #${i} para validar penalidade.`,
        lat: pituba.lat,
        lng: pituba.lng,
        voterId: spammerId,
        userName: 'Spammer',
      },
      t0 + i * 5000
    );
    assert.equal(repOcc.ok, true);
    if (!repOcc.ok) return;
    // 2 rejections (100% Não >= 60%) -> rejected & author penalized -1.0
    const rej1 = castLiveVote(repOcc.occurrence.id, 'dev_v_a', 'reject', t0 + i * 5000 + 100);
    assert.equal(rej1.ok, true);
    if (rej1.ok) {
      assert.equal(rej1.occurrence.status, 'rejected');
      assert.equal(rej1.authorReputation, 5.0 - i);
    }
    // Rejected occurrence is no longer listed in active feed
    assert.equal(
      listActiveLiveOccurrences('dev_v_a', t0 + i * 5000 + 200).some(
        (o) => o.id === repOcc.occurrence.id
      ),
      false
    );
  }

  // After 3 rejections, spammer reputation is 2.0 (<= 2.0) -> blocked from emitting new alerts!
  assert.equal(getLiveReputationScore(spammerId), 2.0);
  const blockedSpammerPost = createLiveOccurrence(
    {
      bairro: 'Pituba',
      tipo: 'Outros',
      peso: 1,
      descricao: 'Tentativa com reputação 2.0 deve ser bloqueada.',
      lat: pituba.lat,
      lng: pituba.lng,
      voterId: spammerId,
    },
    t0 + 20000
  );
  assert.equal(blockedSpammerPost.ok, false);
  if (!blockedSpammerPost.ok) {
    assert.equal(blockedSpammerPost.status, 403);
  }

  // Cleanup expiration test on original confirmed alert
  const expiredIds = pruneExpiredLiveOccurrences(tConfirmed + CONFIRMED_DURATION_MS);
  assert.ok(expiredIds.includes(occId));

  try {
    fs.unlinkSync('/tmp/sinalizai-occurrences-v3.json');
  } catch {
    // Ignore
  }
});

test('extractNeighborhoodsFromQuestion resolves any of the 171 Salvador neighborhoods including shortened names', () => {
  const santoInacio = extractNeighborhoodsFromQuestion('COMO ESTA O SANTO INACIO');
  assert.ok(santoInacio.some((n) => n.nome === 'Jardim Santo Inácio'));

  const multi = extractNeighborhoodsFromQuestion('status do rio vermelho e cabula agora');
  assert.ok(multi.some((n) => n.nome === 'Rio Vermelho'));
  assert.ok(multi.some((n) => n.nome === 'Cabula'));

  const nonSalvador = extractNeighborhoodsFromQuestion('Como esta Copacabana hoje?');
  assert.equal(nonSalvador.length, 0);
  assert.equal(isKnownNonSalvadorQuery('Como esta Copacabana hoje?'), true);
});

