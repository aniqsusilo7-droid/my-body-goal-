import React, { useState, useEffect } from 'react';
import {
  FastingProtocol,
  FastingStatus,
  FASTING_PROTOCOL_HOURS,
} from '../utils/fitnessMath';
import {
  Bell,
  BellRing,
  Play,
  Square,
  Volume2,
  Clock,
  Flame,
  Utensils,
} from 'lucide-react';

interface FastingCountdownPanelProps {
  protocol: FastingProtocol;
  fastingStatus: FastingStatus;
  notificationPermission: NotificationPermission | 'unsupported';
  isAlarmRinging: boolean;
  onSelectProtocol: (proto: FastingProtocol) => void;
  onUpdateCustomStartTime: (startHm: string) => void;
  onStartFasting: () => void;
  onStopFasting: () => void;
  onSimulateLastFiveSeconds: () => void;
  onRequestNotificationPermission: () => void;
  onTestAlarmSound: () => void;
  onDismissAlarm: () => void;
}

export const FastingCountdownPanel: React.FC<FastingCountdownPanelProps> = ({
  protocol,
  fastingStatus,
  notificationPermission,
  isAlarmRinging,
  onSelectProtocol,
  onUpdateCustomStartTime,
  onStartFasting,
  onStopFasting,
  onSimulateLastFiveSeconds,
  onRequestNotificationPermission,
  onTestAlarmSound,
  onDismissAlarm,
}) => {
  const protocols: FastingProtocol[] = ['14:10', '16:8', '18:6', '20:4'];
  const presetStartTimes = ['18:00', '19:00', '20:00', '21:00', '22:00'];

  // Smooth draft string state for custom start time input
  const [startTimeDraft, setStartTimeDraft] = useState(
    fastingStatus.eatingWindow.fastStartTimeHm
  );

  useEffect(() => {
    setStartTimeDraft(fastingStatus.eatingWindow.fastStartTimeHm);
  }, [fastingStatus.eatingWindow.fastStartTimeHm]);

  const handleTimeInputChange = (val: string) => {
    setStartTimeDraft(val);
    if (/^([01]?[0-9]|2[0-3]):([0-5][0-9])$/.test(val.trim())) {
      onUpdateCustomStartTime(val.trim());
    }
  };

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (fastingStatus.progressPercent / 100) * circumference;

  const { eatingWindow } = fastingStatus;

  return (
    <div className="space-y-6">
      {/* Alarm Banner when Fasting Completes or Alarm is triggered */}
      {(isAlarmRinging || fastingStatus.isCompleted) && (
        <div
          role="alert"
          className="rounded-2xl bg-gradient-to-r from-emerald-900 via-teal-900 to-indigo-950 text-white p-5 shadow-lg border border-emerald-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <BellRing className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <h3 className="text-base font-bold text-amber-300">
                Alarm Intermittent Fasting: Waktu Puasa Selesai!
              </h3>
              <p className="text-xs text-emerald-50 mt-0.5 leading-relaxed">
                Selamat! Anda telah menyelesaikan puasa {fastingStatus.protocol} ({fastingStatus.fastingHours} jam). Jendela makan Anda ({eatingWindow.eatingWindowStartHm} – {eatingWindow.eatingWindowEndHm}) kini terbuka.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissAlarm}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors shrink-0 cursor-pointer"
          >
            Matikan Alarm & Selesai
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: Circular Countdown, Custom Start Time & Automatic Eating Window */}
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                Timer Mundur Intermittent Fasting · Protokol {protocol}
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                {fastingStatus.metabolicStage}
              </h2>
            </div>

            {/* Segmented Protocol Selector */}
            <div
              role="group"
              aria-label="Pilih protokol puasa Intermittent Fasting"
              className="flex items-center gap-1 p-1 bg-indigo-100/70 dark:bg-slate-800 rounded-xl"
            >
              {protocols.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSelectProtocol(p)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ${
                    protocol === p
                      ? 'bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-indigo-900'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Fasting Start Time & Automatic Eating Window Adjuster Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-800/80 border border-indigo-200/90 dark:border-slate-700 p-4 shadow-2xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Atur Jam Mulai Puasa & Jendela Makan Otomatis</span>
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  Pilih kapan Anda mulai puasa; jam buka puasa dan jendela makan ({eatingWindow.eatingHours} jam) langsung menyesuaikan otomatis.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="fasting-start-time-input"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Mulai Puasa:
                </label>
                <input
                  id="fasting-start-time-input"
                  data-testid="fasting-start-time-input"
                  type="time"
                  value={startTimeDraft}
                  onChange={(e) => handleTimeInputChange(e.target.value)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-indigo-300 dark:border-slate-600 bg-indigo-50/60 dark:bg-slate-900 text-sm font-mono font-bold text-indigo-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Quick Start Time Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                Pilihan Cepat Jam Mulai:
              </span>
              {presetStartTimes.map((presetHm) => (
                <button
                  key={presetHm}
                  type="button"
                  onClick={() => handleTimeInputChange(presetHm)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    eatingWindow.fastStartTimeHm === presetHm
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-indigo-100'
                  }`}
                >
                  {presetHm}
                </button>
              ))}
            </div>

            {/* Automatic Fasting Window vs Eating Window Summary Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/50 dark:to-slate-900 border border-indigo-200 dark:border-indigo-800/60 p-3 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 block">
                    Jadwal Jam Puasa ({eatingWindow.fastingHours} Jam)
                  </span>
                  <strong
                    data-testid="fasting-window-range"
                    className="text-base font-extrabold font-mono tabular-nums text-indigo-950 dark:text-white"
                  >
                    {eatingWindow.fastStartTimeHm} – {eatingWindow.fastEndTimeHm}
                  </strong>
                </div>
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4 fill-current" />
                </div>
              </div>

              <div className="rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-slate-900 border border-emerald-200 dark:border-emerald-800/60 p-3 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 block">
                    Jendela Makan Otomatis ({eatingWindow.eatingHours} Jam)
                  </span>
                  <strong
                    data-testid="eating-window-range"
                    className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300"
                  >
                    {eatingWindow.eatingWindowStartHm} – {eatingWindow.eatingWindowEndHm}
                  </strong>
                </div>
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Utensils className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>

          {/* Center SVG Countdown Ring with Multi-Color Aurora Gradient */}
          <div className="flex flex-col items-center justify-center py-1">
            <div className="relative w-64 h-64 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
                <defs>
                  <linearGradient id="fastingAuroraRing" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="50%" stopColor="#0d9488" />
                    <stop offset="100%" stopColor="#4f46e5" />
                  </linearGradient>
                </defs>
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  className="text-indigo-100/80 dark:text-slate-800"
                  strokeWidth="15"
                />
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="url(#fastingAuroraRing)"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  <span>Sisa Waktu Puasa</span>
                </span>
                <span
                  data-testid="fasting-countdown-display"
                  className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-1"
                >
                  {fastingStatus.formattedRemaining}
                </span>
                <span className="text-xs font-mono tabular-nums font-bold text-teal-700 dark:text-teal-300 mt-1.5">
                  Buka Puasa Pukul {eatingWindow.eatingWindowStartHm}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 text-center max-w-md mt-2">
              {fastingStatus.metabolicDescription}
            </p>
          </div>

          {/* 4-Stage Color-Coded Metabolic Zone Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-xl bg-sky-50/90 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/60 p-2.5">
              <span className="font-mono font-bold text-sky-700 dark:text-sky-300 block">0–4 Jam</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Fase Serap Nutrisi</span>
            </div>
            <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 p-2.5">
              <span className="font-mono font-bold text-amber-700 dark:text-amber-300 block">4–12 Jam</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Glikogen Turun</span>
            </div>
            <div className="rounded-xl bg-orange-50/90 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800/60 p-2.5">
              <span className="font-mono font-bold text-orange-700 dark:text-orange-300 block">12–16 Jam</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Bakar Lemak (Ketosis)</span>
            </div>
            <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 p-2.5">
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 block">16+ Jam</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Autophagy Seluler</span>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {!fastingStatus.isActive ? (
              <button
                type="button"
                onClick={onStartFasting}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 via-teal-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Mulai Hitung Mundur Puasa Sekarang ({protocol})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStopFasting}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-500 hover:to-orange-500 text-white text-sm font-semibold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Akhiri Puasa Sekarang</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSimulateLastFiveSeconds}
              className="min-h-[48px] px-4 py-3 rounded-xl border border-amber-300 dark:border-amber-700/80 bg-amber-50/90 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Simulasi 5 Detik Terakhir (Uji Alarm)</span>
            </button>
          </div>
        </div>

        {/* Right Column: Notification Alarm Configuration & Hydration Visual */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-white dark:bg-slate-900 border border-teal-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="relative h-48 w-full bg-slate-900 overflow-hidden">
            <img
              src="/src/assets/images/fasting_hydration_tea_1796861946981.jpg"
              alt="Hidrasi air lemon dan teh hijau tanpa gula selama Intermittent Fasting"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-indigo-950/90 via-slate-950/40 to-transparent flex flex-col justify-end p-5">
              <span className="text-xs font-semibold text-amber-300">
                Panduan Hidrasi Selama Jam Puasa
              </span>
              <p className="text-sm font-bold text-white mt-0.5">
                Air Putih, Infused Lemon & Teh Hijau Tanpa Gula (0 Kalori)
              </p>
            </div>
          </div>

          <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Ringkasan Jendela Makan & Alarm HP
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Saat waktu hitung mundur puasa mencapai 00:00:00 pada pukul{' '}
                <strong className="font-mono text-teal-700 dark:text-teal-300">
                  {eatingWindow.eatingWindowStartHm}
                </strong>
                , aplikasi membunyikan nada alarm sintetis, getaran perangkat Android, serta mengirim notifikasi bahwa jendela makan telah dimulai.
              </p>

              <div className="pt-2 space-y-2.5">
                <div className="flex items-center justify-between text-xs py-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Jam Mulai Puasa</span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    Pukul {eatingWindow.fastStartTimeHm} ({eatingWindow.fastingHours} Jam Puasa)
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Jendela Makan Otomatis</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {eatingWindow.eatingWindowStartHm} – {eatingWindow.eatingWindowEndHm} ({eatingWindow.eatingHours} Jam Makan)
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs py-2 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-400">Status Alarm & Notifikasi HP</span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400">
                    {notificationPermission === 'granted'
                      ? 'Notifikasi & Audio Siap'
                      : 'Audio & Getar Siap (Klik Aktifkan Notifikasi)'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span>Aktifkan Notifikasi HP</span>
              </button>

              <button
                type="button"
                onClick={onTestAlarmSound}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-indigo-200 dark:border-slate-700 bg-indigo-50/70 dark:bg-slate-800 hover:bg-indigo-100/80 text-indigo-900 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>Tes Bunyi Alarm & Getar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
