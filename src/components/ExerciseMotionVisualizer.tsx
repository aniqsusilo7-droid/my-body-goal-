import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';

interface ExerciseMotionVisualizerProps {
  postureType: string;
  exerciseName: string;
  steps: string[];
  targetMuscles: string;
  breathingTip: string;
}

export const ExerciseMotionVisualizer: React.FC<ExerciseMotionVisualizerProps> = ({
  postureType,
  exerciseName,
  steps,
  targetMuscles,
  breathingTip,
}) => {
  const [phase, setPhase] = useState<0 | 1>(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setPhase((prev) => (prev === 0 ? 1 : 0));
      setActiveStepIdx((prev) => (steps.length > 0 ? (prev + 1) % steps.length : 0));
    }, 1400);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  const normalizedType = postureType.toLowerCase().trim();

  const renderStickFigure = () => {
    // Phase 0 = Starting Position, Phase 1 = Peak Contraction Position
    if (normalizedType.includes('plank') || normalizedType.includes('pushup') || normalizedType.includes('climber')) {
      const hipY = phase === 0 ? 105 : normalizedType.includes('pushup') ? 126 : 102;
      const shoulderY = phase === 0 ? 92 : normalizedType.includes('pushup') ? 120 : 92;
      const kneeX = normalizedType.includes('climber') && phase === 1 ? 125 : 172;
      const kneeY = normalizedType.includes('climber') && phase === 1 ? 112 : 122;

      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Floor mat */}
          <line x1="35" y1="145" x2="225" y2="145" stroke="#0d9488" strokeWidth="4" />
          {/* Head */}
          <circle cx="68" cy={shoulderY - 12} r="11" fill="#4f46e5" />
          {/* Torso */}
          <line x1="78" y1={shoulderY} x2="140" y2={hipY} stroke="#4f46e5" strokeWidth="6" />
          {/* Arms supporting on floor */}
          <line x1="82" y1={shoulderY} x2="78" y2="142" stroke="#059669" strokeWidth="5" />
          {/* Back Leg */}
          <line x1="140" y1={hipY} x2="205" y2="140" stroke="#4f46e5" strokeWidth="5" />
          {/* Active Front Leg */}
          <line x1="140" y1={hipY} x2={kneeX} y2={kneeY} stroke="#059669" strokeWidth="5" />
          <line x1={kneeX} y1={kneeY} x2="200" y2="142" stroke="#059669" strokeWidth="5" />
          {/* Joint Accent */}
          <circle cx="140" cy={hipY} r="4.5" fill="#f59e0b" />
        </g>
      );
    }

    if (normalizedType.includes('bridge')) {
      const hipY = phase === 0 ? 136 : 102;
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1="35" y1="145" x2="225" y2="145" stroke="#0d9488" strokeWidth="4" />
          {/* Head on mat */}
          <circle cx="66" cy="134" r="10" fill="#4f46e5" />
          {/* Torso lifting up */}
          <line x1="78" y1="138" x2="136" y2={hipY} stroke="#4f46e5" strokeWidth="6" />
          {/* Bent knees to feet */}
          <line x1="136" y1={hipY} x2="168" y2="96" stroke="#059669" strokeWidth="6" />
          <line x1="168" y1="96" x2="188" y2="142" stroke="#4f46e5" strokeWidth="5" />
          <circle cx="136" cy={hipY} r="4.5" fill="#f59e0b" />
        </g>
      );
    }

    if (normalizedType.includes('jack') || normalizedType.includes('knee')) {
      const armY = phase === 0 ? 96 : 34;
      const footSpread = phase === 0 ? 12 : 34;
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <line x1="45" y1="150" x2="215" y2="150" stroke="#0d9488" strokeWidth="4" />
          <circle cx="130" cy="44" r="11" fill="#4f46e5" />
          {/* Torso */}
          <line x1="130" y1="56" x2="130" y2="104" stroke="#4f46e5" strokeWidth="6" />
          {/* Left & Right Arms */}
          <line x1="130" y1="66" x2={130 - 34} y2={armY} stroke="#059669" strokeWidth="5" />
          <line x1="130" y1="66" x2={130 + 34} y2={armY} stroke="#059669" strokeWidth="5" />
          {/* Left & Right Legs */}
          <line x1="130" y1="104" x2={130 - footSpread} y2="146" stroke="#4f46e5" strokeWidth="5" />
          <line x1="130" y1="104" x2={130 + footSpread} y2="146" stroke="#059669" strokeWidth="5" />
          <circle cx="130" cy="104" r="4.5" fill="#f59e0b" />
        </g>
      );
    }

    // Default: Squat / Lunge biomechanics
    const headY = phase === 0 ? 38 : 66;
    const shoulderY = phase === 0 ? 52 : 80;
    const hipX = phase === 0 ? 128 : 106;
    const hipY = phase === 0 ? 96 : 116;
    const kneeX = phase === 0 ? 132 : 144;
    const kneeY = phase === 0 ? 122 : 118;
    const armEndX = phase === 0 ? 142 : 168;
    const armEndY = phase === 0 ? 84 : 78;

    return (
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Floor */}
        <line x1="45" y1="150" x2="215" y2="150" stroke="#0d9488" strokeWidth="4" />
        {/* Head */}
        <circle cx="128" cy={headY} r="11" fill="#4f46e5" />
        {/* Torso */}
        <line x1="128" y1={shoulderY} x2={hipX} y2={hipY} stroke="#4f46e5" strokeWidth="6" />
        {/* Counterbalance arms */}
        <line x1="128" y1={shoulderY + 6} x2={armEndX} y2={armEndY} stroke="#059669" strokeWidth="5" />
        {/* Thigh (Femur) */}
        <line x1={hipX} y1={hipY} x2={kneeX} y2={kneeY} stroke="#059669" strokeWidth="6" />
        {/* Shin (Tibia) */}
        <line x1={kneeX} y1={kneeY} x2="132" y2="146" stroke="#4f46e5" strokeWidth="5" />
        {/* Hip & Knee Joint Accents */}
        <circle cx={hipX} cy={hipY} r="4.5" fill="#f59e0b" />
        <circle cx={kneeX} cy={kneeY} r="4" fill="#f59e0b" />
      </g>
    );
  };

  return (
    <div className="rounded-2xl border border-indigo-200 dark:border-slate-800 bg-gradient-to-br from-indigo-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            Simulasi Biomekanik Gerakan · Fase {phase === 0 ? '1 (Posisi Awal)' : '2 (Kontraksi Puncak)'}
          </span>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
            Contoh Gerakan: {exerciseName}
          </h4>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'Jeda animasi gerakan' : 'Putar animasi gerakan'}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 text-xs font-semibold text-indigo-800 dark:text-slate-200 flex items-center gap-1.5 hover:bg-indigo-50 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPhase((p) => (p === 0 ? 1 : 0));
              setActiveStepIdx((prev) => (steps.length > 0 ? (prev + 1) % steps.length : 0));
            }}
            aria-label="Langkah gerakan berikutnya"
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 text-xs font-semibold text-indigo-800 dark:text-slate-200 flex items-center gap-1.5 hover:bg-indigo-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ubah Pose</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-5 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-800 p-4 flex flex-col items-center justify-center shadow-xs">
          <svg
            viewBox="0 0 260 170"
            className="w-full max-w-[240px] h-36 transition-all duration-300"
            role="img"
            aria-label={`Peragaan postur gerakan ${exerciseName}`}
          >
            {renderStickFigure()}
          </svg>
          <p className="text-[11px] font-mono font-semibold text-indigo-800 dark:text-indigo-300 mt-1 text-center">
            Otot Target: {targetMuscles}
          </p>
        </div>

        <div className="md:col-span-7 space-y-2.5">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Tahapan Teknik Gerakan yang Benar:
          </p>
          <ol className="space-y-1.5">
            {steps.map((step, i) => (
              <li
                key={i}
                onClick={() => {
                  setActiveStepIdx(i);
                  setPhase(i % 2 === 0 ? 0 : 1);
                }}
                className={`text-xs leading-relaxed p-2.5 rounded-xl transition-all cursor-pointer ${
                  activeStepIdx === i
                    ? 'bg-gradient-to-r from-indigo-600/10 to-teal-500/15 dark:from-indigo-950/70 dark:to-teal-950/60 text-indigo-950 dark:text-teal-200 font-semibold border border-indigo-300/80 dark:border-teal-700/70'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white/80 dark:hover:bg-slate-800/40'
                }`}
              >
                <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400 mr-1.5">
                  0{i + 1}.
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className="text-xs text-teal-800 dark:text-teal-300 pt-1">
            <strong>Teknik Napas:</strong> {breathingTip}
          </p>
        </div>
      </div>
    </div>
  );
};
