/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  OperationType,
  handleFirestoreError,
} from './firebase';
import {
  ActivityLevel,
  FastingProtocol,
  FASTING_PROTOCOL_HOURS,
  WeightLogPoint,
  calculateBmi,
  classifyBmi,
  calculateIdealWeightRange,
  calculateGoalProgress,
  evaluateFastingStatus,
  validateWeightInput,
  validateProfileGoalsInput,
  parseLocaleNumber,
  sortWeightLogsChronologically,
  computeScheduleFromCustomStartHm,
  formatLiveCalendarClock,
  getCalendarDailyDietRecommendation,
  shiftIsoDateByDays,
} from './utils/fitnessMath';
import {
  playAlarmChime,
  startLoopingAlarm,
  stopLoopingAlarm,
  requestNotificationPermission,
  sendFastingNotification,
} from './utils/alarmAudio';
import { PWAInstallModalButton } from './components/PWAInstallButton';
import { WeightGoalChart } from './components/WeightGoalChart';
import { FastingCountdownPanel } from './components/FastingCountdownPanel';
import {
  AiCoachSection,
  AiRecommendationPlan,
  INITIAL_CURATED_PLAN,
} from './components/AiCoachSection';
import {
  ActiveFastingBanner,
  MotivationSpotlightCard,
} from './components/FastingBannerAndMotivation';
import {
  PersonalAccountsHub,
  PersonalProfileRecord,
  WORKSPACE_PERSONAL_SLOT_IDS,
  DEFAULT_PERSONAL_PROFILES,
  getProfileInitials,
} from './components/PersonalProfilesPanel';
import {
  canDeletePersonalAccount,
  removeAccountFromSlots,
  pickNextAvailableSlotId,
  resolveDiscoveredSlots,
} from './utils/accountHelpers';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  LineChart,
  Timer,
  Sparkles,
  UserCheck,
  Plus,
  Trash2,
  LogIn,
  LogOut,
  Scale,
  Target,
  Activity,
  WifiOff,
  Database,
  CheckCircle2,
  CalendarDays,
  Utensils,
  Clock,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Edit3,
  AlertTriangle,
} from 'lucide-react';

type ActiveTab = 'tracker' | 'fasting' | 'ai-coach' | 'profile';

const LOCAL_STORAGE_KEY = 'idealfit_local_cache_v1';
const DEFAULT_CLOUD_OWNER_ID = 'idealfit_cloud_main';

