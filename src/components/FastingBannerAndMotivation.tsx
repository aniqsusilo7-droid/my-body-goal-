import React, { useState } from 'react';
import {
  FastingStatus,
  LiveCalendarClockInfo,
  MOTIVATION_LIBRARY,
  getPersonalizedMotivation,
} from '../utils/fitnessMath';
import {
  Flame,
  Clock,
  Calendar,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

interface ActiveFastingBannerProps {
  fastingStatus: FastingStatus;
  liveClockInfo: LiveCalendarClockInfo;
  onOpenFastingTab: () => void;
  onOpenDietCalendarTab: () => void;
}

export const ActiveFastingBanner: React.FC<ActiveFastingBannerProps> = ({
  fastingStatus,
  liveClockInfo,
  onOpenFastingTab,
  onOpenDietCalendarTab,
}) => {
  if (!fastingStatus.isActive) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-slate-800 px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-300">
              <span data-testid="live-calendar-day-date">
                {liveClockInfo.formattedFullDateId}
              </span>
              <span>·</span>
              <span
                data-testid="live-digital-clock"
                className="font-mono tabular-nums text-teal-700 dark:text-teal-300"
              >
                Pukul {liveClockInfo.formattedTimeHms}
              </span>
            </div>
            <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
              Status Intermittent Fasting: Jendela Makan ({fastingStatus.eatingWindow.eatingWindowStartHm} – {fastingStatus.eatingWindow.eatingWindowEndHm}) · Siap Mulai Puasa ({fastingStatus.protocol})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenDietCalendarTab}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-indigo-800 dark:text-slate-200 text-xs font-semibold hover:bg-indigo-50 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Menu Diet Hari {liveClockInfo.dayNameId}
          </button>
          <button
            type="button"
            onClick={onOpenFastingTab}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-500 hover:to-teal-500 text-white text-xs font-semibold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mulai Puasa IF Sekarang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="active-fasting-notification-banner"
      className="rounded-2xl bg-gradient-to-r from-indigo-950 via-teal-900 to-emerald-900 text-white border border-teal-700/60 p-4 sm:px-6 sm:py-4 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4"
    >
      <div className="flex items-start sm:items-center gap-3.5">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
          <Flame className="w-5 h-5 fill-current" />
        </div>
        <div className="space-y-1">
          {/* Live Hari, Tanggal & Jam Strip */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-cyan-200">
              <Calendar className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span data-testid="live-calendar-day-date">
                {liveClockInfo.formattedFullDateId}
              </span>
            </span>
            <span className="text-teal-300">·</span>
            <span
              data-testid="live-digital-clock"
              className="font-mono tabular-nums font-extrabold text-amber-300"
            >
              Jam {liveClockInfo.formattedTimeHms}
            </span>
            <span className="text-teal-300">·</span>
            <span className="font-bold text-white tracking-wide">
              PUASA IF ({fastingStatus.protocol}) AKTIF
            </span>
          </div>
          <p className="text-xs text-teal-50/90 leading-relaxed">
            {fastingStatus.metabolicStage} · Mulai Puasa{' '}
            <strong className="font-mono text-white">
              {fastingStatus.eatingWindow.fastStartTimeHm}
            </strong>{' '}
            · Jendela Makan Otomatis:{' '}
            <strong
              data-testid="banner-eating-window"
              className="font-mono text-amber-300"
            >
              {fastingStatus.eatingWindow.eatingWindowStartHm} –{' '}
              {fastingStatus.eatingWindow.eatingWindowEndHm}
            </strong>{' '}
            ({fastingStatus.eatingWindow.eatingHours} jam)
          </p>
          <div className="w-full max-w-md h-1.5 bg-white/15 rounded-full overflow-hidden pt-0">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-teal-300 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${fastingStatus.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/15">
        <div className="text-left lg:text-right font-mono tabular-nums mr-1">
          <span className="text-[11px] text-teal-200 block">
            Sisa Puasa ({fastingStatus.progressPercent}% Selesai)
          </span>
          <strong className="text-base sm:text-lg font-extrabold text-white">
            {fastingStatus.formattedRemaining}
          </strong>
        </div>

        <button
          type="button"
          onClick={onOpenDietCalendarTab}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          Menu Diet Hari {liveClockInfo.dayNameId}
        </button>

        <button
          type="button"
          onClick={onOpenFastingTab}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Lihat Timer & Alarm</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

interface MotivationSpotlightCardProps {
  progressPercent: number;
  fastingStatus: FastingStatus;
  remainingKg: number;
}

export const MotivationSpotlightCard: React.FC<MotivationSpotlightCardProps> = ({
  progressPercent,
  fastingStatus,
  remainingKg,
}) => {
  const [quoteIdx, setQuoteIdx] = useState(0);

  const { activeCard, dynamicMilestoneMessage } = getPersonalizedMotivation(
    progressPercent,
    fastingStatus,
    quoteIdx
  );

  const handlePrev = () => {
    setQuoteIdx(
      (prev) => (prev - 1 + MOTIVATION_LIBRARY.length) % MOTIVATION_LIBRARY.length
    );
  };

  const handleNext = () => {
    setQuoteIdx((prev) => (prev + 1) % MOTIVATION_LIBRARY.length);
  };

  return (
    <section
      aria-label="Motivasi Harian & Mindset Transformasi"
      className="rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-slate-800 p-6 shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              Motivasi & Psikologi Kebugaran · Tema: {activeCard.phaseTag}
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {dynamicMilestoneMessage}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono tabular-nums font-semibold text-indigo-700 dark:text-indigo-300">
            0{quoteIdx + 1} / 0{MOTIVATION_LIBRARY.length}
          </span>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Kutipan motivasi sebelumnya"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 flex items-center justify-center text-indigo-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Inspirasi motivasi berikutnya"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 text-xs font-semibold text-indigo-800 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Inspirasi Berikutnya</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-2.5">
          <blockquote className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
            &ldquo;{activeCard.quote}&rdquo;
          </blockquote>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong className="text-indigo-800 dark:text-indigo-300">Fakta Sains Metabolisme:</strong>{' '}
            {activeCard.scientificInsight}
          </p>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-gradient-to-br from-emerald-50 via-teal-50 to-white dark:from-slate-800 dark:via-slate-800 dark:to-slate-900 border border-emerald-200 dark:border-emerald-800/60 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Langkah Aksi Hari Ini</span>
            </span>
            <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
              Sisa Target: {remainingKg} kg
            </span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            {activeCard.actionTip}
          </p>
        </div>
      </div>
    </section>
  );
};
