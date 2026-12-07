'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AuthError,
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  Bot,
  Check,
  Loader2,
  LogOut,
  Moon,
  Search,
  Star,
  Sun,
  ThumbsDown,
  ThumbsUp,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '@/lib/firebase';
import {
  OFFICIAL_NEIGHBORHOOD_COUNT,
  PROXIMITY_ALERT_RADIUS_KM,
  SALVADOR_NEIGHBORHOODS,
  findNeighborhood,
  haversineDistanceKm,
  validateNeighborhoodSearch,
} from '@/lib/salvador-neighborhoods';
import {
  INITIAL_REPUTATION_SCORE,
  OccurrencePeriod,
  OccurrenceRecord,
  OccurrenceStatus,
  OccurrenceType,
  SubscriptionStatus,
  TIME_WINDOWS,
  TimeWindow,
  TranquilityLevel,
  ValidatedOccurrencePayload,
  VoteChoice,
  applyVoteCounts,
  buildCityOverview,
  clampReputationScore,
  computeAuthorReputationDelta,
  filterActiveOccurrences,
  filterOccurrencesByWindow,
  getAccountAccessState,
  isReputationBlocked,
} from '@/lib/tranquility';
import { Header } from './Header';
import { LoginScreen } from './LoginScreen';
import { SalvadorMap } from './SalvadorMap';
import { NeighborhoodInspector } from './NeighborhoodInspector';
import { OccurrenceFeed } from './OccurrenceFeed';
import { MethodologySection } from './MethodologySection';
import { ReportModal } from './ReportModal';
import { AccountModal, UserProfileData } from './AccountModal';
import { AssistantModal } from './AssistantModal';
import { ErrorBoundary } from './ErrorBoundary';

const DEVICE_ID_STORAGE_KEY = 'sinalizai_device_id_v1';
const THEME_STORAGE_KEY = 'sinalizai_theme';
const TRIAL_START_STORAGE_KEY = 'sinalizai_trial_start_v1';
const SUB_STATUS_STORAGE_KEY = 'sinalizai_sub_status_v1';
const BROADCAST_CHANNEL_NAME = 'sinalizai_live_v1';

// Case A (Maps Demo Key): Tier 1 global auth & tile quota listener
if (typeof window !== 'undefined') {
  const win = window as unknown as {
    __gmpQuotaTapInstalled?: boolean;
    gm_authFailure?: () => void;
  };
  if (!win.__gmpQuotaTapInstalled) {
    win.__gmpQuotaTapInstalled = true;
    win.gm_authFailure = () => {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    };
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      origError.apply(console, args);
      const msg = args.map((a) => String(a)).join(' ');
      if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    };
  }
}

function createDeviceId(): string {
  return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function playNotificationTone(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
  } catch {
    // Ignore audio context restrictions
  }
}

