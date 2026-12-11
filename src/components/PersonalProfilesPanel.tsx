import React, { useState } from 'react';
import {
  ActivityLevel,
  FastingProtocol,
  LiveCalendarClockInfo,
  calculateBmi,
  classifyBmi,
  calculateGoalProgress,
  evaluateFastingStatus,
} from '../utils/fitnessMath';
import {
  Users,
  UserPlus,
  Edit3,
  Check,
  X,
  Flame,
  TrendingDown,
  Target,
  ArrowRight,
  CalendarDays,
  Clock,
  CheckCircle2,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

export interface PersonalProfileRecord {
  ownerId: string;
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
}

export const WORKSPACE_PERSONAL_SLOT_IDS = [
  'idealfit_cloud_main',
  'idealfit_personal_2',
  'idealfit_personal_3',
  'idealfit_personal_4',
  'idealfit_personal_5',
  'idealfit_personal_6',
] as const;

export const DEFAULT_PERSONAL_PROFILES: Record<string, PersonalProfileRecord> = {
  idealfit_cloud_main: {
    ownerId: 'idealfit_cloud_main',
    displayName: 'Personal 1 (Utama)',
    heightCm: 168,
    startWeightKg: 74.8,
    currentWeightKg: 71.5,
    targetWeightKg: 64.0,
    activityLevel: 'moderate',
    dietaryPreference: 'Tinggi protein lokal Indonesia, rendah minyak & gula',
    fastingProtocol: '16:8',
    fastingActive: true,
    fastingStartEpochMs: Date.now() - 11.5 * 3600 * 1000,
    fastingTargetEpochMs: Date.now() + 4.5 * 3600 * 1000,
  },
  idealfit_personal_2: {
    ownerId: 'idealfit_personal_2',
    displayName: 'Personal 2 (Partner)',
    heightCm: 162,
    startWeightKg: 68.0,
    currentWeightKg: 65.4,
    targetWeightKg: 56.0,
    activityLevel: 'moderate',
    dietaryPreference: 'Sayuran segar, ikan kukus & dada ayam rendah lemak',
    fastingProtocol: '16:8',
    fastingActive: true,
    fastingStartEpochMs: Date.now() - 9.0 * 3600 * 1000,
    fastingTargetEpochMs: Date.now() + 7.0 * 3600 * 1000,
  },
  idealfit_personal_3: {
    ownerId: 'idealfit_personal_3',
    displayName: 'Personal 3',
    heightCm: 170,
    startWeightKg: 78.0,
    currentWeightKg: 76.5,
    targetWeightKg: 67.0,
    activityLevel: 'light',
    dietaryPreference: 'Rendah karbohidrat olahan & tinggi serat',
    fastingProtocol: '14:10',
    fastingActive: true,
    fastingStartEpochMs: Date.now() - 6.0 * 3600 * 1000,
    fastingTargetEpochMs: Date.now() + 8.0 * 3600 * 1000,
  },
  idealfit_personal_4: {
    ownerId: 'idealfit_personal_4',
    displayName: 'Personal 4',
    heightCm: 165,
    startWeightKg: 72.0,
    currentWeightKg: 70.8,
    targetWeightKg: 60.0,
    activityLevel: 'moderate',
    dietaryPreference: 'Protein seimbang & bebas minuman manis',
    fastingProtocol: '16:8',
    fastingActive: true,
    fastingStartEpochMs: Date.now() - 8.0 * 3600 * 1000,
    fastingTargetEpochMs: Date.now() + 8.0 * 3600 * 1000,
  },
  idealfit_personal_5: {
    ownerId: 'idealfit_personal_5',
    displayName: 'Personal 5',
    heightCm: 172,
    startWeightKg: 82.0,
    currentWeightKg: 80.5,
    targetWeightKg: 70.0,
    activityLevel: 'active',
    dietaryPreference: 'Tinggi protein untuk jaga massa otot',
    fastingProtocol: '18:6',
    fastingActive: true,
    fastingStartEpochMs: Date.now() - 10.0 * 3600 * 1000,
    fastingTargetEpochMs: Date.now() + 8.0 * 3600 * 1000,
  },
  idealfit_personal_6: {
    ownerId: 'idealfit_personal_6',
    displayName: 'Personal 6',
    heightCm: 160,
    startWeightKg: 64.0,
    currentWeightKg: 62.8,
    targetWeightKg: 54.0,
    activityLevel: 'light',
    dietaryPreference: 'Menu rumahan sehat rendah minyak',
    fastingProtocol: '14:10',
    fastingActive: true,
    fastingStartEpochMs: Date.now() - 5.0 * 3600 * 1000,
    fastingTargetEpochMs: Date.now() + 9.0 * 3600 * 1000,
  },
};

const PROFILE_CARD_THEMES = [
  {
    avatarBg: 'from-indigo-600 to-violet-600',
    cardHover: 'hover:border-indigo-400 dark:hover:border-indigo-500',
    ctaBg: 'bg-indigo-600 hover:bg-indigo-500 text-white',
    barGradient: 'from-indigo-600 via-teal-500 to-emerald-500',
  },
  {
    avatarBg: 'from-teal-600 to-emerald-600',
    cardHover: 'hover:border-teal-400 dark:hover:border-teal-500',
    ctaBg: 'bg-teal-600 hover:bg-teal-500 text-white',
    barGradient: 'from-teal-600 via-emerald-500 to-cyan-500',
  },
  {
    avatarBg: 'from-amber-500 to-orange-600',
    cardHover: 'hover:border-amber-400 dark:hover:border-amber-500',
    ctaBg: 'bg-amber-600 hover:bg-amber-500 text-white',
    barGradient: 'from-amber-500 via-orange-500 to-emerald-500',
  },
  {
    avatarBg: 'from-cyan-600 to-blue-600',
    cardHover: 'hover:border-cyan-400 dark:hover:border-cyan-500',
    ctaBg: 'bg-cyan-600 hover:bg-cyan-500 text-white',
    barGradient: 'from-cyan-600 via-blue-500 to-indigo-500',
  },
  {
    avatarBg: 'from-rose-500 to-pink-600',
    cardHover: 'hover:border-rose-400 dark:hover:border-rose-500',
    ctaBg: 'bg-rose-600 hover:bg-rose-500 text-white',
    barGradient: 'from-rose-500 via-pink-500 to-amber-500',
  },
  {
    avatarBg: 'from-emerald-600 to-lime-600',
    cardHover: 'hover:border-emerald-400 dark:hover:border-emerald-500',
    ctaBg: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    barGradient: 'from-emerald-600 via-teal-500 to-indigo-500',
  },
];

export function getProfileInitials(name: string, index = 0): string {
  const clean = (name || '').trim();
  if (!clean) return `P${index + 1}`;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

interface PersonalAccountsHubProps {
  profiles: PersonalProfileRecord[];
  liveClockInfo: LiveCalendarClockInfo;
  nowEpochMs: number;
  isLoadingProfiles: boolean;
  canAddMoreProfiles: boolean;
  deletingOwnerId: string | null;
  onEnterProfile: (ownerId: string) => void;
  onRenameProfile: (ownerId: string, newName: string) => void;
  onDeleteProfile: (ownerId: string) => Promise<void> | void;
  onAddPersonalProfile: () => void;
}

export const PersonalAccountsHub: React.FC<PersonalAccountsHubProps> = ({
  profiles,
  liveClockInfo,
  nowEpochMs,
  isLoadingProfiles,
  canAddMoreProfiles,
  deletingOwnerId,
  onEnterProfile,
  onRenameProfile,
  onDeleteProfile,
  onAddPersonalProfile,
}) => {
  const [editingOwnerId, setEditingOwnerId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState<string>('');
  const [confirmDeleteOwnerId, setConfirmDeleteOwnerId] = useState<string | null>(null);

  const startEditingName = (
    e: React.MouseEvent,
    ownerId: string,
    currentName: string
  ) => {
    e.stopPropagation();
    setConfirmDeleteOwnerId(null);
    setEditingOwnerId(ownerId);
    setDraftName(currentName);
  };

  const commitEditingName = (e?: React.MouseEvent | React.FormEvent) => {
    if (e) e.stopPropagation();
    if (editingOwnerId && draftName.trim()) {
      onRenameProfile(editingOwnerId, draftName.trim().slice(0, 80));
    }
    setEditingOwnerId(null);
  };

  const cancelEditingName = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingOwnerId(null);
  };

  const requestDeleteConfirm = (e: React.MouseEvent, ownerId: string) => {
    e.stopPropagation();
    setEditingOwnerId(null);
    setConfirmDeleteOwnerId((prev) => (prev === ownerId ? null : ownerId));
  };

  const cancelDeleteConfirm = (e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteOwnerId(null);
  };

  const executeDeleteAccount = async (e: React.MouseEvent, ownerId: string) => {
    e.stopPropagation();
    await onDeleteProfile(ownerId);
    setConfirmDeleteOwnerId(null);
  };

  const canDeleteAny = profiles.length > 1;

  return (
    <section
      data-testid="accounts-hub-screen"
      aria-label="Beranda Pilih Akun Personal AILO GOALS"
      className="space-y-8 py-4 sm:py-8"
    >
      {/* Top Hero Header with Live Clock, Calendar Date & Clear Selection Prompt */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-teal-950 text-white p-6 sm:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-300">
              <CalendarDays className="w-4 h-4 shrink-0" />
              <span data-testid="live-calendar-day-date">
                {liveClockInfo.formattedFullDateId}
              </span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <Clock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span
                data-testid="live-digital-clock"
                className="font-mono tabular-nums font-bold text-amber-300"
              >
                Jam {liveClockInfo.formattedTimeHms}
              </span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="text-emerald-300 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Database Firebase Aktif</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
              Pilih Akun Personal AILO GOALS
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Setiap orang memiliki akun, grafik berat badan, timer puasa IF, rekomendasi olahraga & diet AI, serta database target masing-masing. Klik kartu akun di bawah untuk masuk ke dashboard lengkapnya.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="text-left sm:text-right text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <Users className="w-4 h-4 text-teal-300 shrink-0" />
                <span>{profiles.length} Akun Personal Tersedia</span>
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isLoadingProfiles
                  ? 'Memuat data terakhir dari Firebase...'
                  : 'Progres setiap akun dapat saling dilihat di sini'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Personal Account Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoadingProfiles && profiles.length === 0 && (
          <>
            {[0, 1].map((skeletonIdx) => (
              <div
                key={`skeleton-${skeletonIdx}`}
                className="min-h-[260px] rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-6 animate-pulse flex flex-col justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-800" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-44 rounded bg-slate-100 dark:bg-slate-800/80" />
                  </div>
                </div>
                <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-11 rounded-xl bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </>
        )}

        {profiles.map((prof, idx) => {
          const theme = PROFILE_CARD_THEMES[idx % PROFILE_CARD_THEMES.length];
          const bmiVal = calculateBmi(prof.currentWeightKg, prof.heightCm);
          const bmiInfo = classifyBmi(bmiVal);
          const progress = calculateGoalProgress(
            prof.startWeightKg,
            prof.currentWeightKg,
            prof.targetWeightKg
          );
          const fastingInfo = evaluateFastingStatus(
            prof.fastingProtocol,
            prof.fastingActive,
            prof.fastingStartEpochMs,
            prof.fastingTargetEpochMs,
            nowEpochMs
          );
          const isEditingThis = editingOwnerId === prof.ownerId;
          const isConfirmingDelete = confirmDeleteOwnerId === prof.ownerId;
          const isDeletingThis = deletingOwnerId === prof.ownerId;

          return (
            <div
              key={prof.ownerId}
              data-testid={`account-card-${prof.ownerId}`}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!isEditingThis && !isConfirmingDelete && !isDeletingThis) {
                  onEnterProfile(prof.ownerId);
                }
              }}
              onKeyDown={(e) => {
                if (
                  !isEditingThis &&
                  !isConfirmingDelete &&
                  !isDeletingThis &&
                  (e.key === 'Enter' || e.key === ' ')
                ) {
                  e.preventDefault();
                  onEnterProfile(prof.ownerId);
                }
              }}
              className={`group rounded-2xl bg-white dark:bg-slate-900 border ${
                isConfirmingDelete
                  ? 'border-rose-400 dark:border-rose-600 ring-2 ring-rose-500/20'
                  : `border-slate-200 dark:border-slate-800 ${theme.cardHover}`
              } p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500`}
            >
              {/* Card Header: Avatar + Editable Personal Name + Edit/Delete Actions */}
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <span
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${theme.avatarBg} text-white text-base font-extrabold flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {getProfileInitials(prof.displayName, idx)}
                    </span>

                    <div className="min-w-0 flex-1">
                      {isEditingThis ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            commitEditingName(e);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            data-testid={`rename-input-${prof.ownerId}`}
                            type="text"
                            autoFocus
                            maxLength={80}
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.stopPropagation();
                                setEditingOwnerId(null);
                              }
                            }}
                            placeholder="Nama baru..."
                            className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-indigo-400 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button
                            type="submit"
                            data-testid={`save-rename-btn-${prof.ownerId}`}
                            aria-label="Simpan nama"
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditingName}
                            aria-label="Batal ganti nama"
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <h2
                            data-testid={`account-name-${prof.ownerId}`}
                            className="text-lg font-extrabold text-slate-900 dark:text-white truncate"
                          >
                            {prof.displayName || `Personal ${idx + 1}`}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                            Tinggi {prof.heightCm} cm · BMI {bmiVal} · {bmiInfo.label}
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {!isEditingThis && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`edit-name-btn-${prof.ownerId}`}
                        onClick={(e) =>
                          startEditingName(e, prof.ownerId, prof.displayName)
                        }
                        disabled={isDeletingThis}
                        title="Ganti nama akun ini"
                        aria-label={`Ganti nama ${prof.displayName}`}
                        className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-indigo-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        data-testid={`delete-account-btn-${prof.ownerId}`}
                        onClick={(e) => requestDeleteConfirm(e, prof.ownerId)}
                        disabled={!canDeleteAny || isDeletingThis}
                        title={
                          canDeleteAny
                            ? `Hapus akun ${prof.displayName}`
                            : 'Minimal harus ada 1 akun personal aktif'
                        }
                        aria-label={`Hapus akun ${prof.displayName}`}
                        className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                          !canDeleteAny
                            ? 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 text-slate-300 dark:text-slate-700 cursor-not-allowed'
                            : isConfirmingDelete
                            ? 'border-rose-500 bg-rose-600 text-white cursor-pointer'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:border-rose-300 text-slate-500 dark:text-slate-400 hover:text-rose-600 cursor-pointer'
                        }`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Inline Safe Delete Confirmation Strip */}
                {isConfirmingDelete && (
                  <div
                    data-testid={`delete-confirm-box-${prof.ownerId}`}
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <p className="leading-snug">
                        Hapus permanen akun <strong>{prof.displayName}</strong> beserta seluruh riwayat berat & data puasanya di Firebase?
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        data-testid={`cancel-delete-account-btn-${prof.ownerId}`}
                        onClick={cancelDeleteConfirm}
                        disabled={isDeletingThis}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        data-testid={`confirm-delete-account-btn-${prof.ownerId}`}
                        onClick={(e) => executeDeleteAccount(e, prof.ownerId)}
                        disabled={isDeletingThis}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{isDeletingThis ? 'Menghapus...' : 'Ya, Hapus'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Weight Summary Metrics (Awal -> Saat Ini -> Target Ideal) */}
                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-center font-mono tabular-nums">
                  <div>
                    <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                      Berat Awal
                    </span>
                    <strong className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      {prof.startWeightKg} kg
                    </strong>
                  </div>
                  <div className="border-x border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-sans font-semibold text-indigo-700 dark:text-indigo-300 block">
                      Saat Ini
                    </span>
                    <strong
                      data-testid={`account-weight-${prof.ownerId}`}
                      className="text-base font-extrabold text-indigo-950 dark:text-white"
                    >
                      {prof.currentWeightKg} kg
                    </strong>
                  </div>
                  <div>
                    <span className="text-[11px] font-sans font-semibold text-emerald-700 dark:text-emerald-400 block">
                      Target Ideal
                    </span>
                    <strong className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {prof.targetWeightKg} kg
                    </strong>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold font-mono tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                      <TrendingDown className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Progres: -{progress.achievedDeltaKg} kg</span>
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                      <Target className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {progress.progressPercent}% · Sisa {progress.remainingKg} kg
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${theme.barGradient} rounded-full transition-all duration-300`}
                      style={{ width: `${progress.progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Live Intermittent Fasting Summary Line */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-teal-800 dark:text-teal-300 truncate">
                    <Flame className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="truncate">
                      {fastingInfo.isActive && !fastingInfo.isCompleted
                        ? `Puasa IF ${prof.fastingProtocol} (${fastingInfo.formattedRemaining})`
                        : `IF ${prof.fastingProtocol} · Jendela Makan`}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {fastingInfo.eatingWindow.eatingWindowStartHm}–{fastingInfo.eatingWindow.eatingWindowEndHm}
                  </span>
                </div>
              </div>

              {/* Enter Personal Dashboard CTA */}
              <button
                type="button"
                data-testid={`open-account-btn-${prof.ownerId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onEnterProfile(prof.ownerId);
                }}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-2xs transition-transform active:scale-[0.99] cursor-pointer ${theme.ctaBg}`}
              >
                <span className="truncate">
                  Buka Dashboard {prof.displayName || `Personal ${idx + 1}`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          );
        })}

        {/* Add New Personal Account Card */}
        {canAddMoreProfiles && (
          <button
            type="button"
            data-testid="add-personal-profile-btn"
            onClick={onAddPersonalProfile}
            className="min-h-[260px] rounded-2xl border-2 border-dashed border-indigo-300 dark:border-slate-700 bg-indigo-50/40 dark:bg-slate-900/60 hover:bg-indigo-50 dark:hover:bg-slate-800/80 hover:border-indigo-500 p-6 flex flex-col items-center justify-center text-center gap-3 transition-all cursor-pointer group"
          >
            <span className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
              <UserPlus className="w-6 h-6" />
            </span>
            <div className="space-y-1 max-w-[220px]">
              <h2 className="text-base font-extrabold text-indigo-950 dark:text-white">
                Tambah Akun Personal
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Buat akun baru untuk pasangan, keluarga, atau teman agar dapat saling memantau progres.
              </p>
            </div>
          </button>
        )}
      </div>
    </section>
  );
};
