import React, { useState } from 'react';
import {
  Sparkles,
  Dumbbell,
  Utensils,
  RefreshCw,
  AlertCircle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { ExerciseMotionVisualizer } from './ExerciseMotionVisualizer';
import {
  ActivityLevel,
  FastingProtocol,
  EatingWindowSchedule,
  LiveCalendarClockInfo,
  getCalendarDailyDietRecommendation,
  shiftIsoDateByDays,
  parseIsoDateToCalendarInfo,
} from '../utils/fitnessMath';

export interface AiWorkoutItem {
  name: string;
  category: string;
  setsReps: string;
  durationMinutes: number;
  caloriesBurned: number;
  postureType: string;
  targetMuscles: string;
  breathingTip: string;
  stepByStepMoves: string[];
}

export interface AiMealItem {
  mealTiming: string;
  menuName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  portionGuide: string;
  ingredients: string[];
  prepTip: string;
}

export interface AiRecommendationPlan {
  planTitle: string;
  dailyCalorieTarget: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  summaryAdvice: string;
  workouts: AiWorkoutItem[];
  meals: AiMealItem[];
}

export const INITIAL_CURATED_PLAN: AiRecommendationPlan = {
  planTitle: 'Program Pembakaran Lemak & Core Conditioning 16:8',
  dailyCalorieTarget: 1650,
  proteinGrams: 125,
  carbsGrams: 155,
  fatGrams: 52,
  summaryAdvice:
    'Lakukan latihan bodyweight 30–45 menit menjelang waktu berbuka puasa agar sensitivitas insulin optimal dan pembakaran cadangan lemak mencapai puncak.',
  workouts: [
    {
      name: 'Bodyweight Squat Terkontrol',
      category: 'Lower Body & Metabolic',
      setsReps: '4 Set × 15 Repetisi',
      durationMinutes: 10,
      caloriesBurned: 95,
      postureType: 'squat',
      targetMuscles: 'Quadriceps, Glutes, Hamstrings & Core',
      breathingTip: 'Tarik napas saat menurunkan pinggul, hembuskan kuat saat mendorong tumit ke atas.',
      stepByStepMoves: [
        'Berdiri tegak dengan bukaan kaki selebar bahu dan ujung kaki sedikit mengarah keluar (15 derajat).',
        'Dorong pinggul ke belakang seolah hendak duduk di kursi sambil menjaga dada tetap tegak.',
        'Turunkan tubuh hingga paha sejajar dengan lantai dan pastikan lutut sejajar arah jari kaki.',
        'Tekan tumit ke lantai untuk kembali berdiri tegak dan kencangkan otot bokong di puncak gerakan.',
      ],
    },
    {
      name: 'High Plank Core Hold & Shoulder Tap',
      category: 'Core Stability',
      setsReps: '3 Set × 45 Detik',
      durationMinutes: 8,
      caloriesBurned: 70,
      postureType: 'plank',
      targetMuscles: 'Rectus Abdominis, Transverse Abdominis & Deltoid',
      breathingTip: 'Bernapas teratur pendek melalui hidung dan mulut tanpa menahan napas.',
      stepByStepMoves: [
        'Posisikan telapak tangan tepat di bawah bahu pada matras dengan jari-jari terbuka lebar.',
        'Luruskan kedua kaki ke belakang hingga kepala, punggung, dan tumit membentuk satu garis lurus.',
        'Tarik pusar ke arah tulang belakang dan kencangkan otot perut agar pinggul tidak melengkung turun.',
        'Sentuh bahu kiri dan kanan secara bergantian dengan tenang tanpa menggoyangkan pinggul.',
      ],
    },
    {
      name: 'Dynamic Mountain Climber',
      category: 'Cardio HIIT Low-Impact',
      setsReps: '3 Set × 40 Detik',
      durationMinutes: 8,
      caloriesBurned: 110,
      postureType: 'mountain_climber',
      targetMuscles: 'Core Bawah, Hip Flexors & Kardiovaskular',
      breathingTip: 'Hembuskan napas setiap kali lutut ditarik mendekati dada.',
      stepByStepMoves: [
        'Mulai dari posisi High Plank yang kokoh dengan bahu berada tepat di atas pergelangan tangan.',
        'Tarik lutut kanan mendekati dada dengan cepat sambil menjaga punggung tetap rata.',
        'Kembalikan kaki kanan ke posisi awal bersamaan dengan menarik lutut kiri ke arah dada.',
        'Pertahankan ritme bergantian secara stabil tanpa mengangkat bokong terlalu tinggi.',
      ],
    },
    {
      name: 'Glute Bridge Hip Extension',
      category: 'Posterior Chain',
      setsReps: '3 Set × 15 Repetisi',
      durationMinutes: 7,
      caloriesBurned: 65,
      postureType: 'glute_bridge',
      targetMuscles: 'Gluteus Maximus, Hamstrings & Punggung Bawah',
      breathingTip: 'Buang napas saat mengangkat panggul ke atas dan tahan 2 detik di puncak.',
      stepByStepMoves: [
        'Berbaring telentang di atas matras dengan lutut ditekuk dan telapak kaki menapak rata selebar pinggul.',
        'Letakkan kedua lengan di samping tubuh dengan telapak tangan menghadap ke bawah.',
        'Tekan tumit dan angkat pinggul ke atas hingga lutut, pinggul, dan bahu membentuk garis diagonal lurus.',
        'Tahan kontraksi di puncak selama 2 detik lalu turunkan pinggul perlahan tanpa menyentuh lantai sepenuhnya.',
      ],
    },
  ],
  meals: [
    {
      mealTiming: 'Buka Puasa Pertama (12:00 WIB)',
      menuName: 'Bowl Dada Ayam Panggang Rempah, Nasi Merah & Alpukat',
      calories: 560,
      proteinG: 46,
      carbsG: 48,
      fatG: 18,
      portionGuide: '150g dada ayam tanpa kulit, 100g nasi merah matang, 100g brokoli kukus, 1/4 buah alpukat',
      ingredients: [
        '150g dada ayam marinasi kunyit, bawang putih & lada hitam',
        '100g nasi merah pulen hangat',
        '100g brokoli & wortel kukus renyah',
        '50g irisan alpukat segar & 1 butir telur rebus setengah matang',
      ],
      prepTip:
        'Awali buka puasa dengan 300ml air putih hangat, lalu makan sumber protein dan sayur terlebih dahulu sebelum nasi merah untuk menjaga lonjakan glukosa tetap landai.',
    },
    {
      mealTiming: 'Camilan Sore Tinggi Protein (15:30 WIB)',
      menuName: 'Edamame Kukus Laut & Pepaya Potong Segar',
      calories: 290,
      proteinG: 22,
      carbsG: 34,
      fatG: 7,
      portionGuide: '120g edamame kupas + 150g pepaya matang + 1 cangkir teh hijau tawar',
      ingredients: [
        '120g kacang edamame kukus dengan sedikit garam laut',
        '150g potongan pepaya California dingin',
        '250ml teh hijau hangat tanpa gula',
      ],
      prepTip:
        'Serat alami dari edamame dan enzim papain membantu pencernaan tetap ringan menjelang latihan sore.',
    },
    {
      mealTiming: 'Makan Malam Penutup Jendela IF (19:15 WIB)',
      menuName: 'Pepes Ikan Kakap Kemangi, Tahu Kukus & Sayur Bening Bayam',
      calories: 540,
      proteinG: 48,
      carbsG: 42,
      fatG: 16,
      portionGuide: '160g fillet ikan kakap/nila, 2 potong tahu putih kukus, 1 mangkuk sayur bayam jagung',
      ingredients: [
        '160g fillet ikan kakap kukus bumbu kemangi, tomat & serai',
        '100g tahu putih kukus lembut',
        '1 mangkuk sayur bening bayam dengan jagung manis pipil',
        '80g kentang rebus atau ubi kukus sebagai karbohidrat kompleks malam',
      ],
      prepTip:
        'Selesaikan makan malam minimal 45 menit sebelum timer puasa 16:8 dimulai kembali pada pukul 20:00.',
    },
  ],
};

interface AiCoachSectionProps {
  currentWeightKg: number;
  targetWeightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  fastingProtocol: FastingProtocol;
  eatingWindow: EatingWindowSchedule;
  liveClockInfo: LiveCalendarClockInfo;
  selectedDietDateStr: string;
  onSelectDietDateStr: (dateStr: string) => void;
  dietaryPreference: string;
  plan: AiRecommendationPlan;
  isGenerating: boolean;
  aiError: string | null;
  onUpdateDietaryPreference: (val: string) => void;
  onGenerateAiPlan: (workoutFocus: string, customDiet: string, targetDateStr: string) => void;
}

export const AiCoachSection: React.FC<AiCoachSectionProps> = ({
  currentWeightKg,
  targetWeightKg,
  heightCm,
  fastingProtocol,
  eatingWindow,
  liveClockInfo,
  selectedDietDateStr,
  onSelectDietDateStr,
  dietaryPreference,
  plan,
  isGenerating,
  aiError,
  onUpdateDietaryPreference,
  onGenerateAiPlan,
}) => {
  const [workoutFocus, setWorkoutFocus] = useState(
    'Pembakaran lemak & penguatan core tanpa alat di rumah'
  );
  const [selectedWorkoutIdx, setSelectedWorkoutIdx] = useState(0);
  const [customAiMealsForDate, setCustomAiMealsForDate] = useState<string | null>(null);

  const activeWorkout =
    plan.workouts[selectedWorkoutIdx] || plan.workouts[0] || INITIAL_CURATED_PLAN.workouts[0];

  // Calendar-driven daily diet schedule for the selected calendar date
  const calendarDietSchedule = getCalendarDailyDietRecommendation(
    selectedDietDateStr,
    fastingProtocol,
    eatingWindow,
    plan.dailyCalorieTarget
  );

  // Build 7-day strip centered around selectedDietDateStr (-2 days to +4 days)
  const sevenDayStrip = [-2, -1, 0, 1, 2, 3, 4].map((offset) => {
    const iso = shiftIsoDateByDays(selectedDietDateStr, offset);
    const info = parseIsoDateToCalendarInfo(iso);
    return {
      isoDateStr: iso,
      dayNameId: info.dayNameId,
      dateNumber: info.dateNumber,
      monthNameId: info.monthNameId,
      isToday: iso === liveClockInfo.isoDateStr,
      isSelected: iso === selectedDietDateStr,
    };
  });

  // If the user explicitly generated AI meals for this exact date, show those; otherwise show the calendar-driven daily menu for the selected date
  const activeMeals =
    customAiMealsForDate === selectedDietDateStr && plan.meals && plan.meals.length > 0
      ? plan.meals
      : calendarDietSchedule.meals;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomAiMealsForDate(selectedDietDateStr);
    onGenerateAiPlan(workoutFocus, dietaryPreference, selectedDietDateStr);
  };

  return (
    <div className="space-y-8">
      {/* Top Personalization Form & Visual Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-teal-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 border border-indigo-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between space-y-5">
          <div>
            <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              Rekomendasi AI Personal · Sinkron dengan Kalender ({calendarDietSchedule.formattedFullDateId})
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              Generator Olahraga & Menu Diet Kalender AI
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              Setiap hari dan tanggal pada kalender memiliki variasi rekomendasi menu makanan diet harian yang otomatis menyesuaikan jam jendela makan Anda ({eatingWindow.eatingWindowStartHm} – {eatingWindow.eatingWindowEndHm}).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="workout-focus-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Fokus Olahraga & Ketersediaan Alat
                </label>
                <input
                  id="workout-focus-input"
                  type="text"
                  value={workoutFocus}
                  onChange={(e) => setWorkoutFocus(e.target.value)}
                  placeholder="Contoh: Kardio low-impact lutut aman di rumah"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="diet-pref-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Preferensi Menu Diet / Pantangan Makanan
                </label>
                <input
                  id="diet-pref-input"
                  type="text"
                  value={dietaryPreference}
                  onChange={(e) => onUpdateDietaryPreference(e.target.value)}
                  placeholder="Contoh: Tinggi protein lokal, tanpa gorengan"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {aiError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{aiError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-indigo-800 dark:text-indigo-300 font-mono tabular-nums font-semibold">
                Tinggi: {heightCm} cm · Target Kalori: {calendarDietSchedule.totalCalories} kkal/hari
              </div>
              <button
                type="submit"
                disabled={isGenerating}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-teal-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Menyusun Program AI Hari {calendarDietSchedule.dayNameId}...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Kustomisasi Menu AI untuk Hari {calendarDietSchedule.dayNameId}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right Hero Card with Editorial Fitness Photography & Color-Coded Macro Summary */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-teal-200/80 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col justify-between">
          <div className="relative h-44 w-full bg-slate-900">
            <img
              src="/src/assets/images/workout_morning_cardio_1796861945963.jpg"
              alt="Peragaan latihan plank dan bodyweight core conditioning"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-indigo-950/90 via-slate-950/35 to-transparent flex flex-col justify-end p-5">
              <span className="text-xs font-semibold text-amber-300">
                Tema Nutrisi Kalender · {calendarDietSchedule.dayNameId}
              </span>
              <h3 className="text-base font-bold text-white mt-0.5">
                {calendarDietSchedule.dailyTheme}
              </h3>
            </div>
          </div>

          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {plan.summaryAdvice}
            </p>

            <div className="grid grid-cols-4 gap-2 pt-2 text-center">
              <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 py-2 px-1">
                <span className="block text-[11px] font-medium text-amber-800 dark:text-amber-300">Kalori</span>
                <strong className="text-sm font-extrabold font-mono tabular-nums text-amber-900 dark:text-white">
                  {calendarDietSchedule.totalCalories}
                </strong>
              </div>
              <div className="rounded-xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/50 py-2 px-1">
                <span className="block text-[11px] font-medium text-indigo-800 dark:text-indigo-300">Protein</span>
                <strong className="text-sm font-extrabold font-mono tabular-nums text-indigo-900 dark:text-indigo-200">
                  {calendarDietSchedule.totalProteinG}g
                </strong>
              </div>
              <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 py-2 px-1">
                <span className="block text-[11px] font-medium text-emerald-800 dark:text-emerald-300">Karbo</span>
                <strong className="text-sm font-extrabold font-mono tabular-nums text-emerald-900 dark:text-emerald-200">
                  {calendarDietSchedule.totalCarbsG}g
                </strong>
              </div>
              <div className="rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 py-2 px-1">
                <span className="block text-[11px] font-medium text-rose-800 dark:text-rose-300">Lemak</span>
                <strong className="text-sm font-extrabold font-mono tabular-nums text-rose-900 dark:text-rose-200">
                  {calendarDietSchedule.totalFatG}g
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Calendar-Driven Daily Diet Meal Recommendations Synchronized with Fasting Window */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-800 p-6 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-emerald-100 dark:border-slate-800 pb-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0 mt-0.5">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span data-testid="diet-calendar-active-heading">
                  Kalender Menu Diet: {calendarDietSchedule.formattedFullDateId}
                </span>
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                01. Rekomendasi Makanan Diet Harian Sesuai Kalender & Jendela Makan ({eatingWindow.eatingWindowStartHm} – {eatingWindow.eatingWindowEndHm})
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Tema Hari {calendarDietSchedule.dayNameId}: <strong className="text-teal-800 dark:text-teal-300">{calendarDietSchedule.dailyTheme}</strong>
              </p>
            </div>
          </div>

          {/* Interactive Calendar Date Picker & Prev/Next Day Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectDietDateStr(shiftIsoDateByDays(selectedDietDateStr, -1))}
              aria-label="Hari sebelumnya"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-emerald-200 dark:border-slate-700 bg-emerald-50/60 dark:bg-slate-800 text-xs font-semibold text-emerald-900 dark:text-slate-200 hover:bg-emerald-100 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Kemarin</span>
            </button>

            <input
              type="date"
              aria-label="Pilih tanggal kalender menu diet"
              data-testid="diet-calendar-date-picker"
              value={selectedDietDateStr}
              onChange={(e) => {
                if (e.target.value) onSelectDietDateStr(e.target.value);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            />

            <button
              type="button"
              onClick={() => onSelectDietDateStr(shiftIsoDateByDays(selectedDietDateStr, 1))}
              aria-label="Hari berikutnya"
              data-testid="diet-calendar-next-day-btn"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-emerald-200 dark:border-slate-700 bg-emerald-50/60 dark:bg-slate-800 text-xs font-semibold text-emerald-900 dark:text-slate-200 hover:bg-emerald-100 flex items-center gap-1 cursor-pointer"
            >
              <span>Besok</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            {selectedDietDateStr !== liveClockInfo.isoDateStr && (
              <button
                type="button"
                onClick={() => onSelectDietDateStr(liveClockInfo.isoDateStr)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                Hari Ini ({liveClockInfo.dayNameId})
              </button>
            )}
          </div>
        </div>

        {/* 7-Day Interactive Calendar Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
          {sevenDayStrip.map((dayItem) => (
            <button
              key={dayItem.isoDateStr}
              type="button"
              onClick={() => onSelectDietDateStr(dayItem.isoDateStr)}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                dayItem.isSelected
                  ? 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white border-emerald-600 shadow-sm'
                  : dayItem.isToday
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-white'
                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>{dayItem.dayNameId}</span>
                {dayItem.isToday && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      dayItem.isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-200/80 text-emerald-900'
                    }`}
                  >
                    Hari Ini
                  </span>
                )}
              </div>
              <div className="mt-1.5 font-mono text-sm font-extrabold tabular-nums">
                {dayItem.dateNumber} {dayItem.monthNameId.slice(0, 3)}
              </div>
            </button>
          ))}
        </div>

        {/* 3 Daily Meal Cards for the Selected Calendar Date */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {activeMeals.map((meal, idx) => {
            const cardThemes = [
              'from-emerald-50 via-white to-white border-emerald-200',
              'from-amber-50 via-white to-white border-amber-200',
              'from-indigo-50 via-white to-white border-indigo-200',
            ];
            const accentColors = [
              'text-emerald-800 dark:text-emerald-300',
              'text-amber-800 dark:text-amber-300',
              'text-indigo-800 dark:text-indigo-300',
            ];
            return (
              <div
                key={`${selectedDietDateStr}-${idx}`}
                className={`rounded-xl bg-gradient-to-br ${cardThemes[idx % 3]} dark:from-slate-900 dark:to-slate-900 border dark:border-slate-800 p-5 flex flex-col justify-between space-y-4 shadow-xs`}
              >
                <div className="space-y-2.5">
                  <div className={`text-xs font-bold flex items-center gap-1.5 ${accentColors[idx % 3]}`}>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{meal.mealTiming}</span>
                  </div>
                  <h4
                    data-testid={`calendar-meal-title-${idx}`}
                    className="text-base font-bold text-slate-900 dark:text-white leading-snug"
                  >
                    {meal.menuName}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-mono font-semibold tabular-nums">
                    {meal.calories} kkal · Protein {meal.proteinG}g · Karbo {meal.carbsG}g · Lemak {meal.fatG}g
                  </p>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Takaran Porsi:
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {meal.portionGuide}
                    </p>
                  </div>

                  <div className="pt-1">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                      Komposisi Bahan:
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc list-inside">
                      {meal.ingredients.map((ing, i) => (
                        <li key={i}>{ing}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Tips Nutrisi:</strong>{' '}
                  {meal.prepTip}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Workout Recommendations & Interactive Movement Guide */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-slate-800 p-6 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                02. Rekomendasi Gerakan Olahraga & Simulasi Postur ({calendarDietSchedule.dayNameId})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pilih salah satu latihan di bawah untuk melihat peragaan gerakan langkah demi langkah
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Workout Selector Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {plan.workouts.map((w, idx) => {
            const isSelected = idx === selectedWorkoutIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedWorkoutIdx(idx)}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-indigo-600 bg-gradient-to-br from-indigo-50 via-teal-50 to-white dark:from-indigo-950 dark:via-slate-900 dark:to-slate-900 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-slate-700 bg-slate-50 dark:bg-slate-900'
                }`}
              >
                <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold flex items-center justify-between">
                  <span>{w.category}</span>
                  <span className="font-mono tabular-nums">{w.durationMinutes} mnt</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                  {w.name}
                </div>
                <div className="text-xs text-teal-700 dark:text-teal-400 font-mono font-semibold tabular-nums mt-2">
                  {w.setsReps} · ~{w.caloriesBurned} kkal
                </div>
              </button>
            );
          })}
        </div>

        {/* Step-by-Step Animated Biomechanical Visualizer */}
        {activeWorkout && (
          <ExerciseMotionVisualizer
            postureType={activeWorkout.postureType}
            exerciseName={activeWorkout.name}
            steps={activeWorkout.stepByStepMoves}
            targetMuscles={activeWorkout.targetMuscles}
            breathingTip={activeWorkout.breathingTip}
          />
        )}
      </div>
    </div>
  );
};