function playProximityAlertTone(level: 'Atenção' | 'Alerta'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const beeps = level === 'Alerta' ? [0, 0.2, 0.4] : [0, 0.24];
    const freq = level === 'Alerta' ? 980 : 720;

    for (const offset of beeps) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = level === 'Alerta' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + offset);
      gain.gain.setValueAtTime(0.11, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.17);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function SinalizAiWorkspace({
  initialNowMs,
  googleMapsApiKey,
}: {
  initialNowMs: number;
  googleMapsApiKey: string;
}) {
  const [darkMode, setDarkMode] = useState(false);
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('120m');
  const [statusFilter, setStatusFilter] = useState<TranquilityLevel | 'Todos'>('Todos');
  const [selectedNeighborhoodName, setSelectedNeighborhoodName] = useState<string>('Barra');
  const [searchedNeighborhoodName, setSearchedNeighborhoodName] = useState<string | null>(null);
  const [quickQuery, setQuickQuery] = useState('');

  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [enteredWorkspace, setEnteredWorkspace] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // RF06 Reputation & RF07 90-Day Trial / Read-Only Mode state
  const [reputationScore, setReputationScore] = useState<number>(INITIAL_REPUTATION_SCORE);
  const [rejectedCount, setRejectedCount] = useState<number>(0);
  const [confirmedReportsCount, setConfirmedReportsCount] = useState<number>(0);
  const [trialStartedAtMs, setTrialStartedAtMs] = useState<number>(initialNowMs);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>('trial');

  const [liveServerOccurrences, setLiveServerOccurrences] = useState<OccurrenceRecord[]>([]);
  const [liveServerLoading, setLiveServerLoading] = useState(true);
  const [firestoreOccurrences, setFirestoreOccurrences] = useState<OccurrenceRecord[]>([]);
  const [myFirestoreVotes, setMyFirestoreVotes] = useState<Record<string, VoteChoice>>({});
  const [liveLoadedUid, setLiveLoadedUid] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(initialNowMs);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportDefaultBairro, setReportDefaultBairro] = useState('Barra');
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [assistantModalOpen, setAssistantModalOpen] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [votingOccurrenceId, setVotingOccurrenceId] = useState<string | null>(null);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [proximityBanner, setProximityBanner] = useState<{
    bairro: string;
    level: 'Atenção' | 'Alerta';
    distanceKm: number;
  } | null>(null);

  const seenRemoteIdsRef = useRef<Set<string>>(new Set());
  const initialHydrationDoneRef = useRef<boolean>(false);
  const proximityCooldownRef = useRef<Record<string, number>>({});

  const isCloudVerified = Boolean(userProfile && userProfile.emailVerified !== false);
  const loadingLive = Boolean(isCloudVerified && userProfile && liveLoadedUid !== userProfile.uid);
  const currentVoterId = userProfile?.uid ?? deviceId;

  const accessState = useMemo(
    () => getAccountAccessState(trialStartedAtMs, subscriptionStatus, nowMs),
    [trialStartedAtMs, subscriptionStatus, nowMs]
  );
  const repBlocked = useMemo(
    () => isReputationBlocked(reputationScore),
    [reputationScore]
  );

  if (asyncError) {
    throw asyncError;
  }

  const triggerDeviceNotification = useCallback(
    (occ: OccurrenceRecord) => {
      if (typeof window === 'undefined') return;
      if (notificationsEnabled) {
        playNotificationTone();
        if ('Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(`SinalizAi · ${occ.bairro}`, {
              body: `${occ.tipo}: ${occ.descricao} (Confirme se você também presenciou)`,
              tag: occ.id,
            });
          } catch {
            // Ignore browser notification errors
          }
        }
      }
    },
    [notificationsEnabled]
  );

  // Initialize theme, session deviceId, local trial tracking, notification permission, and test Firestore connection
  useEffect(() => {
    void testFirestoreConnection();

    void Promise.resolve().then(() => {
      try {
        const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme === 'dark') {
          setDarkMode(true);
          document.documentElement.classList.add('dark');
        }

        let storedDeviceId = window.sessionStorage.getItem(DEVICE_ID_STORAGE_KEY);
        if (!storedDeviceId) {
          storedDeviceId = createDeviceId();
          window.sessionStorage.setItem(DEVICE_ID_STORAGE_KEY, storedDeviceId);
        }
        setDeviceId(storedDeviceId);

        const savedTrialStart = Number(window.localStorage.getItem(TRIAL_START_STORAGE_KEY));
        if (Number.isFinite(savedTrialStart) && savedTrialStart > 0) {
          setTrialStartedAtMs(savedTrialStart);
        } else {
          const now = Date.now();
          window.localStorage.setItem(TRIAL_START_STORAGE_KEY, String(now));
          setTrialStartedAtMs(now);
        }

        const savedSub = window.localStorage.getItem(SUB_STATUS_STORAGE_KEY);
        if (savedSub === 'trial' || savedSub === 'active' || savedSub === 'read_only') {
          setSubscriptionStatus(savedSub);
        }

        if ('Notification' in window && Notification.permission === 'granted') {
          setNotificationsEnabled(true);
        }
      } catch {
        setDeviceId(createDeviceId());
      }
    });
  }, []);

  // RF07: Automatically persist read_only transition on Day 91+ to external storage/Firestore
  useEffect(() => {
    if (accessState.mode === 'read_only' && subscriptionStatus === 'trial') {
      try {
        window.localStorage.setItem(SUB_STATUS_STORAGE_KEY, 'read_only');
      } catch {
        // Ignore storage restrictions
      }
      if (isCloudVerified && userProfile) {
        void updateDoc(doc(db, 'users', userProfile.uid), {
          subscriptionStatus: 'read_only',
        }).catch(() => {
          // Non-fatal sync
        });
      }
    }
  }, [accessState.mode, subscriptionStatus, isCloudVerified, userProfile]);

  const toggleTheme = () => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
      }
      return next;
    });
  };

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) {
      const next = !notificationsEnabled;
      setNotificationsEnabled(next);
      if (next) playNotificationTone();
      setFeedbackBanner(
        next
          ? 'Alertas sonoros geolocalizados ativados neste aparelho.'
          : 'Alertas sonoros pausados.'
      );
      return;
    }

    if (Notification.permission === 'granted') {
      const next = !notificationsEnabled;
      setNotificationsEnabled(next);
      if (next) playNotificationTone();
      setFeedbackBanner(
        next
          ? 'Alertas sonoros geolocalizados e notificações ativados para este aparelho.'
          : 'Alertas sonoros e notificações pausados.'
      );
      return;
    }

    if (Notification.permission === 'denied') {
      const next = !notificationsEnabled;
      setNotificationsEnabled(next);
      if (next) playNotificationTone();
      setFeedbackBanner(
        next
          ? 'Alertas sonoros geolocalizados no painel ativados.'
          : 'Alertas sonoros pausados.'
      );
      return;
    }

    try {
      const result = await Notification.requestPermission();
      setNotificationsEnabled(true);
      playNotificationTone();
      setFeedbackBanner(
        result === 'granted'
          ? 'Alertas sonoros geolocalizados e notificações ativados!'
          : 'Alertas sonoros no painel ativados ao se aproximar de áreas amarelas ou vermelhas.'
      );
    } catch {
      setNotificationsEnabled(true);
    }
  };

  const syncVerifiedUserProfile = useCallback(async (fbUser: FirebaseUser) => {
    const profilePath = `users/${fbUser.uid}`;
    const profileRef = doc(db, 'users', fbUser.uid);
    const repRef = doc(db, 'reputations', fbUser.uid);
    const [snap, repSnap] = await Promise.all([getDoc(profileRef), getDoc(repRef)]);

    const now = Date.now();
    let resolvedTrialStart = now;
    let resolvedSubStatus: SubscriptionStatus = 'trial';

    if (snap.exists()) {
      const data = snap.data();
      const createdAtMs =
        data.createdAt && typeof data.createdAt.toMillis === 'function'
          ? data.createdAt.toMillis()
          : now;
      resolvedTrialStart =
        typeof data.trialStartedAtMs === 'number' && data.trialStartedAtMs > 0
          ? data.trialStartedAtMs
          : createdAtMs;
      resolvedSubStatus =
        data.subscriptionStatus === 'active' || data.subscriptionStatus === 'read_only'
          ? data.subscriptionStatus
          : 'trial';

      if (typeof data.trialStartedAtMs !== 'number') {
        void updateDoc(profileRef, {
          trialStartedAtMs: resolvedTrialStart,
          subscriptionStatus: resolvedSubStatus,
        }).catch(() => {});
      }

      setUserProfile({
        uid: fbUser.uid,
        name: (
          typeof data.name === 'string' && data.name.trim().length > 0
            ? data.name.trim()
            : fbUser.displayName?.trim() || 'Morador de Salvador'
        ).slice(0, 120),
        email: typeof data.email === 'string' ? data.email : fbUser.email || '',
        emailVerified: fbUser.emailVerified,
        photoDataUrl: typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
        trialStartedAtMs: resolvedTrialStart,
        subscriptionStatus: resolvedSubStatus,
      });
    } else {
      const initialName = (fbUser.displayName?.trim() || 'Morador de Salvador').slice(0, 120);
      const initialEmail = (fbUser.email || '').slice(0, 160);
      await setDoc(profileRef, {
        name: initialName,
        email: initialEmail,
        photoDataUrl: '',
        reputationScore: INITIAL_REPUTATION_SCORE,
        rejectedCount: 0,
        confirmedReportsCount: 0,
        trialStartedAtMs: now,
        subscriptionStatus: 'trial',
        createdAt: serverTimestamp(),
      });
      setUserProfile({
        uid: fbUser.uid,
        name: initialName,
        email: initialEmail,
        emailVerified: fbUser.emailVerified,
        photoDataUrl: '',
        trialStartedAtMs: now,
        subscriptionStatus: 'trial',
      });
    }

    setTrialStartedAtMs(resolvedTrialStart);
    setSubscriptionStatus(resolvedSubStatus);

    if (repSnap.exists()) {
      const r = repSnap.data();
      setReputationScore(clampReputationScore(Number(r.score ?? INITIAL_REPUTATION_SCORE)));
      setRejectedCount(Number(r.rejectedCount ?? 0));
      setConfirmedReportsCount(Number(r.confirmedCount ?? 0));
    } else {
      await setDoc(repRef, {
        userId: fbUser.uid,
        score: INITIAL_REPUTATION_SCORE,
        rejectedCount: 0,
        confirmedCount: 0,
        updatedAt: serverTimestamp(),
      });
      setReputationScore(INITIAL_REPUTATION_SCORE);
      setRejectedCount(0);
      setConfirmedReportsCount(0);
    }

    return profilePath;
  }, []);

  // Auth listener & user profile + reputation sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setFirestoreOccurrences([]);
        setAuthReady(true);
        return;
      }

      if (!fbUser.emailVerified) {
        setFirestoreOccurrences([]);
        setUserProfile({
          uid: fbUser.uid,
          name: fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'Morador de Salvador'),
          email: fbUser.email || '',
          emailVerified: false,
          photoDataUrl: '',
        });
        setAuthReady(true);
        return;
      }

      const profilePath = `users/${fbUser.uid}`;
      try {
        await syncVerifiedUserProfile(fbUser);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, profilePath);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [syncVerifiedUserProfile]);

  // Listen in real time to current user's reputation document in Firestore
  useEffect(() => {
    if (!authReady || !isCloudVerified || !userProfile) return;
    const repRef = doc(db, 'reputations', userProfile.uid);
    const unsub = onSnapshot(
      repRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setReputationScore(clampReputationScore(Number(d.score ?? INITIAL_REPUTATION_SCORE)));
          setRejectedCount(Number(d.rejectedCount ?? 0));
          setConfirmedReportsCount(Number(d.confirmedCount ?? 0));
        }
      },
      () => {
        // Non-fatal if reputation snapshot interrupted during sign out
      }
    );
    return () => unsub();
  }, [authReady, isCloudVerified, userProfile]);

  // Live Multi-Device Server Mode (when not signed into Firebase Auth)
  const fetchLiveOccurrences = useCallback(async (activeDeviceId: string) => {
    try {
      const res = await fetch(
        `/api/occurrences?voterId=${encodeURIComponent(activeDeviceId)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.occurrences)) {
        const incomingList = data.occurrences as OccurrenceRecord[];
        setLiveServerOccurrences(incomingList);
        if (typeof data.reputationScore === 'number') {
          setReputationScore(clampReputationScore(data.reputationScore));
        }
        if (typeof data.serverNowMs === 'number') {
          setNowMs(data.serverNowMs);
        }
        if (!initialHydrationDoneRef.current) {
          for (const occ of incomingList) {
            seenRemoteIdsRef.current.add(occ.id);
          }
          initialHydrationDoneRef.current = true;
        }
      }
    } catch {
      // Non-fatal network glitch; SSE/poll will retry
    } finally {
      setLiveServerLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || isCloudVerified || !deviceId) return;

    const activeId = userProfile?.uid ?? deviceId;
    void Promise.resolve().then(() => fetchLiveOccurrences(activeId));

    const eventSource = new EventSource('/api/occurrences/stream');
    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (typeof payload.serverNowMs === 'number') {
          setNowMs(payload.serverNowMs);
        }
        if (payload.type === 'occurrence_created' && payload.occurrence) {
          const created = payload.occurrence as OccurrenceRecord;
          setLiveServerOccurrences((prev) => {
            if (prev.some((o) => o.id === created.id)) return prev;
            return [{ ...created, myVote: null }, ...prev];
          });
          if (!seenRemoteIdsRef.current.has(created.id)) {
            seenRemoteIdsRef.current.add(created.id);
            if (created.userId !== activeId) {
              triggerDeviceNotification(created);
            }
          }
        } else if (payload.type === 'occurrence_updated' && payload.occurrence) {
          const updated = payload.occurrence as OccurrenceRecord;
          if (
            updated.userId === activeId &&
            typeof payload.authorReputation === 'number'
          ) {
            setReputationScore(clampReputationScore(payload.authorReputation));
          }
          setLiveServerOccurrences((prev) => {
            if (updated.status === 'rejected') {
              return prev.filter((item) => item.id !== updated.id);
            }
            return prev.map((item) =>
              item.id === updated.id
                ? { ...updated, myVote: item.myVote ?? null }
                : item
            );
          });
        } else if (payload.type === 'occurrence_expired' && Array.isArray(payload.expiredIds)) {
          const expiredSet = new Set<string>(payload.expiredIds);
          setLiveServerOccurrences((prev) => prev.filter((item) => !expiredSet.has(item.id)));
        }
      } catch {
        // Ignore malformed SSE frame
      }
    };

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.onmessage = () => {
        void fetchLiveOccurrences(activeId);
      };
    }

    const pollTimer = window.setInterval(() => {
      void fetchLiveOccurrences(activeId);
    }, 10000);

    return () => {
      eventSource.close();
      bc?.close();
      window.clearInterval(pollTimer);
    };
  }, [authReady, isCloudVerified, userProfile, deviceId, fetchLiveOccurrences, triggerDeviceNotification]);

  // Firestore real-time occurrences listener (when authenticated with verified email)
  useEffect(() => {
    if (!authReady || !isCloudVerified || !userProfile) return;

    const uid = userProfile.uid;
    const q = query(
      collection(db, 'occurrences'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const docs: OccurrenceRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const createdAtMs =
            d.createdAt && typeof d.createdAt.toMillis === 'function'
              ? d.createdAt.toMillis()
              : Date.now();
          const status: OccurrenceStatus =
            d.status === 'rejected'
              ? 'rejected'
              : d.status === 'confirmed'
              ? 'confirmed'
              : 'pending';

          return {
            id: docSnap.id,
            bairro: String(d.bairro ?? ''),
            bairroNormalizado: String(d.bairroNormalizado ?? ''),
            tipo: d.tipo as OccurrenceType,
            pontos: Number(d.pontos ?? 1),
            peso:
              typeof d.peso === 'number'
                ? (d.peso as 1 | 2 | 3)
                : (Math.min(3, Math.max(1, Number(d.pontos ?? 1))) as 1 | 2 | 3),
            descricao: String(d.descricao ?? ''),
            localReferencia:
              typeof d.localReferencia === 'string' && d.localReferencia.length > 0
                ? d.localReferencia
                : undefined,
            periodo:
              typeof d.periodo === 'string' ? (d.periodo as OccurrencePeriod) : undefined,
            lat: typeof d.lat === 'number' ? d.lat : undefined,
            lng: typeof d.lng === 'number' ? d.lng : undefined,
            gpsDistanceKm: typeof d.gpsDistanceKm === 'number' ? d.gpsDistanceKm : undefined,
            userId: String(d.userId ?? ''),
            userName: String(d.userName ?? 'Morador'),
            createdAtMs,
            status,
            confirmCount: Number(d.confirmCount ?? 0),
            rejectCount: Number(d.rejectCount ?? 0),
            confirmedAtMs: Number(d.confirmedAtMs ?? 0),
            expiresAtMs: Number(d.expiresAtMs ?? 0),
            penaltyApplied: Boolean(d.penaltyApplied),
            source: 'firestore',
          };
        });

        for (const docItem of docs) {
          if (!seenRemoteIdsRef.current.has(docItem.id)) {
            seenRemoteIdsRef.current.add(docItem.id);
            if (initialHydrationDoneRef.current && docItem.userId !== uid && docItem.status !== 'rejected') {
              triggerDeviceNotification(docItem);
            }
          }
        }
        initialHydrationDoneRef.current = true;

        setFirestoreOccurrences(docs);
        setNowMs(Date.now());
        setLiveLoadedUid(uid);

        const activeDocs = filterActiveOccurrences(docs, Date.now());
        for (const item of activeDocs) {
          void getDoc(doc(db, 'occurrences', item.id, 'votes', uid))
            .then((voteSnap) => {
              if (voteSnap.exists()) {
                const voteVal = voteSnap.data()?.vote;
                if (voteVal === 'confirm' || voteVal === 'reject') {
                  setMyFirestoreVotes((prev) =>
                    prev[item.id] === voteVal ? prev : { ...prev, [item.id]: voteVal }
                  );
                }
              }
            })
            .catch(() => {
              // Non-fatal read on non-existent vote doc
            });
        }
      },
      (err) => {
        setLiveLoadedUid(uid);
        try {
          handleFirestoreError(err, OperationType.LIST, 'occurrences');
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    );

    return () => unsubscribe();
  }, [authReady, isCloudVerified, userProfile, triggerDeviceNotification]);

  // Seed official 171 Salvador neighborhoods catalog in Firestore when signed in
  useEffect(() => {
    if (!authReady || !isCloudVerified || !userProfile) return;
    let cancelled = false;

    const syncOfficialNeighborhoods = async () => {
      try {
        const sentinelSnap = await getDoc(doc(db, 'neighborhoods', 'aquarius'));
        if (sentinelSnap.exists() || cancelled) return;

        const batch = writeBatch(db);
        for (const n of SALVADOR_NEIGHBORHOODS) {
          batch.set(doc(db, 'neighborhoods', n.slug), {
            slug: n.slug,
            nome: n.nome,
            normalizado: n.normalizado,
            zona: n.zona,
            lat: n.lat,
            lng: n.lng,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch {
        // Non-fatal if rules check or network prevents seeding
      }
    };

    void syncOfficialNeighborhoods();
    return () => {
      cancelled = true;
    };
  }, [authReady, isCloudVerified, userProfile]);

  const rawOccurrences = useMemo(() => {
    if (isCloudVerified) {
      return firestoreOccurrences.map((occ) => ({
        ...occ,
        myVote: myFirestoreVotes[occ.id] ?? null,
      }));
    }
    return liveServerOccurrences;
  }, [isCloudVerified, firestoreOccurrences, myFirestoreVotes, liveServerOccurrences]);

  useEffect(() => {
    if (rawOccurrences.length === 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rawOccurrences.length]);

  const activeOccurrences = useMemo(
    () => filterActiveOccurrences(rawOccurrences, nowMs),
    [rawOccurrences, nowMs]
  );

  const windowedOccurrences = useMemo(
    () => filterOccurrencesByWindow(activeOccurrences, timeWindow, nowMs),
    [activeOccurrences, timeWindow, nowMs]
  );

  const cityOverview = useMemo(
    () => buildCityOverview(SALVADOR_NEIGHBORHOODS, windowedOccurrences),
    [windowedOccurrences]
  );

  // RF09: Alertas Sonoros Geolocalizados em primeiro plano ao se aproximar de áreas amarelas ou vermelhas
  useEffect(() => {
    if (typeof window === 'undefined' || !notificationsEnabled || !('geolocation' in navigator)) {
      return;
    }

    const riskNeighborhoods = cityOverview.summaries.filter(
      (s) => s.level === 'Atenção' || s.level === 'Alerta'
    );
    if (riskNeighborhoods.length === 0) {
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (document.visibilityState !== 'visible') return;
        const { latitude, longitude } = pos.coords;
        const now = Date.now();

        let closestRisk: {
          bairro: string;
          level: 'Atenção' | 'Alerta';
          distanceKm: number;
        } | null = null;

        for (const s of riskNeighborhoods) {
          const dist = haversineDistanceKm(
            latitude,
            longitude,
            s.neighborhood.lat,
            s.neighborhood.lng
          );
          if (dist <= PROXIMITY_ALERT_RADIUS_KM) {
            if (!closestRisk || dist < closestRisk.distanceKm) {
              closestRisk = {
                bairro: s.neighborhood.nome,
                level: s.level === 'Alerta' ? 'Alerta' : 'Atenção',
                distanceKm: dist,
              };
            }
          }
        }

        if (closestRisk) {
          const lastAlerted = proximityCooldownRef.current[closestRisk.bairro] ?? 0;
          if (now - lastAlerted >= 90_000) {
            proximityCooldownRef.current[closestRisk.bairro] = now;
            playProximityAlertTone(closestRisk.level);
            setProximityBanner(closestRisk);
          }
        }
      },
      () => {
        // Ignore watchPosition denial/timeout silently
      },
      { enableHighAccuracy: true, maximumAge: 20_000, timeout: 10_000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [notificationsEnabled, cityOverview.summaries]);

  const mapFirebaseAuthError = (err: unknown, fallback: string): string => {
    const code = (err as AuthError | undefined)?.code;
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'E-mail ou senha incorretos. Verifique seus dados ou crie uma conta.';
      case 'auth/email-already-in-use':
        return 'Este e-mail já está cadastrado. Clique em "Já tenho conta" para entrar.';
      case 'auth/weak-password':
        return 'A senha deve ter pelo menos 6 caracteres.';
      case 'auth/invalid-email':
        return 'Informe um endereço de e-mail válido.';
      case 'auth/too-many-requests':
        return 'Muitas tentativas seguidas. Aguarde alguns minutos ou redefina sua senha.';
      case 'auth/operation-not-allowed':
        return 'Ative o provedor E-mail/senha no Console do Firebase (Authentication > Sign-in method) para usar login por e-mail.';
      default:
        return err instanceof Error ? err.message : fallback;
    }
  };

  const handleSignInEmail = async (email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      setAccountModalOpen(false);
      setEnteredWorkspace(true);
      setFeedbackBanner(
        cred.user.emailVerified
          ? 'Login realizado com e-mail e senha. Seus relatos e reputação estão sincronizados na nuvem.'
          : `Conta conectada! Confirme o link enviado para ${cred.user.email} para ativar a sincronização em nuvem.`
      );
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Não foi possível entrar com e-mail e senha.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignUpEmail = async (name: string, email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name.slice(0, 120) });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal if verification email rate-limited
      }
      setUserProfile({
        uid: cred.user.uid,
        name: name.slice(0, 120),
        email: cred.user.email || email,
        emailVerified: cred.user.emailVerified,
        photoDataUrl: '',
        trialStartedAtMs,
        subscriptionStatus,
      });
      setAccountModalOpen(false);
      setEnteredWorkspace(true);
      setFeedbackBanner(
        `Conta criada para ${name}! Enviamos um link de confirmação para ${email}.`
      );
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Não foi possível criar sua conta.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice(
        `Enviamos um link de redefinição de senha para ${email}. Verifique sua caixa de entrada e spam.`
      );
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Não foi possível enviar o e-mail de redefinição.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      setFeedbackBanner(`Novo link de verificação enviado para ${auth.currentUser.email}.`);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, 'Não foi possível reenviar o e-mail de verificação.'));
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    if (auth.currentUser.emailVerified) {
      await auth.currentUser.getIdToken(true);
      const profilePath = `users/${auth.currentUser.uid}`;
      try {
        await syncVerifiedUserProfile(auth.currentUser);
        setFeedbackBanner('E-mail confirmado! Sincronização em nuvem ativada.');
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, profilePath);
        } catch (wrapped) {
          setAsyncError(wrapped as Error);
        }
      }
    } else {
      setFeedbackBanner('E-mail ainda não confirmado. Abra o link enviado para sua caixa de entrada.');
    }
  };

  const handleSignInGoogle = async () => {
    setAuthLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setAccountModalOpen(false);
      setEnteredWorkspace(true);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o login com Google.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAccountModalOpen(false);
    setEnteredWorkspace(false);
    setFeedbackBanner(null);
    setAuthError(null);
    setAuthNotice(null);
  };

  const handleSaveProfile = async (name: string, photoDataUrl: string) => {
    if (!userProfile) return;
    if (!isCloudVerified) {
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: name });
      }
      setUserProfile({ ...userProfile, name, photoDataUrl });
      return;
    }
    const path = `users/${userProfile.uid}`;
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), {
        name,
        photoDataUrl,
      });
      setUserProfile({ ...userProfile, name, photoDataUrl });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleActivateSubscription = async () => {
    setSubscriptionStatus('active');
    try {
      window.localStorage.setItem(SUB_STATUS_STORAGE_KEY, 'active');
    } catch {
      // Ignore storage error
    }
    if (isCloudVerified && userProfile) {
      const path = `users/${userProfile.uid}`;
      try {
        await updateDoc(doc(db, 'users', userProfile.uid), {
          subscriptionStatus: 'active',
        });
        setUserProfile({ ...userProfile, subscriptionStatus: 'active' });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
    setFeedbackBanner('Assinatura ativada! Acesso irrestrito para relatos, votação e alertas.');
  };

  const handleSubmitOccurrence = async (payload: ValidatedOccurrencePayload) => {
    if (accessState.isReadOnly) {
      throw new Error('Conta em Modo Leitura após 90 dias sem assinatura. Ative uma assinatura em Minha Conta.');
    }
    if (repBlocked) {
      throw new Error(`Sua reputação atual é ${reputationScore.toFixed(1)} estrelas (<= 2.0). Novos alertas estão bloqueados.`);
    }

    const newId = `occ_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const gpsTag =
      typeof payload.gpsDistanceKm === 'number'
        ? ` (GPS ${payload.gpsDistanceKm.toFixed(2)} km)`
        : '';

    if (isCloudVerified && userProfile) {
      const path = `occurrences/${newId}`;
      const activeUid = auth.currentUser?.uid || userProfile.uid;
      try {
        const docBody: Record<string, unknown> = {
          bairro: payload.bairro,
          bairroNormalizado: payload.bairroNormalizado,
          tipo: payload.tipo,
          pontos: payload.pontos,
          peso: payload.peso,
          descricao: payload.descricao,
          userId: activeUid,
          userName: (userProfile.name.trim() || 'Morador de Salvador').slice(0, 120),
          status: 'pending',
          confirmCount: 0,
          rejectCount: 0,
          confirmedAtMs: 0,
          expiresAtMs: 0,
          penaltyApplied: false,
          createdAt: serverTimestamp(),
        };
        if (typeof payload.lat === 'number') docBody.lat = payload.lat;
        if (typeof payload.lng === 'number') docBody.lng = payload.lng;
        if (typeof payload.gpsDistanceKm === 'number') {
          docBody.gpsDistanceKm = payload.gpsDistanceKm;
        }
        if (payload.localReferencia) docBody.localReferencia = payload.localReferencia;
        if (payload.periodo) docBody.periodo = payload.periodo;

        seenRemoteIdsRef.current.add(newId);
        await setDoc(doc(db, 'occurrences', newId), docBody);
        setSelectedNeighborhoodName(payload.bairro);
        setFeedbackBanner(
          `Alerta Peso ${payload.peso} publicado em ${payload.bairro}${gpsTag}. Os demais aparelhos foram notificados para votação.`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
      return;
    }

    const activeDeviceId = userProfile?.uid || deviceId || createDeviceId();
    const res = await fetch('/api/occurrences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        voterId: activeDeviceId,
        userName: userProfile?.name || 'Morador conectado',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Não foi possível registrar a ocorrência.');
    }

    const created = data.occurrence as OccurrenceRecord;
    seenRemoteIdsRef.current.add(created.id);
    if (typeof data.serverNowMs === 'number') {
      setNowMs(data.serverNowMs);
    }
    if (typeof data.authorReputation === 'number') {
      setReputationScore(clampReputationScore(data.authorReputation));
    }
    setLiveServerOccurrences((prev) => {
      if (prev.some((o) => o.id === created.id)) return prev;
      return [created, ...prev];
    });
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.postMessage({ type: 'refresh' });
      bc.close();
    }
    setSelectedNeighborhoodName(payload.bairro);
    setFeedbackBanner(
      `Alerta Peso ${payload.peso} publicado em ${payload.bairro}${gpsTag}. Outros celulares conectados já podem votar.`
    );
  };

  const handleVote = async (occurrenceId: string, vote: VoteChoice) => {
    if (!currentVoterId) return;
    if (accessState.isReadOnly) {
      setAuthError('Modo Leitura ativo após 90 dias sem assinatura. Votação bloqueada.');
      return;
    }

    setVotingOccurrenceId(occurrenceId);
    setAuthError(null);

    try {
      if (isCloudVerified && userProfile) {
        const occRef = doc(db, 'occurrences', occurrenceId);
        const voteRef = doc(db, 'occurrences', occurrenceId, 'votes', userProfile.uid);
        const now = Date.now();
        try {
          const txResult = await runTransaction(db, async (tx) => {
            const [occSnap, voteSnap] = await Promise.all([
              tx.get(occRef),
              tx.get(voteRef),
            ]);
            if (!occSnap.exists()) {
              throw new Error('Ocorrência não encontrada ou já expirada.');
            }

            const occData = occSnap.data();
            const occBairro = String(occData.bairro ?? '');
            const authorId = String(occData.userId ?? '');
            const prevStatus: OccurrenceStatus =
              occData.status === 'rejected'
                ? 'rejected'
                : occData.status === 'confirmed'
                ? 'confirmed'
                : 'pending';

            const authorRepRef = authorId ? doc(db, 'reputations', authorId) : null;
            const authorRepSnap = authorRepRef ? await tx.get(authorRepRef) : null;

            let confirmCount = Number(occData.confirmCount ?? 0);
            let rejectCount = Number(occData.rejectCount ?? 0);
            const previousVote = voteSnap.exists()
              ? (voteSnap.data()?.vote as VoteChoice | undefined)
              : undefined;

            if (previousVote === vote) {
              return { status: prevStatus, bairro: occBairro };
            }
            if (previousVote === 'confirm') confirmCount = Math.max(0, confirmCount - 1);
            if (previousVote === 'reject') rejectCount = Math.max(0, rejectCount - 1);
            if (vote === 'confirm') confirmCount += 1;
            else rejectCount += 1;

            const nextVotingState = applyVoteCounts(
              {
                status: prevStatus,
                confirmedAtMs: Number(occData.confirmedAtMs ?? 0),
                expiresAtMs: Number(occData.expiresAtMs ?? 0),
                penaltyApplied: Boolean(occData.penaltyApplied),
              },
              confirmCount,
              rejectCount,
              now
            );

            const delta = computeAuthorReputationDelta(prevStatus, nextVotingState.status);
            if (authorRepRef && delta !== 0) {
              if (authorRepSnap && authorRepSnap.exists()) {
                const r = authorRepSnap.data();
                const prevScore = Number(r.score ?? INITIAL_REPUTATION_SCORE);
                const prevRejected = Number(r.rejectedCount ?? 0);
                const prevConfirmed = Number(r.confirmedCount ?? 0);
                const nextRejected = Math.max(
                  0,
                  prevRejected +
                    (prevStatus !== 'rejected' && nextVotingState.status === 'rejected'
                      ? 1
                      : prevStatus === 'rejected' && nextVotingState.status !== 'rejected'
                      ? -1
                      : 0)
                );
                const nextConfirmed = Math.max(
                  0,
                  prevConfirmed +
                    (prevStatus !== 'confirmed' && nextVotingState.status === 'confirmed'
                      ? 1
                      : prevStatus === 'confirmed' && nextVotingState.status !== 'confirmed'
                      ? -1
                      : 0)
                );

                tx.update(authorRepRef, {
                  score: clampReputationScore(prevScore + delta),
                  rejectedCount: nextRejected,
                  confirmedCount: nextConfirmed,
                  updatedAt: serverTimestamp(),
                });
              } else {
                tx.set(authorRepRef, {
                  userId: authorId,
                  score: clampReputationScore(INITIAL_REPUTATION_SCORE + delta),
                  rejectedCount: nextVotingState.status === 'rejected' ? 1 : 0,
                  confirmedCount: nextVotingState.status === 'confirmed' ? 1 : 0,
                  updatedAt: serverTimestamp(),
                });
              }
            }

            tx.set(voteRef, {
              occurrenceId,
              userId: userProfile.uid,
              vote,
              updatedAt: serverTimestamp(),
            });

            tx.update(occRef, nextVotingState);
            return { status: nextVotingState.status, bairro: occBairro };
          });

          setMyFirestoreVotes((prev) => ({ ...prev, [occurrenceId]: vote }));
          setNowMs(now);
          setFeedbackBanner(
            txResult.status === 'rejected'
              ? `Alerta em ${txResult.bairro} atingiu 60%+ de rejeição, foi removido do mapa e penalizou a reputação do autor.`
              : txResult.status === 'confirmed'
              ? `Voto "Sim" registrado! Ocorrência confirmada em ${txResult.bairro}.`
              : `Voto registrado em ${txResult.bairro}.`
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `occurrences/${occurrenceId}`);
        }
        return;
      }

      const res = await fetch(`/api/occurrences/${encodeURIComponent(occurrenceId)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voterId: currentVoterId,
          vote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || 'Não foi possível registrar seu voto.');
        return;
      }

      const updated = data.occurrence as OccurrenceRecord;
      if (typeof data.serverNowMs === 'number') {
        setNowMs(data.serverNowMs);
      }
      if (updated.userId === currentVoterId && typeof data.authorReputation === 'number') {
        setReputationScore(clampReputationScore(data.authorReputation));
      }
      setLiveServerOccurrences((prev) => {
        if (updated.status === 'rejected') {
          return prev.filter((item) => item.id !== updated.id);
        }
        return prev.map((item) => (item.id === updated.id ? updated : item));
      });
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        bc.postMessage({ type: 'refresh' });
        bc.close();
      }

      setFeedbackBanner(
        updated.status === 'rejected'
          ? `Alerta em ${updated.bairro} atingiu 60%+ de rejeição, foi removido do cálculo do mapa e penalizou o autor.`
          : updated.status === 'confirmed'
          ? `Voto "Sim" registrado! Ocorrência confirmada em ${updated.bairro}.`
          : `Voto registrado em ${updated.bairro}.`
      );
    } finally {
      setVotingOccurrenceId(null);
    }
  };

  const pendingAlertsForMe = useMemo(() => {
    if (!currentVoterId || accessState.isReadOnly) return [];
    return activeOccurrences
      .filter(
        (occ) =>
          occ.status === 'pending' &&
          occ.userId !== currentVoterId &&
          !occ.myVote &&
          !dismissedAlertIds.includes(occ.id)
      )
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [activeOccurrences, currentVoterId, accessState.isReadOnly, dismissedAlertIds]);

  const selectedSummary = useMemo(() => {
    const matched = cityOverview.summaries.find(
      (s) => s.neighborhood.nome === selectedNeighborhoodName
    );
    return matched ?? cityOverview.summaries[0];
  }, [cityOverview.summaries, selectedNeighborhoodName]);

  const selectedNeighborhoodOccurrences = useMemo(
    () =>
      windowedOccurrences
        .filter((occ) => occ.bairro === selectedSummary.neighborhood.nome && occ.status !== 'rejected')
        .sort((a, b) => b.createdAtMs - a.createdAtMs),
    [windowedOccurrences, selectedSummary.neighborhood.nome]
  );

  const quickSearchValidation = useMemo(
    () => validateNeighborhoodSearch(quickQuery, 'Todas'),
    [quickQuery]
  );

  const quickSearchSuggestions = useMemo(() => {
    if (!quickQuery.trim() || quickSearchValidation.blocked) return [];
    return quickSearchValidation.results.slice(0, 6);
  }, [quickQuery, quickSearchValidation]);

  const handleSelectNeighborhood = useCallback((nome: string) => {
    const found = findNeighborhood(nome);
    if (found) {
      setSelectedNeighborhoodName(found.nome);
      setQuickQuery('');
    }
  }, []);

  const handleSearchNeighborhood = useCallback((nome: string) => {
    const found = findNeighborhood(nome);
    if (found) {
      setSelectedNeighborhoodName(found.nome);
      setSearchedNeighborhoodName(found.nome);
      setQuickQuery('');
    }
  }, []);

  const handleQuickSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (quickSearchValidation.blocked) {
        return;
      }
      const exact = findNeighborhood(quickQuery);
      if (exact) {
        handleSearchNeighborhood(exact.nome);
        return;
      }
      if (quickSearchSuggestions.length > 0) {
        handleSearchNeighborhood(quickSearchSuggestions[0].nome);
      }
    },
    [quickQuery, quickSearchValidation.blocked, quickSearchSuggestions, handleSearchNeighborhood]
  );

  const openReportFor = useCallback((bairroName: string) => {
    setReportDefaultBairro(bairroName);
    setReportModalOpen(true);
  }, []);

  const myOccurrences = useMemo(() => {
    if (!userProfile) return [];
    return activeOccurrences.filter((occ) => occ.userId === userProfile.uid);
  }, [activeOccurrences, userProfile]);

  const newestAlert = pendingAlertsForMe[0] ?? null;

  if (!userProfile && !enteredWorkspace) {
    return (
      <LoginScreen
        defaultBairro={selectedNeighborhoodName}
        authLoading={authLoading}
        authError={authError}
        authNotice={authNotice}
        onSignInEmail={handleSignInEmail}
        onSignUpEmail={handleSignUpEmail}
        onResetPassword={handleResetPassword}
        onSignInGoogle={handleSignInGoogle}
        onEnterPanel={(bairro) => {
          const found = findNeighborhood(bairro);
          if (found) {
            setSelectedNeighborhoodName(found.nome);
          }
          setEnteredWorkspace(true);
        }}
      />
    );
  }

  return (
    <div
      id="topo"
      className="flex min-h-screen flex-col bg-gradient-to-b from-[#EFF3FA] via-[#F5F8FD] to-[#E9F9F0] dark:bg-none dark:bg-[#1E40AF]"
    >
      <Header onOpenReport={() => openReportFor(selectedSummary.neighborhood.nome)} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Hero & Workspace Account Actions */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="flex flex-col gap-4 border-b border-[#D6E0F5] pb-5 lg:flex-row lg:items-end lg:justify-between dark:border-[#1D367A]"
        >
          <div className="max-w-xl space-y-2">
            <div className="h-[3px] w-10 rounded-full bg-[#22C55E]" aria-hidden="true" />
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1E40AF] text-balance sm:text-4xl dark:text-white">
              Tranquilidade nos bairros de Salvador
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            {/* RF08 AI RAG Assistant (5 km Cost Lock) */}
            <button
              type="button"
              data-testid="open-assistant-button"
              onClick={() => setAssistantModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#1E40AF]/25 bg-white px-4 py-2 text-xs font-semibold text-[#1E40AF] shadow-[0_4px_14px_rgba(7,28,86,0.06)] transition-colors hover:bg-[#EFF3FA] whitespace-nowrap shrink-0 dark:border-[#24418F] dark:bg-[#1E40AF] dark:text-[#34F59D] dark:hover:bg-[#0C2978]"
            >
              <Bot className="h-4 w-4 text-[#1E40AF] dark:text-[#34F59D]" aria-hidden="true" />
              <span>Assistente IA</span>
            </button>

            {/* RF09 Geolocation Sound Alerts Toggle */}
            <button
              type="button"
              onClick={handleEnableNotifications}
              aria-pressed={notificationsEnabled}
              data-testid="sound-alerts-toggle"
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold shadow-[0_4px_14px_rgba(7,28,86,0.05)] transition-colors whitespace-nowrap shrink-0 ${
                notificationsEnabled
                  ? 'border-[#22C55E] bg-[#E8FAEF] text-[#1E40AF] dark:border-[#34F59D] dark:bg-[#22C55E]/20 dark:text-[#34F59D]'
                  : 'border-[#D6E0F5] bg-white text-[#1E40AF] hover:bg-[#F5F8FD] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#CBD7F6] dark:hover:bg-[#0C2978]'
              }`}
            >
              {notificationsEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#34F59D]" aria-hidden="true" />
              ) : (
                <Bell className="h-3.5 w-3.5 text-[#1E40AF]/70 dark:text-[#CBD7F6]" aria-hidden="true" />
              )}
              <span>{notificationsEnabled ? 'Alertas ativos' : 'Alertas'}</span>
            </button>

            {/* Account + RF06 Star Score + RF07 Trial Button */}
            <button
              type="button"
              data-testid="account-button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#D6E0F5] bg-white px-4 py-2 text-xs font-semibold text-[#1E40AF] shadow-[0_4px_14px_rgba(7,28,86,0.05)] transition-colors hover:bg-[#F5F8FD] whitespace-nowrap shrink-0 dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-white dark:hover:bg-[#0C2978]"
            >
              {userProfile?.photoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={userProfile.photoDataUrl}
                  alt={userProfile.name}
                  referrerPolicy="no-referrer"
                  className="h-4 w-4 rounded-full object-cover"
                />
              ) : (
                <User className="h-4 w-4 text-[#1E40AF] dark:text-[#34F59D]" aria-hidden="true" />
              )}
              <span className="max-w-[125px] truncate">
                {userProfile ? userProfile.name : 'Entrar com Google'}
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                {reputationScore.toFixed(1)}
              </span>
            </button>

            {/* Prominent Sign Out / Exit Button */}
            <button
              type="button"
              data-testid="logout-button"
              onClick={() => {
                if (userProfile) {
                  void handleSignOut();
                } else {
                  setEnteredWorkspace(false);
                }
              }}
              aria-label={userProfile ? 'Sair da conta Google' : 'Sair para a tela de login'}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 shadow-[0_4px_14px_rgba(190,18,60,0.12)] transition-colors hover:border-rose-600 hover:bg-rose-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 whitespace-nowrap shrink-0 dark:border-rose-500/50 dark:bg-rose-950/75 dark:text-rose-200 dark:hover:border-rose-500 dark:hover:bg-rose-600 dark:hover:text-white"
            >
              {userProfile ? (
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>Sair</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D6E0F5] bg-white text-[#1E40AF] shadow-[0_4px_14px_rgba(7,28,86,0.05)] transition-colors hover:bg-[#F5F8FD] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#CBD7F6] dark:hover:bg-[#0C2978]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </motion.section>

        {/* RF07 Read-Only Mode Notice on Day 91+ */}
        {accessState.isReadOnly && (
          <div
            role="status"
            data-testid="readonly-mode-banner"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Modo Leitura:</strong> {accessState.statusLabel}. Apenas consulta visual está disponível.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="rounded-full bg-amber-900 px-3.5 py-1 text-xs font-bold text-white hover:bg-amber-800 dark:bg-amber-400 dark:text-slate-950"
            >
              Ativar assinatura
            </button>
          </div>
        )}

        {/* RF09 Proximity Sound Alert Banner (Foreground) */}
        {proximityBanner && (
          <div
            role="alert"
            data-testid="proximity-sound-banner"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-sm ${
              proximityBanner.level === 'Alerta'
                ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200'
                : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Alerta sonoro geolocalizado: você está a {proximityBanner.distanceKm.toFixed(2)} km de{' '}
                <strong>{proximityBanner.bairro}</strong> (zona {proximityBanner.level}).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setProximityBanner(null)}
              className="underline underline-offset-2"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Incoming Multi-Device Sim/Não Voting Banner (RF05) */}
        {newestAlert && (
          <div
            role="alert"
            data-testid="incoming-vote-alert"
            className="flex flex-col gap-3 rounded-2xl border border-[#22C55E]/60 bg-[#1E40AF] p-4 text-white shadow-[0_12px_30px_rgba(7,28,86,0.22)] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#34F59D]">
                <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Moderação comunitária aguardando seu voto ({pendingAlertsForMe.length})</span>
                <span aria-hidden="true">·</span>
                <span className="text-white">{newestAlert.bairro}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#CBD7F6]">
                  {newestAlert.tipo} (Peso {newestAlert.peso ?? newestAlert.pontos})
                </span>
              </div>
              <p className="text-sm text-white">
                {newestAlert.descricao}
                {newestAlert.localReferencia ? ` (Ref.: ${newestAlert.localReferencia})` : ''}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={votingOccurrenceId === newestAlert.id}
                onClick={() => void handleVote(newestAlert.id, 'confirm')}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] px-4 py-2 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-[#1EB354] disabled:opacity-60"
              >
                {votingOccurrenceId === newestAlert.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Sim
              </button>
              <button
                type="button"
                disabled={votingOccurrenceId === newestAlert.id}
                onClick={() => void handleVote(newestAlert.id, 'reject')}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
              >
                <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                Não
              </button>
              <button
                type="button"
                onClick={() => setDismissedAlertIds((prev) => [...prev, newestAlert.id])}
                className="px-2 py-1 text-xs font-medium text-[#CBD7F6] underline underline-offset-2 hover:text-white"
              >
                Dispensar
              </button>
            </div>
          </div>
        )}

        {/* Prominent Quick Neighborhood Search + Time Window Filter */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-lg">
            <form
              onSubmit={handleQuickSearchSubmit}
              className={`flex items-center gap-1.5 rounded-full border bg-white p-1.5 pl-4 shadow-[0_6px_18px_rgba(7,28,86,0.08)] transition-colors focus-within:ring-2 dark:bg-[#1E40AF] ${
                quickSearchValidation.blocked
                  ? 'border-rose-500 focus-within:ring-rose-500/25 dark:border-rose-500'
                  : 'border-[#BFCDE9] focus-within:border-[#1E40AF] focus-within:ring-[#1E40AF]/20 dark:border-[#24418F]'
              }`}
            >
              <Search
                className="h-4 w-4 shrink-0 text-[#1E40AF] dark:text-[#34F59D]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={`Buscar nos ${OFFICIAL_NEIGHBORHOOD_COUNT} bairros de Salvador...`}
                aria-label="Buscar bairro de Salvador"
                aria-invalid={quickSearchValidation.blocked}
                className="min-w-0 flex-1 bg-transparent text-sm text-[#1E40AF] placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              {quickQuery && (
                <button
                  type="button"
                  onClick={() => setQuickQuery('')}
                  aria-label="Limpar busca de bairro"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#1E40AF]/60 transition-colors hover:bg-[#EFF3FA] hover:text-[#1E40AF] dark:text-[#CBD7F6] dark:hover:bg-[#0C2978] dark:hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                data-testid="quick-search-submit"
                disabled={quickSearchValidation.blocked}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#1E40AF] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0C2978] disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-[#22C55E] dark:text-[#1E40AF] dark:hover:bg-[#1EB354]"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pesquisar</span>
              </button>
            </form>

            {quickSearchValidation.blocked && (
              <p
                role="alert"
                data-testid="quick-search-blocked"
                className="mt-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                {quickSearchValidation.reason}
              </p>
            )}

            {quickSearchSuggestions.length > 0 && (
              <ul
                role="listbox"
                aria-label="Sugestões de bairros"
                className="absolute left-0 right-0 top-full z-30 mt-1.5 divide-y divide-[#D6E0F5]/60 overflow-hidden rounded-2xl border border-[#D6E0F5] bg-white shadow-xl dark:divide-[#1D367A] dark:border-[#1D367A] dark:bg-[#1E40AF]"
              >
                {quickSearchSuggestions.map((n) => (
                  <li key={n.slug}>
                    <button
                      type="button"
                      onClick={() => handleSearchNeighborhood(n.nome)}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-[#1E40AF] hover:bg-[#EFF3FA] dark:text-white dark:hover:bg-[#0C2978]"
                    >
                      <span className="font-semibold">{n.nome}</span>
                      <span className="text-xs text-slate-500 dark:text-[#A3B6EB]">{n.zona}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
            <div
              role="group"
              aria-label="Janela de tempo"
              className="flex items-center gap-0.5 rounded-full border border-[#D6E0F5] bg-white p-1 shadow-[0_4px_14px_rgba(7,28,86,0.05)] dark:border-[#1D367A] dark:bg-[#1E40AF]"
            >
              {TIME_WINDOWS.map((win) => (
                <button
                  key={win.id}
                  type="button"
                  onClick={() => setTimeWindow(win.id)}
                  aria-pressed={timeWindow === win.id}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    timeWindow === win.id
                      ? 'bg-[#1E40AF] text-white dark:bg-[#22C55E] dark:text-[#1E40AF]'
                      : 'text-[#1E40AF]/75 hover:text-[#1E40AF] dark:text-[#CBD7F6] dark:hover:text-white'
                  }`}
                >
                  {win.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {(feedbackBanner || authError) && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-xs font-medium shadow-xs ${
              authError
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                : 'border-[#D6E0F5] bg-white text-[#1E40AF] dark:border-[#1D367A] dark:bg-[#1E40AF] dark:text-[#E8EEFA]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {!authError && (
                <Check className="h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#34F59D]" aria-hidden="true" />
              )}
              {authError || feedbackBanner}
            </span>
            <button
              type="button"
              onClick={() => {
                setFeedbackBanner(null);
                setAuthError(null);
              }}
              className="font-semibold underline underline-offset-2 hover:opacity-80"
            >
              Dispensar
            </button>
          </div>
        )}

        {/* Primary 2-Column Workspace: Interactive Map + Inspector */}
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SalvadorMap
              summaries={cityOverview.summaries}
              selectedNeighborhoodName={selectedSummary.neighborhood.nome}
              searchedNeighborhoodName={searchedNeighborhoodName}
              statusFilter={statusFilter}
              googleMapsApiKey={googleMapsApiKey}
              onSelectNeighborhood={handleSelectNeighborhood}
              onClearSearchedNeighborhood={() => setSearchedNeighborhoodName(null)}
            />
          </div>

          <div className="lg:col-span-5">
            <NeighborhoodInspector
              selectedSummary={selectedSummary}
              allSummaries={cityOverview.summaries}
              neighborhoodOccurrences={selectedNeighborhoodOccurrences}
              statusFilter={statusFilter}
              isReadOnlyMode={accessState.isReadOnly}
              onStatusFilterChange={setStatusFilter}
              onSelectNeighborhood={handleSelectNeighborhood}
              onReportForNeighborhood={openReportFor}
            />
          </div>
        </div>

        {/* Community Feed & Voting */}
        <OccurrenceFeed
          occurrences={windowedOccurrences}
          selectedNeighborhoodName={selectedSummary.neighborhood.nome}
          currentVoterId={currentVoterId}
          votingOccurrenceId={votingOccurrenceId}
          isReadOnlyMode={accessState.isReadOnly}
          loading={isCloudVerified ? loadingLive : liveServerLoading}
          nowMs={nowMs}
          onSelectNeighborhood={handleSelectNeighborhood}
          onOpenReport={() => openReportFor(selectedSummary.neighborhood.nome)}
          onVote={handleVote}
        />

        {/* Methodology & Emergency Contacts */}
        <MethodologySection />
      </main>

      {/* Minimal Footer */}
      <footer
        data-testid="footer-disclaimer"
        className="mt-10 border-t border-white/10 bg-[#1E40AF] pt-4 pb-20 sm:pb-6 text-[#CBD7F6]"
      >
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs sm:flex-row sm:px-6 lg:px-8 text-[#CBD7F6]">
          <span>SinalizAi · Salvador (BA)</span>
          <span>Emergência: 190 / 192</span>
        </div>
      </footer>

      <ReportModal
        isOpen={reportModalOpen}
        defaultBairro={reportDefaultBairro}
        isAuthenticated={Boolean(userProfile)}
        reputationScore={reputationScore}
        isReputationBlocked={repBlocked}
        isReadOnlyMode={accessState.isReadOnly}
        readOnlyReason={accessState.statusLabel}
        onClose={() => setReportModalOpen(false)}
        onSubmitOccurrence={handleSubmitOccurrence}
      />

      <AccountModal
        isOpen={accountModalOpen}
        user={userProfile}
        myOccurrences={myOccurrences}
        authLoading={authLoading}
        reputationScore={reputationScore}
        rejectedCount={rejectedCount}
        confirmedReportsCount={confirmedReportsCount}
        accessState={accessState}
        onClose={() => setAccountModalOpen(false)}
        onSignInGoogle={handleSignInGoogle}
        onOpenEmailLogin={() => {
          setAccountModalOpen(false);
          setEnteredWorkspace(false);
        }}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
        onActivateSubscription={handleActivateSubscription}
        onResendVerification={handleResendVerification}
        onRefreshVerification={handleRefreshVerification}
      />

      <AssistantModal
        isOpen={assistantModalOpen}
        defaultBairro={selectedSummary.neighborhood.nome}
        occurrences={activeOccurrences}
        onToggle={() => setAssistantModalOpen((prev) => !prev)}
        onClose={() => setAssistantModalOpen(false)}
      />

      {!reportModalOpen && !assistantModalOpen && (
        <button
          type="button"
          data-testid="floating-report-button"
          onClick={() => openReportFor(selectedSummary.neighborhood.nome)}
          aria-label="Registrar ocorrência rapidamente"
          className="fixed bottom-4 left-3.5 sm:bottom-5 sm:left-5 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-rose-600 to-rose-500 px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs font-bold text-white shadow-[0_12px_30px_rgba(225,29,72,0.38)] ring-1 ring-white/25 transition-all duration-150 hover:scale-[1.03] hover:from-rose-700 hover:to-rose-600 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 whitespace-nowrap"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="sm:hidden">Alertar</span>
          <span className="hidden sm:inline">Registrar ocorrência</span>
        </button>
      )}
    </div>
  );
}

export function SinalizAiApp({
  initialNowMs,
  googleMapsApiKey = '',
}: {
  initialNowMs: number;
  googleMapsApiKey?: string;
}) {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  return (
    <ErrorBoundary>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <SinalizAiWorkspace
        initialNowMs={initialNowMs}
        googleMapsApiKey={googleMapsApiKey}
      />
    </ErrorBoundary>
  );
}