const DEFAULT_DEMO_LOGS: WeightLogPoint[] = [
  { id: 'seed-1', dateStr: '2026-11-18', weightKg: 74.8, note: 'Mulai program IF 16:8' },
  { id: 'seed-2', dateStr: '2026-11-23', weightKg: 73.9, note: 'Kurangi gula & minuman manis' },
  { id: 'seed-3', dateStr: '2026-11-28', weightKg: 73.1, note: 'Rutin squat & plank pagi' },
  { id: 'seed-4', dateStr: '2026-12-03', weightKg: 72.3, note: 'Defisit kalori stabil' },
  { id: 'seed-5', dateStr: '2026-12-08', weightKg: 71.5, note: 'Energi puasa semakin ringan' },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<ActiveTab>('tracker');

  // Auth & Cloud Database State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudDataLoaded, setCloudDataLoaded] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [dbSyncStatus, setDbSyncStatus] = useState<string>(
    'Memuat data terakhir dari Database Firebase...'
  );
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);

  // Multi-Personal Account State: starts at null so initial screen shows ONLY the Accounts Hub
  const [activeSlotIds, setActiveSlotIds] = useState<string[]>([]);
  const [selectedPersonalId, setSelectedPersonalId] = useState<string | null>(null);
  const [isDiscoveringProfiles, setIsDiscoveringProfiles] = useState<boolean>(true);
  const [deletingOwnerId, setDeletingOwnerId] = useState<string | null>(null);
  const [confirmDeleteInProfileTab, setConfirmDeleteInProfileTab] = useState<boolean>(false);
  const [personalProfilesMap, setPersonalProfilesMap] = useState<
    Record<string, PersonalProfileRecord>
  >(() => ({ ...DEFAULT_PERSONAL_PROFILES }));

  // Active Firebase Firestore owner ID for the currently opened person (fallback used only for derived helper types)
  const activeOwnerId = selectedPersonalId ?? DEFAULT_CLOUD_OWNER_ID;

  // User Body Profile Committed Numeric & Name State
  const [displayName, setDisplayName] = useState('Personal 1 (Utama)');
  const [heightCm, setHeightCm] = useState(168);
  const [startWeightKg, setStartWeightKg] = useState(74.8);
  const [targetWeightKg, setTargetWeightKg] = useState(64.0);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [dietaryPreference, setDietaryPreference] = useState(
    'Tinggi protein lokal Indonesia, rendah minyak & gula'
  );

  // Smooth Draft String States for Profile Numeric Inputs (prevents cursor jumping & fallback overwriting)
  const [heightInputStr, setHeightInputStr] = useState('168');
  const [startWeightInputStr, setStartWeightInputStr] = useState('74.8');
  const [targetWeightInputStr, setTargetWeightInputStr] = useState('64');
  const [profileFormError, setProfileFormError] = useState<string | null>(null);

  // Weight Logs State
  const [weightLogs, setWeightLogs] = useState<WeightLogPoint[]>(DEFAULT_DEMO_LOGS);
  const [newWeightInput, setNewWeightInput] = useState('');
  const [newDateInput, setNewDateInput] = useState(() => formatLiveCalendarClock(Date.now()).isoDateStr);
  const [selectedDietDateStr, setSelectedDietDateStr] = useState<string>(
    () => formatLiveCalendarClock(Date.now()).isoDateStr
  );
  const [newNoteInput, setNewNoteInput] = useState('');
  const [weightFormError, setWeightFormError] = useState<string | null>(null);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<string>('Barusan');

  // Intermittent Fasting Timer State
  const [fastingProtocol, setFastingProtocol] = useState<FastingProtocol>('16:8');
  const [fastingActive, setFastingActive] = useState<boolean>(true);
  const [fastingStartEpochMs, setFastingStartEpochMs] = useState<number>(
    () => Date.now() - 11.5 * 3600 * 1000
  );
  const [fastingTargetEpochMs, setFastingTargetEpochMs] = useState<number>(
    () => Date.now() + 4.5 * 3600 * 1000
  );
  const [nowEpochMs, setNowEpochMs] = useState<number>(() => Date.now());
  const [isAlarmRinging, setIsAlarmRinging] = useState<boolean>(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const alarmFiredForTargetRef = useRef<number | null>(null);

  // AI Recommendation Plan State
  const [aiPlan, setAiPlan] = useState<AiRecommendationPlan>(INITIAL_CURATED_PLAN);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Load cached local state on initial mount for instant offline preview before Firebase Firestore responds
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.heightCm === 'number') {
        setHeightCm(parsed.heightCm);
        setHeightInputStr(String(parsed.heightCm));
      }
      if (typeof parsed.startWeightKg === 'number') {
        setStartWeightKg(parsed.startWeightKg);
        setStartWeightInputStr(String(parsed.startWeightKg));
      }
      if (typeof parsed.targetWeightKg === 'number') {
        setTargetWeightKg(parsed.targetWeightKg);
        setTargetWeightInputStr(String(parsed.targetWeightKg));
      }
      if (typeof parsed.activityLevel === 'string') setActivityLevel(parsed.activityLevel);
      if (typeof parsed.dietaryPreference === 'string') {
        setDietaryPreference(parsed.dietaryPreference);
      }
      if (typeof parsed.fastingProtocol === 'string') setFastingProtocol(parsed.fastingProtocol);
      if (typeof parsed.fastingActive === 'boolean') setFastingActive(parsed.fastingActive);
      if (typeof parsed.fastingStartEpochMs === 'number') {
        setFastingStartEpochMs(parsed.fastingStartEpochMs);
      }
      if (typeof parsed.fastingTargetEpochMs === 'number') {
        setFastingTargetEpochMs(parsed.fastingTargetEpochMs);
      }
      if (Array.isArray(parsed.weightLogs) && parsed.weightLogs.length > 0) {
        setWeightLogs(parsed.weightLogs);
      }
      if (parsed.aiPlan && typeof parsed.aiPlan.planTitle === 'string') {
        setAiPlan(parsed.aiPlan);
      }
    } catch {
      // ignore corrupted local cache
    }
  }, []);

  // Debounced save state snapshot to local cache (gated on selectedPersonalId + cloudDataLoaded)
  useEffect(() => {
    if (!selectedPersonalId || !cloudDataLoaded) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify({
            heightCm,
            startWeightKg,
            targetWeightKg,
            activityLevel,
            dietaryPreference,
            fastingProtocol,
            fastingActive,
            fastingStartEpochMs,
            fastingTargetEpochMs,
            weightLogs,
            aiPlan,
          })
        );
      } catch {
        // ignore quota errors
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    cloudDataLoaded,
    heightCm,
    startWeightKg,
    targetWeightKg,
    activityLevel,
    dietaryPreference,
    fastingProtocol,
    fastingActive,
    fastingStartEpochMs,
    fastingTargetEpochMs,
    weightLogs,
    aiPlan,
  ]);

  // Derived Current Weight
  const sortedLogs = sortWeightLogsChronologically(weightLogs);
  const currentWeightKg =
    sortedLogs.length > 0 ? sortedLogs[sortedLogs.length - 1].weightKg : startWeightKg;

  // Derived BMI, Ideal Range & Goal Progress
  const bmi = calculateBmi(currentWeightKg, heightCm);
  const bmiInfo = classifyBmi(bmi);
  const idealRange = calculateIdealWeightRange(heightCm);
  const goalProgress = calculateGoalProgress(
    startWeightKg,
    currentWeightKg,
    targetWeightKg
  );

  // Derived Fasting Status
  const fastingStatus = evaluateFastingStatus(
    fastingProtocol,
    fastingActive,
    fastingStartEpochMs,
    fastingTargetEpochMs,
    nowEpochMs
  );

  // Derived Live Calendar Clock (Jam, Tanggal & Hari) and Active Calendar Diet Schedule
  const liveClockInfo = formatLiveCalendarClock(nowEpochMs);
  const activeCalendarDiet = getCalendarDailyDietRecommendation(
    selectedDietDateStr,
    fastingProtocol,
    fastingStatus.eatingWindow,
    aiPlan.dailyCalorieTarget
  );

  // Update browser document title based on Accounts Hub vs Opened Account Fasting Status
  useEffect(() => {
    if (selectedPersonalId === null) {
      document.title = 'AILO GOALS: Pilih Akun Personal';
    } else if (fastingStatus.isActive && !fastingStatus.isCompleted) {
      document.title = `[PUASA IF ${fastingStatus.formattedRemaining}] ${displayName} · AILO GOALS`;
    } else {
      document.title = `${displayName} · AILO GOALS`;
    }
  }, [
    selectedPersonalId,
    displayName,
    fastingStatus.isActive,
    fastingStatus.isCompleted,
    fastingStatus.formattedRemaining,
  ]);

  // 1-Second Interval Ticker for Intermittent Fasting Countdown & Alarm Detection
  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentNow = Date.now();
      setNowEpochMs(currentNow);

      if (
        fastingActive &&
        fastingTargetEpochMs > fastingStartEpochMs &&
        currentNow >= fastingTargetEpochMs &&
        alarmFiredForTargetRef.current !== fastingTargetEpochMs
      ) {
        alarmFiredForTargetRef.current = fastingTargetEpochMs;
        setIsAlarmRinging(true);
        startLoopingAlarm();
        sendFastingNotification(
          `Waktu Puasa ${fastingProtocol} Selesai!`,
          'Target puasa Intermittent Fasting Anda telah tercapai. Silakan berbuka dengan air putih dan nutrisi seimbang.'
        );
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [fastingActive, fastingStartEpochMs, fastingTargetEpochMs, fastingProtocol]);

  // Keep opened person's entry in personalProfilesMap synchronized in real time when editing inside their dashboard
  useEffect(() => {
    if (!selectedPersonalId || !cloudDataLoaded) return;
    setPersonalProfilesMap((prev) => {
      const existing =
        prev[selectedPersonalId] || DEFAULT_PERSONAL_PROFILES.idealfit_cloud_main;
      return {
        ...prev,
        [selectedPersonalId]: {
          ...existing,
          ownerId: selectedPersonalId,
          displayName: displayName.trim() || existing.displayName,
          heightCm,
          startWeightKg,
          currentWeightKg,
          targetWeightKg,
          activityLevel,
          dietaryPreference,
          fastingProtocol,
          fastingActive,
          fastingStartEpochMs,
          fastingTargetEpochMs,
        },
      };
    });
  }, [
    selectedPersonalId,
    cloudDataLoaded,
    displayName,
    heightCm,
    startWeightKg,
    currentWeightKg,
    targetWeightKg,
    activityLevel,
    dietaryPreference,
    fastingProtocol,
    fastingActive,
    fastingStartEpochMs,
    fastingTargetEpochMs,
  ]);

  // Listen to Firebase Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const normalizePersonalName = (rawName: unknown, slotId: string): string => {
    if (typeof rawName === 'string' && rawName.trim()) {
      const trimmed = rawName.trim();
      if (trimmed === 'Pengguna IdealFit' || trimmed === 'Pengguna AILO GOALS') {
        return DEFAULT_PERSONAL_PROFILES[slotId]?.displayName || 'Personal 1 (Utama)';
      }
      return trimmed;
    }
    return DEFAULT_PERSONAL_PROFILES[slotId]?.displayName || 'Personal 1 (Utama)';
  };

  // Discover all saved personal profiles (Personal 1..6) from Firebase Firestore on startup without resurrecting deleted accounts
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    async function discoverAllPersonalProfiles() {
      const discoveredMap: Record<string, PersonalProfileRecord> = {
        ...DEFAULT_PERSONAL_PROFILES,
      };
      const existingInCloud: string[] = [];

      for (const slotId of WORKSPACE_PERSONAL_SLOT_IDS) {
        try {
          const snap = await getDoc(doc(db, 'userProfiles', slotId));
          if (!cancelled && snap.exists()) {
            const d = snap.data();
            existingInCloud.push(slotId);
            discoveredMap[slotId] = {
              ownerId: slotId,
              displayName: normalizePersonalName(d.displayName, slotId),
              heightCm: typeof d.heightCm === 'number' ? d.heightCm : 168,
              startWeightKg: typeof d.startWeightKg === 'number' ? d.startWeightKg : 70,
              currentWeightKg:
                typeof d.currentWeightKg === 'number'
                  ? d.currentWeightKg
                  : typeof d.startWeightKg === 'number'
                  ? d.startWeightKg
                  : 70,
              targetWeightKg: typeof d.targetWeightKg === 'number' ? d.targetWeightKg : 60,
              activityLevel:
                typeof d.activityLevel === 'string'
                  ? (d.activityLevel as ActivityLevel)
                  : 'moderate',
              dietaryPreference:
                typeof d.dietaryPreference === 'string'
                  ? d.dietaryPreference
                  : 'Tinggi protein seimbang',
              fastingProtocol:
                typeof d.fastingProtocol === 'string'
                  ? (d.fastingProtocol as FastingProtocol)
                  : '16:8',
              fastingActive: typeof d.fastingActive === 'boolean' ? d.fastingActive : true,
              fastingStartEpochMs:
                typeof d.fastingStartEpochMs === 'number'
                  ? d.fastingStartEpochMs
                  : Date.now() - 8 * 3600 * 1000,
              fastingTargetEpochMs:
                typeof d.fastingTargetEpochMs === 'number'
                  ? d.fastingTargetEpochMs
                  : Date.now() + 8 * 3600 * 1000,
            };
          }
        } catch {
          // ignore individual slot discovery error
        }
      }

      const resolvedSlots = resolveDiscoveredSlots(
        existingInCloud,
        WORKSPACE_PERSONAL_SLOT_IDS
      );

      // Only seed the primary default profile if the Firestore database has zero profiles at all
      if (!cancelled && existingInCloud.length === 0 && resolvedSlots.length > 0) {
        const firstId = resolvedSlots[0];
        const starterProfile = DEFAULT_PERSONAL_PROFILES[firstId];
        if (starterProfile) {
          try {
            await setDoc(doc(db, 'userProfiles', firstId), {
              ...starterProfile,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // ignore offline seed attempt
          }
        }
      }

      if (!cancelled) {
        setPersonalProfilesMap((prev) => ({ ...prev, ...discoveredMap }));
        setActiveSlotIds(resolvedSlots);
        setIsDiscoveringProfiles(false);
      }
    }

    discoverAllPersonalProfiles();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  // Load Latest Data from Firebase Firestore whenever a specific personal account is clicked & opened
  useEffect(() => {
    if (!authReady || !selectedPersonalId) return;
    let cancelled = false;
    const ownerId = selectedPersonalId;

    async function loadUserCloudData() {
      setIsSyncingCloud(true);
      setCloudDataLoaded(false);

      const fallbackProfile =
        personalProfilesMap[ownerId] ||
        DEFAULT_PERSONAL_PROFILES[ownerId] ||
        DEFAULT_PERSONAL_PROFILES.idealfit_cloud_main;

      let loadedDisplayName = fallbackProfile.displayName;
      let loadedStartWeight = fallbackProfile.startWeightKg;

      // 1. Load Profile from Firebase Firestore
      const profilePath = `userProfiles/${ownerId}`;
      try {
        const snap = await getDoc(doc(db, 'userProfiles', ownerId));
        if (!cancelled && snap.exists()) {
          const data = snap.data();
          loadedDisplayName = normalizePersonalName(data.displayName, ownerId);
          setDisplayName(loadedDisplayName);
          if (typeof data.heightCm === 'number') {
            setHeightCm(data.heightCm);
            setHeightInputStr(String(data.heightCm));
          }
          if (typeof data.startWeightKg === 'number') {
            loadedStartWeight = data.startWeightKg;
            setStartWeightKg(data.startWeightKg);
            setStartWeightInputStr(String(data.startWeightKg));
          }
          if (typeof data.targetWeightKg === 'number') {
            setTargetWeightKg(data.targetWeightKg);
            setTargetWeightInputStr(String(data.targetWeightKg));
          }
          if (typeof data.activityLevel === 'string') {
            setActivityLevel(data.activityLevel as ActivityLevel);
          }
          if (typeof data.dietaryPreference === 'string') {
            setDietaryPreference(data.dietaryPreference);
          }
          if (typeof data.fastingProtocol === 'string') {
            setFastingProtocol(data.fastingProtocol as FastingProtocol);
          }
          if (typeof data.fastingActive === 'boolean') {
            setFastingActive(data.fastingActive);
          }
          if (typeof data.fastingStartEpochMs === 'number') {
            setFastingStartEpochMs(data.fastingStartEpochMs);
          }
          if (typeof data.fastingTargetEpochMs === 'number') {
            setFastingTargetEpochMs(data.fastingTargetEpochMs);
          }
        } else if (!cancelled) {
          // Initialize from fallback profile for this person
          setDisplayName(fallbackProfile.displayName);
          setHeightCm(fallbackProfile.heightCm);
          setHeightInputStr(String(fallbackProfile.heightCm));
          setStartWeightKg(fallbackProfile.startWeightKg);
          setStartWeightInputStr(String(fallbackProfile.startWeightKg));
          setTargetWeightKg(fallbackProfile.targetWeightKg);
          setTargetWeightInputStr(String(fallbackProfile.targetWeightKg));
          setActivityLevel(fallbackProfile.activityLevel);
          setDietaryPreference(fallbackProfile.dietaryPreference);
          setFastingProtocol(fallbackProfile.fastingProtocol);
          setFastingActive(fallbackProfile.fastingActive);
          setFastingStartEpochMs(fallbackProfile.fastingStartEpochMs);
          setFastingTargetEpochMs(fallbackProfile.fastingTargetEpochMs);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, profilePath);
      }

      // 2. Load Weight Entries from Firebase Firestore (deduplicate same dateStr so the latest deterministic entry wins)
      try {
        const q = query(
          collection(db, 'weightEntries'),
          where('ownerId', '==', ownerId),
          limit(50)
        );
        const snap = await getDocs(q);
        if (!cancelled) {
          if (!snap.empty) {
            const byDate = new Map<string, WeightLogPoint>();
            for (const d of snap.docs) {
              const raw = d.data();
              const entry: WeightLogPoint = {
                id: d.id,
                dateStr: String(raw.dateStr || '2026-12-09'),
                weightKg: Number(raw.weightKg || 70),
                note: String(raw.note || ''),
              };
              const deterministicId = `${ownerId}_${entry.dateStr.replace(/[^0-9]/g, '')}`;
              const existing = byDate.get(entry.dateStr);
              if (
                !existing ||
                entry.id === deterministicId ||
                (existing.id !== deterministicId && entry.id > existing.id)
              ) {
                byDate.set(entry.dateStr, entry);
              }
            }
            setWeightLogs(sortWeightLogsChronologically(Array.from(byDate.values())));
          } else if (ownerId === 'idealfit_cloud_main') {
            setWeightLogs(DEFAULT_DEMO_LOGS);
          } else {
            // Clean starter log for this personal profile so profiles never mix weight histories
            const todayIso = formatLiveCalendarClock(Date.now()).isoDateStr;
            setWeightLogs([
              {
                id: `${ownerId}_${todayIso.replace(/[^0-9]/g, '')}`,
                dateStr: todayIso,
                weightKg: fallbackProfile.currentWeightKg || loadedStartWeight,
                note: `Catatan awal ${loadedDisplayName}`,
              },
            ]);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'weightEntries');
      }

      // 3. Load Saved AI Plan Summary from Firebase Firestore
      const aiPlanPath = `aiPlans/${ownerId}`;
      try {
        const planSnap = await getDoc(doc(db, 'aiPlans', ownerId));
        if (!cancelled && planSnap.exists()) {
          const pData = planSnap.data();
          setAiPlan((prev) => ({
            ...prev,
            planTitle:
              typeof pData.planTitle === 'string' ? pData.planTitle : prev.planTitle,
            dailyCalorieTarget:
              typeof pData.dailyCalorieTarget === 'number'
                ? pData.dailyCalorieTarget
                : prev.dailyCalorieTarget,
            proteinGrams:
              typeof pData.proteinGrams === 'number'
                ? pData.proteinGrams
                : prev.proteinGrams,
            carbsGrams:
              typeof pData.carbsGrams === 'number' ? pData.carbsGrams : prev.carbsGrams,
            fatGrams:
              typeof pData.fatGrams === 'number' ? pData.fatGrams : prev.fatGrams,
            summaryAdvice:
              typeof pData.summaryAdvice === 'string'
                ? pData.summaryAdvice
                : prev.summaryAdvice,
          }));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, aiPlanPath);
      }

      if (!cancelled) {
        setCloudDataLoaded(true);
        setDbSyncStatus(`Data ${loadedDisplayName} aktif di Firebase`);
        setIsSyncingCloud(false);
      }
    }

    loadUserCloudData();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, selectedPersonalId]);

  // Persist Profile Helper (Always saves directly to Firebase Firestore using activeOwnerId)
  const syncProfileToFirestore = async (
    overrides?: Partial<{
      displayName: string;
      heightCm: number;
      startWeightKg: number;
      currentWeightKg: number;
      targetWeightKg: number;
      activityLevel: ActivityLevel;
      dietaryPreference: string;
      fastingProtocol: FastingProtocol;
      fastingActive: boolean;
      fastingStartEpochMs: number;
      fastingTargetEpochMs: number;
    }>
  ) => {
    setIsSyncingCloud(true);
    const ownerId = activeOwnerId;
    const path = `userProfiles/${ownerId}`;
    const cleanName = (overrides?.displayName ?? displayName).trim() || 'Personal AILO GOALS';
    const payload = {
      ownerId,
      displayName: cleanName.slice(0, 80),
      heightCm: overrides?.heightCm ?? heightCm,
      startWeightKg: overrides?.startWeightKg ?? startWeightKg,
      currentWeightKg: overrides?.currentWeightKg ?? currentWeightKg,
      targetWeightKg: overrides?.targetWeightKg ?? targetWeightKg,
      activityLevel: overrides?.activityLevel ?? activityLevel,
      dietaryPreference: (overrides?.dietaryPreference ?? dietaryPreference).slice(0, 120),
      fastingProtocol: overrides?.fastingProtocol ?? fastingProtocol,
      fastingActive: overrides?.fastingActive ?? fastingActive,
      fastingStartEpochMs: overrides?.fastingStartEpochMs ?? fastingStartEpochMs,
      fastingTargetEpochMs: overrides?.fastingTargetEpochMs ?? fastingTargetEpochMs,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'userProfiles', ownerId), payload);
      const nowTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setLastAutoSavedAt(nowTime);
      setDbSyncStatus(`Otomatis tersimpan di Firebase (${nowTime})`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  // Automatic Real-Time Debounced Sync to Firebase Firestore whenever ANY profile/name/goal/diet/fasting state changes
  useEffect(() => {
    if (!selectedPersonalId || !cloudDataLoaded) return;
    const timer = window.setTimeout(() => {
      syncProfileToFirestore();
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedPersonalId,
    cloudDataLoaded,
    displayName,
    heightCm,
    startWeightKg,
    currentWeightKg,
    targetWeightKg,
    activityLevel,
    dietaryPreference,
    fastingProtocol,
    fastingActive,
    fastingStartEpochMs,
    fastingTargetEpochMs,
  ]);

  // Handlers for Opening Account, Returning to Accounts Hub, Renaming, Adding, and Deleting Personal Accounts
  const handleSelectPersonalProfile = (targetOwnerId: string) => {
    setNewWeightInput('');
    setNewNoteInput('');
    setWeightFormError(null);
    setProfileFormError(null);
    setConfirmDeleteInProfileTab(false);
    setActiveTab('tracker');
    setSelectedPersonalId(targetOwnerId);
  };

  const handleBackToAccountsHub = () => {
    setNewWeightInput('');
    setNewNoteInput('');
    setWeightFormError(null);
    setProfileFormError(null);
    setConfirmDeleteInProfileTab(false);
    setCloudDataLoaded(false);
    setSelectedPersonalId(null);
  };

  const handleRenameActiveProfile = (newName: string) => {
    setDisplayName(newName);
  };

  const handleRenameProfileFromHub = async (ownerId: string, newName: string) => {
    const cleanName = newName.trim().slice(0, 80);
    if (!cleanName) return;
    const base =
      personalProfilesMap[ownerId] ||
      DEFAULT_PERSONAL_PROFILES[ownerId] ||
      DEFAULT_PERSONAL_PROFILES.idealfit_cloud_main;
    const updatedRecord: PersonalProfileRecord = {
      ...base,
      ownerId,
      displayName: cleanName,
    };

    setPersonalProfilesMap((prev) => ({
      ...prev,
      [ownerId]: updatedRecord,
    }));

    try {
      await setDoc(doc(db, 'userProfiles', ownerId), {
        ownerId: updatedRecord.ownerId,
        displayName: updatedRecord.displayName,
        heightCm: updatedRecord.heightCm,
        startWeightKg: updatedRecord.startWeightKg,
        currentWeightKg: updatedRecord.currentWeightKg,
        targetWeightKg: updatedRecord.targetWeightKg,
        activityLevel: updatedRecord.activityLevel,
        dietaryPreference: updatedRecord.dietaryPreference.slice(0, 120),
        fastingProtocol: updatedRecord.fastingProtocol,
        fastingActive: updatedRecord.fastingActive,
        fastingStartEpochMs: updatedRecord.fastingStartEpochMs,
        fastingTargetEpochMs: updatedRecord.fastingTargetEpochMs,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userProfiles/${ownerId}`);
    }
  };

  const handleAddPersonalProfile = async () => {
    const nextSlotId = pickNextAvailableSlotId(
      WORKSPACE_PERSONAL_SLOT_IDS,
      activeSlotIds
    );
    if (!nextSlotId) return;

    const newProfile =
      DEFAULT_PERSONAL_PROFILES[nextSlotId] ||
      DEFAULT_PERSONAL_PROFILES.idealfit_personal_2;

    setActiveSlotIds((prev) =>
      WORKSPACE_PERSONAL_SLOT_IDS.filter(
        (id) => prev.includes(id) || id === nextSlotId
      )
    );
    setPersonalProfilesMap((prev) => ({
      ...prev,
      [nextSlotId]: newProfile,
    }));

    try {
      await setDoc(doc(db, 'userProfiles', nextSlotId), {
        ...newProfile,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `userProfiles/${nextSlotId}`);
    }
  };

  const handleDeletePersonalProfile = async (targetOwnerId: string) => {
    if (!canDeletePersonalAccount(activeSlotIds, targetOwnerId)) return;

    setDeletingOwnerId(targetOwnerId);
    setConfirmDeleteInProfileTab(false);

    // If user is currently inside this account, detach first so debounced auto-save cannot re-create the deleted doc
    if (selectedPersonalId === targetOwnerId) {
      setCloudDataLoaded(false);
      setSelectedPersonalId(null);
    }

    try {
      // 1. Delete all weightEntries belonging to this personal account
      const weightQuery = query(
        collection(db, 'weightEntries'),
        where('ownerId', '==', targetOwnerId),
        limit(100)
      );
      const weightSnap = await getDocs(weightQuery);
      for (const entryDoc of weightSnap.docs) {
        await deleteDoc(doc(db, 'weightEntries', entryDoc.id));
      }

      // 2. Delete saved AI plan summary for this account (if present)
      try {
        await deleteDoc(doc(db, 'aiPlans', targetOwnerId));
      } catch {
        // ignore if aiPlan doc did not exist
      }

      // 3. Delete the userProfile document in Firestore
      await deleteDoc(doc(db, 'userProfiles', targetOwnerId));

      // 4. Update local state immediately
      setActiveSlotIds((prev) => removeAccountFromSlots(prev, targetOwnerId));
      setPersonalProfilesMap((prev) => {
        const next = { ...prev };
        delete next[targetOwnerId];
        return next;
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `userProfiles/${targetOwnerId}`
      );
    } finally {
      setDeletingOwnerId(null);
    }
  };

  // Automatic Real-Time Sync for Daily Weight Journal Input (saves automatically to Firebase as user types valid weight, date, or note without needing confirmation)
  useEffect(() => {
    if (!selectedPersonalId || !cloudDataLoaded) return;
    const trimmed = newWeightInput.trim();
    if (!trimmed) return;

    const check = validateWeightInput(newWeightInput, newDateInput, newNoteInput);
    if (!check.valid || check.weightKg === undefined) return;

    const timer = window.setTimeout(async () => {
      const ownerId = activeOwnerId;
      const cleanDate = newDateInput.trim();
      const cleanNote = newNoteInput.trim().slice(0, 160);
      const deterministicEntryId = `${ownerId}_${cleanDate.replace(/[^0-9]/g, '')}`;

      const autoEntry: WeightLogPoint = {
        id: deterministicEntryId,
        dateStr: cleanDate,
        weightKg: check.weightKg!,
        note: cleanNote,
      };

      // Find any older timestamp-suffixed docIds for this same dateStr so we can remove them from Firestore
      const obsoleteSameDateIds = weightLogs
        .filter(
          (item) =>
            item.dateStr === cleanDate &&
            item.id !== deterministicEntryId &&
            !item.id.startsWith('seed-')
        )
        .map((item) => item.id);

      // Upsert by dateStr or id in local state immediately
      setWeightLogs((prev) => {
        const filtered = prev.filter(
          (item) => item.id !== deterministicEntryId && item.dateStr !== cleanDate
        );
        return sortWeightLogsChronologically([...filtered, autoEntry]);
      });

      setIsSyncingCloud(true);
      try {
        for (const oldId of obsoleteSameDateIds) {
          await deleteDoc(doc(db, 'weightEntries', oldId));
        }
        await setDoc(doc(db, 'weightEntries', deterministicEntryId), {
          ownerId,
          dateStr: autoEntry.dateStr,
          weightKg: autoEntry.weightKg,
          note: autoEntry.note,
          createdAt: serverTimestamp(),
        });
        const nowTime = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setLastAutoSavedAt(nowTime);
        setDbSyncStatus(
          `Berat ${autoEntry.weightKg} kg (${autoEntry.dateStr}) otomatis tersimpan di Firebase`
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `weightEntries/${deterministicEntryId}`
        );
      } finally {
        setIsSyncingCloud(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudDataLoaded, newWeightInput, newDateInput, newNoteInput, activeOwnerId]);

  // Explicit Sync All Data (Profile, Weight Logs <= 10, AI Plan) to Firebase Firestore
  const handleSyncAllToDatabase = async () => {
    setIsSyncingCloud(true);
    const ownerId = activeOwnerId;

    // 1. Save UserProfile
    await syncProfileToFirestore();

    // 2. Save up to 8 recent weight entries to Firestore (respecting quota rules <= 10 docs)
    const entriesToSync = sortedLogs.slice(-8);
    const updatedLogs: WeightLogPoint[] = [];
    for (const item of entriesToSync) {
      const cleanId = item.id.startsWith(ownerId)
        ? item.id
        : `${ownerId}_${item.dateStr.replace(/[^0-9]/g, '')}_${item.id.replace(/[^a-zA-Z0-9]/g, '')}`;
      updatedLogs.push({ ...item, id: cleanId });
      try {
        await setDoc(doc(db, 'weightEntries', cleanId), {
          ownerId,
          dateStr: item.dateStr,
          weightKg: item.weightKg,
          note: (item.note || '').slice(0, 160),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `weightEntries/${cleanId}`);
      }
    }
    if (updatedLogs.length > 0) {
      setWeightLogs(sortWeightLogsChronologically(updatedLogs));
    }

    // 3. Save AI Plan Summary
    const planPath = `aiPlans/${ownerId}`;
    try {
      await setDoc(doc(db, 'aiPlans', ownerId), {
        ownerId,
        planTitle: String(aiPlan.planTitle || 'Program AILO GOALS AI').slice(0, 120),
        dailyCalorieTarget: Number(aiPlan.dailyCalorieTarget || 1650),
        proteinGrams: Number(aiPlan.proteinGrams || 120),
        carbsGrams: Number(aiPlan.carbsGrams || 150),
        fatGrams: Number(aiPlan.fatGrams || 50),
        summaryAdvice: String(aiPlan.summaryAdvice || '').slice(0, 600),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, planPath);
    }

    setDbSyncStatus('Seluruh Riwayat Berat, Puasa & AI Tersimpan di Firebase');
    setIsSyncingCloud(false);
  };

  // Handlers: Weight Log Form (Automatically saves new entry + any unsynced starter entries to Firebase Firestore)
  const handleAddWeightLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setWeightFormError(null);

    const check = validateWeightInput(newWeightInput, newDateInput, newNoteInput);
    if (!check.valid || check.weightKg === undefined) {
      setWeightFormError(check.error || 'Input tidak valid.');
      return;
    }

    const ownerId = activeOwnerId;
    const cleanNote = newNoteInput.trim().slice(0, 160);
    const entryId = `${ownerId}_${newDateInput.replace(/[^0-9]/g, '')}_${Date.now()}`;

    const newEntry: WeightLogPoint = {
      id: entryId,
      dateStr: newDateInput.trim(),
      weightKg: check.weightKg,
      note: cleanNote,
    };

    // Convert any unsynced seed-* logs into owner-prefixed IDs so the full chart history is persisted in Firestore
    const unsyncedSeedEntries: WeightLogPoint[] = [];
    const normalizedExisting = weightLogs.map((item) => {
      if (item.id.startsWith('seed-')) {
        const cloudSeedId = `${ownerId}_${item.id.replace(/[^a-zA-Z0-9]/g, '_')}`;
        const migrated = { ...item, id: cloudSeedId };
        unsyncedSeedEntries.push(migrated);
        return migrated;
      }
      return item;
    });

    const nextLogs = sortWeightLogsChronologically([...normalizedExisting, newEntry]);
    const latestWeight = nextLogs[nextLogs.length - 1].weightKg;
    setWeightLogs(nextLogs);
    setNewWeightInput('');
    setNewNoteInput('');

    setIsSyncingCloud(true);
    try {
      // If starter seed logs were not yet saved in Firestore, persist them first (up to 6 docs)
      for (const seedItem of unsyncedSeedEntries.slice(-6)) {
        await setDoc(doc(db, 'weightEntries', seedItem.id), {
          ownerId,
          dateStr: seedItem.dateStr,
          weightKg: seedItem.weightKg,
          note: (seedItem.note || '').slice(0, 160),
          createdAt: serverTimestamp(),
        });
      }

      // Save the newly input weight entry directly to Firebase Firestore
      await setDoc(doc(db, 'weightEntries', entryId), {
        ownerId,
        dateStr: newEntry.dateStr,
        weightKg: newEntry.weightKg,
        note: newEntry.note,
        createdAt: serverTimestamp(),
      });

      // Immediately update userProfile in Firebase Firestore with the latest currentWeightKg
      await syncProfileToFirestore({ currentWeightKg: latestWeight });
      setDbSyncStatus(`Catatan berat ${newEntry.weightKg} kg otomatis tersimpan di Firebase`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `weightEntries/${entryId}`);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleDeleteWeightLog = async (id: string) => {
    const remaining = weightLogs.filter((item) => item.id !== id);
    setWeightLogs(remaining);
    if (!id.startsWith('seed-') && !id.startsWith('local_')) {
      try {
        await deleteDoc(doc(db, 'weightEntries', id));
        const sortedRemaining = sortWeightLogsChronologically(remaining);
        const latestWeight =
          sortedRemaining.length > 0
            ? sortedRemaining[sortedRemaining.length - 1].weightKg
            : startWeightKg;
        await syncProfileToFirestore({ currentWeightKg: latestWeight });
        setDbSyncStatus('Catatan dihapus dari Database Firebase');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `weightEntries/${id}`);
      }
    }
  };

  // Handlers: Intermittent Fasting Controls (All automatically saved to Firebase Firestore)
  const handleSelectFastingProtocol = async (proto: FastingProtocol) => {
    setFastingProtocol(proto);
    stopLoopingAlarm();
    setIsAlarmRinging(false);

    const hours = FASTING_PROTOCOL_HOURS[proto].fast;
    const newTarget = fastingStartEpochMs + hours * 3600 * 1000;
    setFastingTargetEpochMs(newTarget);
    await syncProfileToFirestore({
      fastingProtocol: proto,
      fastingTargetEpochMs: newTarget,
    });
  };

  const handleUpdateCustomFastingStartTime = async (startHm: string) => {
    stopLoopingAlarm();
    setIsAlarmRinging(false);
    const now = Date.now();
    const computed = computeScheduleFromCustomStartHm(startHm, fastingProtocol, now);
    alarmFiredForTargetRef.current = null;

    setFastingStartEpochMs(computed.startEpochMs);
    setFastingTargetEpochMs(computed.targetEpochMs);
    setFastingActive(true);
    setNowEpochMs(now);

    await syncProfileToFirestore({
      fastingActive: true,
      fastingStartEpochMs: computed.startEpochMs,
      fastingTargetEpochMs: computed.targetEpochMs,
    });
  };

  const handleStartFasting = async () => {
    stopLoopingAlarm();
    setIsAlarmRinging(false);
    const startMs = Date.now();
    const hours = FASTING_PROTOCOL_HOURS[fastingProtocol].fast;
    const targetMs = startMs + hours * 3600 * 1000;
    alarmFiredForTargetRef.current = null;

    setFastingStartEpochMs(startMs);
    setFastingTargetEpochMs(targetMs);
    setFastingActive(true);
    setNowEpochMs(startMs);

    sendFastingNotification(
      `Puasa Intermittent Fasting (${fastingProtocol}) Dimulai`,
      `Target waktu puasa ${hours} jam sedang berlangsung. Tetap terhidrasi dengan air putih!`
    );

    await syncProfileToFirestore({
      fastingActive: true,
      fastingStartEpochMs: startMs,
      fastingTargetEpochMs: targetMs,
    });
  };

  const handleStopFasting = async () => {
    stopLoopingAlarm();
    setIsAlarmRinging(false);
    setFastingActive(false);

    await syncProfileToFirestore({
      fastingActive: false,
    });
  };

  const handleSimulateLastFiveSeconds = async () => {
    stopLoopingAlarm();
    setIsAlarmRinging(false);
    const hours = FASTING_PROTOCOL_HOURS[fastingProtocol].fast;
    const totalMs = hours * 3600 * 1000;
    const now = Date.now();
    const simulatedTarget = now + 5000;
    const simulatedStart = simulatedTarget - totalMs;
    alarmFiredForTargetRef.current = null;

    setFastingStartEpochMs(simulatedStart);
    setFastingTargetEpochMs(simulatedTarget);
    setFastingActive(true);
    setNowEpochMs(now);

    await syncProfileToFirestore({
      fastingActive: true,
      fastingStartEpochMs: simulatedStart,
      fastingTargetEpochMs: simulatedTarget,
    });
  };

  const handleRequestNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      await sendFastingNotification(
        'Notifikasi AILO GOALS Aktif',
        'HP & browser Anda siap menerima status live dan alarm ketika waktu puasa selesai.'
      );
    }
  };

  const handleTestAlarmSound = () => {
    playAlarmChime();
    sendFastingNotification(
      'Tes Alarm Puasa AILO GOALS',
      'Bunyi alarm dan getaran notifikasi berfungsi dengan baik.'
    );
  };

  const handleDismissAlarm = async () => {
    stopLoopingAlarm();
    setIsAlarmRinging(false);
    setFastingActive(false);
    await syncProfileToFirestore({ fastingActive: false });
  };

  // Handler: Generate Personalized AI Plan (Automatically saved to Firebase Firestore)
  const handleGenerateAiPlan = async (
    workoutFocus: string,
    customDiet: string,
    targetDateStr?: string
  ) => {
    setIsGeneratingAi(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentWeightKg,
          targetWeightKg,
          heightCm,
          activityLevel,
          fastingProtocol,
          dietaryPreference: customDiet,
          workoutFocus,
          targetDateStr: targetDateStr || selectedDietDateStr,
          eatingWindowRange: `${fastingStatus.eatingWindow.eatingWindowStartHm} – ${fastingStatus.eatingWindow.eatingWindowEndHm}`,
        }),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || 'Gagal memuat rekomendasi AI.');
      }
      setAiPlan(data);

      const ownerId = activeOwnerId;
      const planPath = `aiPlans/${ownerId}`;
      try {
        await setDoc(doc(db, 'aiPlans', ownerId), {
          ownerId,
          planTitle: String(data.planTitle || 'Program AILO GOALS AI').slice(0, 120),
          dailyCalorieTarget: Number(data.dailyCalorieTarget || 1650),
          proteinGrams: Number(data.proteinGrams || 120),
          carbsGrams: Number(data.carbsGrams || 150),
          fatGrams: Number(data.fatGrams || 50),
          summaryAdvice: String(data.summaryAdvice || '').slice(0, 600),
          updatedAt: serverTimestamp(),
        });
        setDbSyncStatus('Rekomendasi Olahraga & Diet AI tersimpan di Firebase');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, planPath);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setAiError(msg);
    } finally {
      setIsGeneratingAi(false);
    }
  };

  // Helper: Live non-destructive sync when user types a valid in-range number (auto-saves immediately via effect without confirmation)
  const handleHeightDraftChange = (val: string) => {
    setHeightInputStr(val);
    setProfileFormError(null);
    const parsed = parseLocaleNumber(val);
    if (Number.isFinite(parsed) && parsed >= 100 && parsed <= 250) {
      setHeightCm(Math.round(parsed));
    }
  };

  const handleStartWeightDraftChange = (val: string) => {
    setStartWeightInputStr(val);
    setProfileFormError(null);
    const parsed = parseLocaleNumber(val);
    if (Number.isFinite(parsed) && parsed >= 25 && parsed <= 300) {
      const rounded = Math.round(parsed * 10) / 10;
      setStartWeightKg(rounded);
    }
  };

  const handleTargetWeightDraftChange = (val: string) => {
    setTargetWeightInputStr(val);
    setProfileFormError(null);
    const parsed = parseLocaleNumber(val);
    if (Number.isFinite(parsed) && parsed >= 25 && parsed <= 300) {
      setTargetWeightKg(Math.round(parsed * 10) / 10);
    }
  };

  const handleSaveProfileGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFormError(null);

    const check = validateProfileGoalsInput(
      heightInputStr,
      startWeightInputStr,
      targetWeightInputStr
    );
    if (
      !check.valid ||
      check.heightCm === undefined ||
      check.startWeightKg === undefined ||
      check.targetWeightKg === undefined
    ) {
      setProfileFormError(check.error || 'Periksa kembali nilai input Anda.');
      return;
    }

    setHeightCm(check.heightCm);
    setStartWeightKg(check.startWeightKg);
    setTargetWeightKg(check.targetWeightKg);
    setHeightInputStr(String(check.heightCm));
    setStartWeightInputStr(String(check.startWeightKg));
    setTargetWeightInputStr(String(check.targetWeightKg));

    await syncProfileToFirestore({
      heightCm: check.heightCm,
      startWeightKg: check.startWeightKg,
      targetWeightKg: check.targetWeightKg,
    });
  };

  // Handler: Google Sign-In
  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthError(msg);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <div className="min-h-screen flex flex-col studio-ambient-bg text-slate-900 dark:text-slate-100 pb-20 md:pb-12">
      {/* Top Bar Contract: Zone 1 (1-line Brand) — Zone 2 (4 single-line nav links when inside an account) — Zone 3 (1 primary action) */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 px-4 sm:px-8 py-3.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-indigo-100 dark:border-slate-800 shadow-2xs">
        {/* Zone 1: Brand Title (clicking returns to Account Selection Hub) */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleBackToAccountsHub();
          }}
          className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-indigo-700 via-teal-600 to-emerald-600 dark:from-indigo-400 dark:via-teal-300 dark:to-emerald-400 bg-clip-text text-transparent font-display whitespace-nowrap shrink-0"
        >
          AILO GOALS
        </a>

        {/* Zone 2: 4 Clean Single-Line Text Navigation Links (Shown ONLY after an account is clicked) */}
        {selectedPersonalId !== null && (
          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <button
              type="button"
              onClick={() => setActiveTab('tracker')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'tracker'
                  ? 'text-indigo-700 dark:text-indigo-300 font-bold underline underline-offset-8 decoration-indigo-600 decoration-2'
                  : 'hover:text-indigo-700 dark:hover:text-white'
              }`}
            >
              Grafik Berat
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fasting')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'fasting'
                  ? 'text-teal-700 dark:text-teal-300 font-bold underline underline-offset-8 decoration-teal-600 decoration-2'
                  : 'hover:text-teal-700 dark:hover:text-white'
              }`}
            >
              Timer Puasa IF
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ai-coach')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'ai-coach'
                  ? 'text-indigo-700 dark:text-indigo-300 font-bold underline underline-offset-8 decoration-indigo-600 decoration-2'
                  : 'hover:text-indigo-700 dark:hover:text-white'
              }`}
            >
              Olahraga & Diet AI
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'profile'
                  ? 'text-emerald-700 dark:text-emerald-300 font-bold underline underline-offset-8 decoration-emerald-600 decoration-2'
                  : 'hover:text-emerald-700 dark:hover:text-white'
              }`}
            >
              Database & Target
            </button>
          </nav>
        )}

        {/* Zone 3: 1 Primary Action (Install on Android PWA Button) */}
        <div className="flex items-center shrink-0">
          <PWAInstallModalButton />
        </div>
      </header>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Mode Offline Aktif — Data tersimpan di memori perangkat dan akan disinkronkan ke Firebase saat online.</span>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {selectedPersonalId === null ? (
          /* SCREEN 1: BERANDA PILIH AKUN PERSONAL (Muncul Akun Saja di Awal Dashboard) */
          <PersonalAccountsHub
            profiles={activeSlotIds.map(
              (slotId) =>
                personalProfilesMap[slotId] ||
                DEFAULT_PERSONAL_PROFILES[slotId] ||
                DEFAULT_PERSONAL_PROFILES.idealfit_cloud_main
            )}
            liveClockInfo={liveClockInfo}
            nowEpochMs={nowEpochMs}
            isLoadingProfiles={isDiscoveringProfiles}
            canAddMoreProfiles={activeSlotIds.length < WORKSPACE_PERSONAL_SLOT_IDS.length}
            deletingOwnerId={deletingOwnerId}
            onEnterProfile={handleSelectPersonalProfile}
            onRenameProfile={handleRenameProfileFromHub}
            onDeleteProfile={handleDeletePersonalProfile}
            onAddPersonalProfile={handleAddPersonalProfile}
          />
        ) : (
          /* SCREEN 2: DASHBOARD LENGKAP AKUN PERSONAL TERPILIH */
          <>
            {/* Compact Active Personal Account Context Bar + Back to Accounts Hub Button */}
            <div
              data-testid="active-account-bar"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-slate-800 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  data-testid="back-to-accounts-btn"
                  onClick={handleBackToAccountsHub}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Semua Akun</span>
                </button>

                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                    {getProfileInitials(
                      displayName,
                      Math.max(0, activeSlotIds.indexOf(selectedPersonalId))
                    )}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block leading-none">
                      Dashboard Akun Personal
                    </span>
                    <strong
                      data-testid="active-account-bar-name"
                      className="text-sm font-extrabold text-slate-900 dark:text-white truncate block"
                    >
                      {displayName}
                    </strong>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-slate-700 bg-indigo-50/60 dark:bg-slate-800 hover:bg-indigo-100 text-indigo-800 dark:text-indigo-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span>Ganti Nama & Target</span>
              </button>
            </div>

            {/* Global Live Intermittent Fasting Notification Banner + Jam, Tanggal & Hari */}
            <ActiveFastingBanner
              fastingStatus={fastingStatus}
              liveClockInfo={liveClockInfo}
              onOpenFastingTab={() => setActiveTab('fasting')}
              onOpenDietCalendarTab={() => setActiveTab('ai-coach')}
            />

            {/* Top Summary KPI Strip (4 Distinct Semantic Color Pillars) */}
        <section
          aria-label="Ringkasan Target Berat Badan Ideal"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {/* Card 1: Royal Indigo - Berat Saat Ini */}
          <div className="rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-indigo-800/60 p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-800 dark:text-indigo-300">
              <span>Berat Saat Ini</span>
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-xs shrink-0">
                <Scale className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-1">
              <span
                data-testid="kpi-current-weight"
                className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-indigo-950 dark:text-white whitespace-nowrap shrink-0"
              >
                {currentWeightKg} kg
              </span>
              <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 font-mono tabular-nums whitespace-nowrap">
                Awal {startWeightKg} kg
              </span>
            </div>
          </div>

          {/* Card 2: Emerald Jade - Target Berat Ideal */}
          <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-emerald-200 dark:border-emerald-800/60 p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <span>Target Berat Ideal</span>
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-xs shrink-0">
                <Target className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-1">
              <span
                data-testid="kpi-target-weight"
                className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0"
              >
                {targetWeightKg} kg
              </span>
              <span className="text-[11px] font-bold font-mono tabular-nums text-teal-800 dark:text-teal-300 whitespace-nowrap">
                {goalProgress.progressPercent}% Tercapai
              </span>
            </div>
          </div>

          {/* Card 3: Warm Amber Coral - Indeks Massa Tubuh (BMI) */}
          <div className="rounded-2xl bg-gradient-to-br from-amber-50 via-white to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-amber-200 dark:border-amber-800/60 p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-900 dark:text-amber-300">
              <span>Indeks Massa Tubuh (BMI)</span>
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-xs shrink-0">
                <Activity className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-1">
              <span
                data-testid="kpi-bmi-value"
                className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-amber-950 dark:text-white whitespace-nowrap shrink-0"
              >
                {bmi}
              </span>
              <span className="text-[11px] font-bold text-orange-800 dark:text-amber-300 truncate">
                {bmiInfo.label}
              </span>
            </div>
          </div>

          {/* Card 4: Ocean Cyan Sky - Status Database */}
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="text-left rounded-2xl bg-gradient-to-br from-cyan-50 via-white to-white dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-cyan-200 dark:border-cyan-800/60 hover:border-cyan-500 p-4 shadow-xs flex flex-col justify-between transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-cyan-900 dark:text-cyan-300">
              <span>Database Firebase</span>
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-600 to-blue-600 flex items-center justify-center text-white shadow-xs shrink-0">
                <Database className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5 flex flex-col justify-between">
              <span className="text-xs font-bold text-cyan-950 dark:text-white truncate">
                {isSyncingCloud ? 'Menyimpan ke Firebase...' : 'Cloud Firestore Aktif'}
              </span>
              <span
                data-testid="kpi-db-sync-status"
                className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 truncate mt-0.5"
              >
                {dbSyncStatus}
              </span>
            </div>
          </button>
        </section>

        {/* Motivational Coaching Spotlight Card */}
        <MotivationSpotlightCard
          progressPercent={goalProgress.progressPercent}
          fastingStatus={fastingStatus}
          remainingKg={goalProgress.remainingKg}
        />

        {/* TAB 1: GRAFIK BERAT BADAN & PENCATATAN HARIAN */}
        {activeTab === 'tracker' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left 8 Columns: Interactive Weight Progress Chart */}
              <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span
                      data-testid="ideal-range-badge"
                      className="text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                    >
                      Rentang Berat Ideal Tinggi {heightCm} cm: {idealRange.minKg} kg – {idealRange.maxKg} kg
                    </span>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                      Grafik Progres Menuju Berat Badan Ideal
                    </h1>
                  </div>
                  <div className="text-right font-mono tabular-nums rounded-xl bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 px-3.5 py-2">
                    <span className="text-[11px] font-sans font-semibold text-emerald-800 dark:text-emerald-300 block">
                      Sisa Menuju Target
                    </span>
                    <strong className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                      {goalProgress.remainingKg} kg lagi
                    </strong>
                  </div>
                </div>

                <WeightGoalChart
                  entries={weightLogs}
                  targetWeightKg={targetWeightKg}
                  startWeightKg={startWeightKg}
                />

                {/* Goal Progress Bar */}
                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                    <span className="text-indigo-700 dark:text-indigo-300">
                      Progres Total: -{goalProgress.achievedDeltaKg} kg
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {goalProgress.progressPercent}% dari target ({targetWeightKg} kg)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-indigo-100/70 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-600 via-teal-500 to-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${goalProgress.progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Right 4 Columns: Log New Weight Form */}
              <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-teal-50 via-white to-emerald-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-teal-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
                <div className="space-y-4">
                  <div>
                    <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                      Jurnal Harian Firebase
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      Catat Berat Badan Baru
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Setiap pencatatan langsung otomatis tersimpan ke Database Firebase Firestore.
                    </p>
                  </div>

                  <form onSubmit={handleAddWeightLog} className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="weight-kg-input"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Berat Badan (kg)
                      </label>
                      <input
                        id="weight-kg-input"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={newWeightInput}
                        onChange={(e) => setNewWeightInput(e.target.value)}
                        placeholder="Contoh: 70.8"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-teal-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="weight-date-input"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Tanggal Pencatatan
                      </label>
                      <input
                        id="weight-date-input"
                        type="date"
                        value={newDateInput}
                        onChange={(e) => {
                          setNewDateInput(e.target.value);
                          if (e.target.value) {
                            setSelectedDietDateStr(e.target.value);
                          }
                        }}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-teal-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="weight-note-input"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Catatan Kondisi / Puasa (Opsional)
                      </label>
                      <input
                        id="weight-note-input"
                        type="text"
                        maxLength={160}
                        value={newNoteInput}
                        onChange={(e) => setNewNoteInput(e.target.value)}
                        placeholder="Contoh: Selesai puasa 16 jam & latihan core"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-teal-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    {weightFormError && (
                      <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {weightFormError}
                      </p>
                    )}

                    <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Auto-Save Firebase Aktif (Tanpa Konfirmasi)</span>
                      </span>
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Catat Baru</span>
                      </button>
                    </div>
                  </form>
                </div>

                <div className="mt-5 pt-4 border-t border-teal-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">Target Berat Ideal:</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                  >
                    Atur Target & Database ({targetWeightKg} kg) →
                  </button>
                </div>
              </div>
            </div>

            {/* Daily Calendar Diet Recommendation Spotlight Card on Main Dashboard */}
            <div className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-emerald-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    <CalendarDays className="w-4 h-4 shrink-0" />
                    <span>Rekomendasi Makanan Diet Harian Sesuai Kalender</span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono">
                      Jendela Makan {fastingStatus.eatingWindow.eatingWindowStartHm} – {fastingStatus.eatingWindow.eatingWindowEndHm}
                    </span>
                  </div>
                  <h2
                    data-testid="dashboard-diet-calendar-heading"
                    className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1"
                  >
                    Menu Diet Hari {activeCalendarDiet.formattedFullDateId}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {activeCalendarDiet.dailyTheme} — Total {activeCalendarDiet.totalCalories} kkal ({activeCalendarDiet.totalProteinG}g Protein)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDietDateStr(shiftIsoDateByDays(selectedDietDateStr, -1))}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Kemarin</span>
                  </button>
                  <input
                    aria-label="Pilih tanggal kalender menu diet"
                    type="date"
                    value={selectedDietDateStr}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDietDateStr(e.target.value);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-emerald-950 dark:text-white cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedDietDateStr(shiftIsoDateByDays(selectedDietDateStr, 1))}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Besok</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ai-coach')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Utensils className="w-3.5 h-3.5" />
                    <span>Kalender Diet 7 Hari & AI</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeCalendarDiet.meals.map((meal, idx) => (
                  <div
                    key={`${activeCalendarDiet.isoDateStr}-dash-${idx}`}
                    className="rounded-xl bg-white dark:bg-slate-800/90 border border-emerald-200/80 dark:border-slate-700 p-4 flex flex-col justify-between gap-2.5 shadow-2xs"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-md border border-teal-200/60 dark:border-teal-800/60">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{meal.mealTiming}</span>
                        </span>
                        <span className="text-xs font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                          {meal.calories} kkal
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {meal.menuName}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {meal.portionGuide}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      <span>Protein: <strong className="text-emerald-700 dark:text-emerald-400">{meal.proteinG}g</strong></span>
                      <span>Karbo: <strong>{meal.carbsG}g</strong></span>
                      <span>Lemak: <strong>{meal.fatG}g</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Weight History Log Table */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/70 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Riwayat Pencatatan Berat Badan ({sortedLogs.length} Catatan Tersimpan)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Seluruh riwayat pengukuran berat badan otomatis tersimpan di Firebase tanpa konfirmasi manual ({targetWeightKg} kg)
                  </p>
                </div>

                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{isSyncingCloud ? 'Menyimpan otomatis ke Firebase...' : `Tersinkronisasi Otomatis (${lastAutoSavedAt})`}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-indigo-100 dark:border-slate-800 bg-indigo-50/50 dark:bg-slate-800/50 text-xs font-bold text-indigo-900 dark:text-slate-300">
                      <th className="py-3 px-3 rounded-tl-xl">Tanggal</th>
                      <th className="py-3 px-3 text-right">Berat (kg)</th>
                      <th className="py-3 px-3 text-right">Selisih ke Ideal</th>
                      <th className="py-3 px-3">Catatan Harian</th>
                      <th className="py-3 px-3 text-right rounded-tr-xl">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                    {[...sortedLogs].reverse().map((item) => {
                      const diffIdeal =
                        Math.round((item.weightKg - targetWeightKg) * 10) / 10;
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                            {item.dateStr}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-extrabold text-indigo-900 dark:text-indigo-300">
                            {item.weightKg} kg
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                            {diffIdeal > 0 ? `+${diffIdeal} kg` : `${diffIdeal} kg`}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                            {item.note || '—'}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteWeightLog(item.id)}
                              aria-label={`Hapus catatan berat tanggal ${item.dateStr}`}
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: INTERMITTENT FASTING COUNTDOWN & MOBILE ALARM */}
        {activeTab === 'fasting' && (
          <section>
            <FastingCountdownPanel
              protocol={fastingProtocol}
              fastingStatus={fastingStatus}
              notificationPermission={notificationPermission}
              isAlarmRinging={isAlarmRinging}
              onSelectProtocol={handleSelectFastingProtocol}
              onUpdateCustomStartTime={handleUpdateCustomFastingStartTime}
              onStartFasting={handleStartFasting}
              onStopFasting={handleStopFasting}
              onSimulateLastFiveSeconds={handleSimulateLastFiveSeconds}
              onRequestNotificationPermission={handleRequestNotifications}
              onTestAlarmSound={handleTestAlarmSound}
              onDismissAlarm={handleDismissAlarm}
            />
          </section>
        )}

        {/* TAB 3: REKOMENDASI OLAHRAGA (CONTOH GERAKAN) & MAKANAN DIET AI */}
        {activeTab === 'ai-coach' && (
          <section>
            <AiCoachSection
              currentWeightKg={currentWeightKg}
              targetWeightKg={targetWeightKg}
              heightCm={heightCm}
              activityLevel={activityLevel}
              fastingProtocol={fastingProtocol}
              eatingWindow={fastingStatus.eatingWindow}
              liveClockInfo={liveClockInfo}
              selectedDietDateStr={selectedDietDateStr}
              onSelectDietDateStr={setSelectedDietDateStr}
              dietaryPreference={dietaryPreference}
              plan={aiPlan}
              isGenerating={isGeneratingAi}
              aiError={aiError}
              onUpdateDietaryPreference={setDietaryPreference}
              onGenerateAiPlan={handleGenerateAiPlan}
            />
          </section>
        )}

        {/* TAB 4: TARGET IDEAL & SINKRONISASI CLOUD DATABASE FIREBASE */}
        {activeTab === 'profile' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
              <div>
                <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  Parameter Fisik & Kalkulator BMI (Auto-Save Firebase)
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  Atur Target Berat Badan Ideal Anda
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Berdasarkan tinggi badan {heightCm} cm, berat badan ideal WHO Anda berada pada rentang{' '}
                  <strong className="font-mono text-indigo-800 dark:text-indigo-300">{idealRange.minKg} kg – {idealRange.maxKg} kg</strong> (rekomendasi tengah: <strong className="font-mono text-emerald-700 dark:text-emerald-400">{idealRange.recommendedKg} kg</strong>). Setiap perubahan nilai langsung tersimpan otomatis ke Firebase.
                </p>
              </div>

              <form onSubmit={handleSaveProfileGoals} className="space-y-4">
                <div>
                  <label
                    htmlFor="profile-display-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Nama Akun Personal (Dapat Diganti Sendiri)
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    maxLength={80}
                    autoComplete="off"
                    placeholder="Contoh: Aniq / Pasangan"
                    value={displayName}
                    onChange={(e) => handleRenameActiveProfile(e.target.value)}
                    onBlur={() => syncProfileToFirestore()}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="profile-height"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Tinggi Badan (cm)
                    </label>
                    <input
                      id="profile-height"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="Contoh: 168"
                      value={heightInputStr}
                      onChange={(e) => handleHeightDraftChange(e.target.value)}
                      onBlur={() => syncProfileToFirestore()}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-start-weight"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Berat Awal (kg)
                    </label>
                    <input
                      id="profile-start-weight"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Contoh: 74.8"
                      value={startWeightInputStr}
                      onChange={(e) => handleStartWeightDraftChange(e.target.value)}
                      onBlur={() => syncProfileToFirestore()}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-target-weight"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Target Berat Ideal (kg)
                    </label>
                    <input
                      id="profile-target-weight"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Contoh: 64.0"
                      value={targetWeightInputStr}
                      onChange={(e) => handleTargetWeightDraftChange(e.target.value)}
                      onBlur={() => syncProfileToFirestore()}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-activity"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Tingkat Aktivitas Fisik Harian
                  </label>
                  <select
                    id="profile-activity"
                    value={activityLevel}
                    onChange={(e) => {
                      const nextLevel = e.target.value as ActivityLevel;
                      setActivityLevel(nextLevel);
                      syncProfileToFirestore({ activityLevel: nextLevel });
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="sedentary">Sedentari (Pekerja kantor / jarang olahraga)</option>
                    <option value="light">Aktivitas Ringan (Olahraga 1–2 kali/minggu)</option>
                    <option value="moderate">Aktivitas Sedang (Olahraga 3–4 kali/minggu)</option>
                    <option value="active">Sangat Aktif (Olahraga intens 5+ kali/minggu)</option>
                  </select>
                </div>

                {profileFormError && (
                  <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {profileFormError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {isSyncingCloud
                        ? 'Menyimpan perubahan ke Firebase...'
                        : 'Semua perubahan otomatis tersimpan ke Firebase tanpa konfirmasi'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetWeightKg(idealRange.recommendedKg);
                      setTargetWeightInputStr(String(idealRange.recommendedKg));
                      setProfileFormError(null);
                      syncProfileToFirestore({ targetWeightKg: idealRange.recommendedKg });
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-indigo-800 dark:text-slate-200 hover:bg-indigo-50 cursor-pointer"
                  >
                    Gunakan Rekomendasi Ideal ({idealRange.recommendedKg} kg)
                  </button>
                </div>
              </form>
            </div>

            {/* Cloud Sync Account Card */}
            <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-cyan-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-cyan-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <span className="text-xs font-semibold text-cyan-800 dark:text-cyan-300">
                Penyimpanan Otomatis Real-Time (Zero-Confirmation)
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Database Cloud Firebase Firestore
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Setiap perubahan dan inputan—baik berat badan harian, tinggi badan, berat awal, target ideal, maupun jam mulai puasa dan jendela makan—langsung tersimpan otomatis ke Firebase Firestore saat Anda mengetik tanpa perlu menekan tombol konfirmasi lagi.
              </p>

              <div className="rounded-xl bg-white/90 dark:bg-slate-800/60 border border-cyan-200/80 dark:border-slate-700 p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Status Auto-Save:</span>
                  <span className="font-bold text-teal-700 dark:text-teal-400">
                    {dbSyncStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Waktu Sinkronisasi Terakhir:</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    {lastAutoSavedAt}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Jumlah Catatan Berat:</span>
                  <span className="font-mono font-bold text-indigo-900 dark:text-white">
                    {sortedLogs.length} Catatan
                  </span>
                </div>
              </div>

              {authError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{authError}</p>
              )}

              <div className="space-y-3 pt-1">

                {user ? (
                  <>
                    <div className="p-4 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {user.displayName || user.email}
                        </p>
                        <p className="text-[11px] text-slate-500">{user.email}</p>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Akun Google Aktif
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-50 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Keluar dari Akun Google</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="w-full min-h-[44px] px-5 py-2.5 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-indigo-800 dark:text-slate-200 hover:bg-indigo-50 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Tautkan Akun Google Pribadi (Opsional)</span>
                  </button>
                )}
              </div>

              {/* Delete Current Personal Account Section */}
              <div className="pt-4 mt-2 border-t border-cyan-200/70 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-rose-700 dark:text-rose-400">
                      Hapus Akun Personal Ini
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Menghapus akun <strong>{displayName}</strong> beserta seluruh riwayat berat & data puasanya dari Firebase.
                    </p>
                  </div>
                </div>

                {!canDeletePersonalAccount(activeSlotIds, selectedPersonalId) ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    Minimal harus tersisa 1 akun personal aktif. Tambahkan akun lain terlebih dahulu jika ingin menghapus akun ini.
                  </p>
                ) : confirmDeleteInProfileTab ? (
                  <div
                    data-testid="profile-tab-delete-confirm"
                    className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span>
                        Yakin ingin menghapus permanen akun <strong>{displayName}</strong>? Data yang dihapus tidak dapat dikembalikan.
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        data-testid="profile-tab-cancel-delete-btn"
                        onClick={() => setConfirmDeleteInProfileTab(false)}
                        disabled={deletingOwnerId === selectedPersonalId}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        data-testid="profile-tab-confirm-delete-btn"
                        onClick={() => handleDeletePersonalProfile(selectedPersonalId)}
                        disabled={deletingOwnerId === selectedPersonalId}
                        className="min-h-[38px] px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {deletingOwnerId === selectedPersonalId
                            ? 'Menghapus...'
                            : 'Ya, Hapus Permanen'}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="profile-tab-delete-account-btn"
                    onClick={() => setConfirmDeleteInProfileTab(true)}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Hapus Akun {displayName}</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
          </>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Shown ONLY inside an opened personal account) */}
      {selectedPersonalId !== null && (
        <nav
          aria-label="Navigasi Bawah Mobile"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-indigo-100 dark:border-slate-800 grid grid-cols-4 items-center h-16 px-2"
        >
          <button
            type="button"
            onClick={() => setActiveTab('tracker')}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
              activeTab === 'tracker'
                ? 'text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50/70 dark:bg-indigo-950/40'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LineChart className="w-5 h-5" />
            <span className="text-[10px] mt-1 tracking-tight whitespace-nowrap">Grafik Berat</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fasting')}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
              activeTab === 'fasting'
                ? 'text-teal-600 dark:text-teal-400 font-bold bg-teal-50/70 dark:bg-teal-950/40'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Timer className="w-5 h-5" />
            <span className="text-[10px] mt-1 tracking-tight whitespace-nowrap">Puasa IF</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ai-coach')}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
              activeTab === 'ai-coach'
                ? 'text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50/70 dark:bg-indigo-950/40'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Sparkles className="w-5 h-5" />
            <span className="text-[10px] mt-1 tracking-tight whitespace-nowrap">Pelatih AI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50/70 dark:bg-emerald-950/40'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <UserCheck className="w-5 h-5" />
            <span className="text-[10px] mt-1 tracking-tight whitespace-nowrap">Database</span>
          </button>
        </nav>
      )}
    </div>
  );
}
