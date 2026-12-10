export type FastingProtocol = '14:10' | '16:8' | '18:6' | '20:4';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export interface WeightLogPoint {
  id: string;
  dateStr: string;
  weightKg: number;
  note: string;
}

export interface EatingWindowSchedule {
  fastStartTimeHm: string;
  fastEndTimeHm: string;
  eatingWindowStartHm: string;
  eatingWindowEndHm: string;
  eatingHours: number;
  fastingHours: number;
  summaryText: string;
}

export interface FastingStatus {
  protocol: FastingProtocol;
  fastingHours: number;
  eatingHours: number;
  isActive: boolean;
  isCompleted: boolean;
  elapsedMs: number;
  remainingMs: number;
  progressPercent: number;
  formattedRemaining: string;
  formattedElapsed: string;
  metabolicStage: string;
  metabolicDescription: string;
  eatingWindow: EatingWindowSchedule;
}

export const FASTING_PROTOCOL_HOURS: Record<FastingProtocol, { fast: number; eat: number }> = {
  '14:10': { fast: 14, eat: 10 },
  '16:8': { fast: 16, eat: 8 },
  '18:6': { fast: 18, eat: 6 },
  '20:4': { fast: 20, eat: 4 },
};

export function formatClockHm(epochMs: number): string {
  const d = new Date(epochMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function computeEatingWindowSchedule(
  protocol: FastingProtocol,
  startEpochMs: number
): EatingWindowSchedule {
  const spec = FASTING_PROTOCOL_HOURS[protocol] || FASTING_PROTOCOL_HOURS['16:8'];
  const safeStartMs = startEpochMs > 0 ? startEpochMs : Date.now();
  const fastEndMs = safeStartMs + spec.fast * 3600 * 1000;
  const eatingEndMs = fastEndMs + spec.eat * 3600 * 1000;

  const fastStartTimeHm = formatClockHm(safeStartMs);
  const fastEndTimeHm = formatClockHm(fastEndMs);
  const eatingWindowStartHm = fastEndTimeHm;
  const eatingWindowEndHm = formatClockHm(eatingEndMs);

  return {
    fastStartTimeHm,
    fastEndTimeHm,
    eatingWindowStartHm,
    eatingWindowEndHm,
    eatingHours: spec.eat,
    fastingHours: spec.fast,
    summaryText: `Puasa ${fastStartTimeHm} – ${fastEndTimeHm} (${spec.fast} jam) · Jendela Makan ${eatingWindowStartHm} – ${eatingWindowEndHm} (${spec.eat} jam)`,
  };
}

export function computeScheduleFromCustomStartHm(
  startHm: string,
  protocol: FastingProtocol,
  referenceNowMs: number
): {
  startEpochMs: number;
  targetEpochMs: number;
  eatingWindow: EatingWindowSchedule;
} {
  const spec = FASTING_PROTOCOL_HOURS[protocol] || FASTING_PROTOCOL_HOURS['16:8'];
  const match = /^([01]?[0-9]|2[0-3]):([0-5][0-9])$/.exec(startHm.trim());
  const nowDate = new Date(referenceNowMs);

  if (!match) {
    const fallbackTarget = referenceNowMs + spec.fast * 3600 * 1000;
    return {
      startEpochMs: referenceNowMs,
      targetEpochMs: fallbackTarget,
      eatingWindow: computeEatingWindowSchedule(protocol, referenceNowMs),
    };
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const candidate = new Date(nowDate);
  candidate.setHours(hours, minutes, 0, 0);

  // If the selected start time is more than 10 minutes in the future compared to referenceNowMs,
  // treat it as having started yesterday at that clock time (e.g., started fasting last night at 20:00)
  if (candidate.getTime() - referenceNowMs > 10 * 60 * 1000) {
    candidate.setDate(candidate.getDate() - 1);
  }

  const startEpochMs = candidate.getTime();
  const targetEpochMs = startEpochMs + spec.fast * 3600 * 1000;
  return {
    startEpochMs,
    targetEpochMs,
    eatingWindow: computeEatingWindowSchedule(protocol, startEpochMs),
  };
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  if (heightCm <= 0 || weightKg <= 0) return 0;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return Math.round(bmi * 10) / 10;
}

export function classifyBmi(bmi: number): {
  label: string;
  status: 'underweight' | 'ideal' | 'overweight' | 'obese';
  advice: string;
} {
  if (bmi <= 0) {
    return {
      label: 'Belum Terukur',
      status: 'ideal',
      advice: 'Masukkan berat dan tinggi badan yang valid.',
    };
  }
  if (bmi < 18.5) {
    return {
      label: 'Kurus (Underweight)',
      status: 'underweight',
      advice: 'Fokus pada surplus kalori bersih & latihan beban terukur.',
    };
  }
  if (bmi < 25) {
    return {
      label: 'Ideal (Normal)',
      status: 'ideal',
      advice: 'Pertahankan komposisi otot dan ritme metabolisme harian.',
    };
  }
  if (bmi < 30) {
    return {
      label: 'Berlebih (Overweight)',
      status: 'overweight',
      advice: 'Kombinasikan defisit kalori ringan dengan puasa 16:8 & kardio.',
    };
  }
  return {
    label: 'Obesitas',
    status: 'obese',
    advice: 'Prioritaskan aktivitas low-impact rutin dan defisit kalori bertahap.',
  };
}

export function calculateIdealWeightRange(heightCm: number): {
  minKg: number;
  maxKg: number;
  recommendedKg: number;
} {
  if (heightCm <= 0) return { minKg: 50, maxKg: 65, recommendedKg: 58 };
  const heightM = heightCm / 100;
  const minKg = Math.round(18.5 * heightM * heightM * 10) / 10;
  const maxKg = Math.round(24.9 * heightM * heightM * 10) / 10;
  const recommendedKg = Math.round(21.7 * heightM * heightM * 10) / 10;
  return { minKg, maxKg, recommendedKg };
}

export function calculateGoalProgress(
  startWeightKg: number,
  currentWeightKg: number,
  targetWeightKg: number
): {
  totalDeltaKg: number;
  achievedDeltaKg: number;
  remainingKg: number;
  progressPercent: number;
  direction: 'lose' | 'gain' | 'maintain';
} {
  const diffToTarget = targetWeightKg - startWeightKg;
  if (Math.abs(diffToTarget) < 0.1) {
    return {
      totalDeltaKg: 0,
      achievedDeltaKg: 0,
      remainingKg: Math.round(Math.abs(currentWeightKg - targetWeightKg) * 10) / 10,
      progressPercent: 100,
      direction: 'maintain',
    };
  }

  const direction = diffToTarget < 0 ? 'lose' : 'gain';
  const totalDeltaKg = Math.round(Math.abs(diffToTarget) * 10) / 10;
  const rawAchieved =
    direction === 'lose' ? startWeightKg - currentWeightKg : currentWeightKg - startWeightKg;
  const achievedDeltaKg = Math.round(Math.max(0, rawAchieved) * 10) / 10;
  const remainingRaw =
    direction === 'lose' ? currentWeightKg - targetWeightKg : targetWeightKg - currentWeightKg;
  const remainingKg = Math.round(Math.max(0, remainingRaw) * 10) / 10;

  const rawPercent = (rawAchieved / totalDeltaKg) * 100;
  const progressPercent = Math.min(100, Math.max(0, Math.round(rawPercent)));

  return {
    totalDeltaKg,
    achievedDeltaKg,
    remainingKg,
    progressPercent,
    direction,
  };
}

export function formatDurationHms(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function evaluateFastingStatus(
  protocol: FastingProtocol,
  isActive: boolean,
  startEpochMs: number,
  targetEpochMs: number,
  nowEpochMs: number
): FastingStatus {
  const spec = FASTING_PROTOCOL_HOURS[protocol] || FASTING_PROTOCOL_HOURS['16:8'];
  const totalDurationMs = spec.fast * 3600 * 1000;
  const eatingWindow = computeEatingWindowSchedule(
    protocol,
    startEpochMs > 0 ? startEpochMs : nowEpochMs
  );

  if (!isActive || startEpochMs <= 0 || targetEpochMs <= startEpochMs) {
    return {
      protocol,
      fastingHours: spec.fast,
      eatingHours: spec.eat,
      isActive: false,
      isCompleted: false,
      elapsedMs: 0,
      remainingMs: totalDurationMs,
      progressPercent: 0,
      formattedRemaining: formatDurationHms(totalDurationMs),
      formattedElapsed: '00:00:00',
      metabolicStage: 'Jendela Makan / Siap Puasa',
      metabolicDescription: `Pilih protokol ${protocol} (${spec.fast} jam puasa, ${spec.eat} jam jendela makan) atau atur jam mulai puasa sesuai jadwal Anda.`,
      eatingWindow,
    };
  }

  const elapsedMs = Math.max(0, nowEpochMs - startEpochMs);
  const totalScheduledMs = targetEpochMs - startEpochMs;
  const remainingMs = Math.max(0, targetEpochMs - nowEpochMs);
  const isCompleted = remainingMs === 0;
  const rawPct = totalScheduledMs > 0 ? (elapsedMs / totalScheduledMs) * 100 : 0;
  const progressPercent = Math.min(100, Math.max(0, Math.round(rawPct * 10) / 10));

  const elapsedHours = elapsedMs / (3600 * 1000);
  let metabolicStage = 'Fase Pencernaan Awal (0-4 Jam)';
  let metabolicDescription = 'Gula darah dan insulin mulai menurun setelah makan terakhir.';

  if (isCompleted) {
    metabolicStage = 'Target Puasa Tercapai!';
    metabolicDescription = 'Waktu puasa selesai. Buka puasa perlahan dengan air putih dan protein bersih.';
  } else if (elapsedHours >= 16) {
    metabolicStage = 'Fase Autofagi & Pembakaran Lemak Puncak (16+ Jam)';
    metabolicDescription = 'Sel tubuh melakukan daur ulang komponen rusak dan pembakaran lemak optimal.';
  } else if (elapsedHours >= 12) {
    metabolicStage = 'Fase Ketosis Ringan & Lipolisis (12-16 Jam)';
    metabolicDescription = 'Cadangan glikogen hati menipis; tubuh beralih membakar cadangan lemak.';
  } else if (elapsedHours >= 4) {
    metabolicStage = 'Fase Istirahat Insulin (4-12 Jam)';
    metabolicDescription = 'Sistem pencernaan beristirahat dan glukagon mulai memobilisasi energi.';
  }

  return {
    protocol,
    fastingHours: spec.fast,
    eatingHours: spec.eat,
    isActive: true,
    isCompleted,
    elapsedMs,
    remainingMs,
    progressPercent,
    formattedRemaining: formatDurationHms(remainingMs),
    formattedElapsed: formatDurationHms(elapsedMs),
    metabolicStage,
    metabolicDescription,
    eatingWindow,
  };
}

export function sortWeightLogsChronologically(entries: WeightLogPoint[]): WeightLogPoint[] {
  return [...entries].sort((a, b) => {
    const cmp = a.dateStr.localeCompare(b.dateStr);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });
}

export function parseLocaleNumber(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return NaN;
  return Number(normalized);
}

export function validateWeightInput(
  weightStr: string,
  dateStr: string,
  note: string
): { valid: boolean; error?: string; weightKg?: number } {
  const trimmedWeight = weightStr.trim();
  if (!trimmedWeight) {
    return { valid: false, error: 'Masukkan angka berat badan terlebih dahulu.' };
  }
  const parsed = parseLocaleNumber(trimmedWeight);
  if (!Number.isFinite(parsed) || parsed < 25 || parsed > 300) {
    return { valid: false, error: 'Berat badan harus berada di antara 25 kg hingga 300 kg.' };
  }
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateStr.trim())) {
    return { valid: false, error: 'Format tanggal harus YYYY-MM-DD.' };
  }
  if (note.length > 160) {
    return { valid: false, error: 'Catatan maksimal 160 karakter.' };
  }
  return {
    valid: true,
    weightKg: Math.round(parsed * 10) / 10,
  };
}

export function validateProfileGoalsInput(
  heightStr: string,
  startWeightStr: string,
  targetWeightStr: string
): {
  valid: boolean;
  error?: string;
  heightCm?: number;
  startWeightKg?: number;
  targetWeightKg?: number;
} {
  const parsedHeight = parseLocaleNumber(heightStr);
  if (!Number.isFinite(parsedHeight) || parsedHeight < 100 || parsedHeight > 250) {
    return {
      valid: false,
      error: 'Tinggi badan harus berada di antara 100 cm hingga 250 cm.',
    };
  }

  const parsedStart = parseLocaleNumber(startWeightStr);
  if (!Number.isFinite(parsedStart) || parsedStart < 25 || parsedStart > 300) {
    return {
      valid: false,
      error: 'Berat badan awal harus berada di antara 25 kg hingga 300 kg.',
    };
  }

  const parsedTarget = parseLocaleNumber(targetWeightStr);
  if (!Number.isFinite(parsedTarget) || parsedTarget < 25 || parsedTarget > 300) {
    return {
      valid: false,
      error: 'Target berat ideal harus berada di antara 25 kg hingga 300 kg.',
    };
  }

  return {
    valid: true,
    heightCm: Math.round(parsedHeight),
    startWeightKg: Math.round(parsedStart * 10) / 10,
    targetWeightKg: Math.round(parsedTarget * 10) / 10,
  };
}

export interface MotivationalCardItem {
  id: string;
  phaseTag: string;
  quote: string;
  scientificInsight: string;
  actionTip: string;
}

export const MOTIVATION_LIBRARY: MotivationalCardItem[] = [
  {
    id: 'mot-1',
    phaseTag: 'Konsistensi & Disiplin',
    quote:
      'Tubuh ideal bukan dibentuk dari diet ekstrem semalam, melainkan dari keputusan kecil yang Anda ulangi setiap hari.',
    scientificInsight:
      'Penurunan berat badan stabil 0,5–1 kg per minggu menjaga massa otot tetap utuh sekaligus menekan hormon lapar ghrelin.',
    actionTip: 'Timbang berat badan di jam yang sama setiap pagi dan catat di grafik untuk menjaga akuntabilitas.',
  },
  {
    id: 'mot-2',
    phaseTag: 'Fase Ketosis & Pembakaran Lemak',
    quote:
      'Setiap jam puasa yang Anda lewati adalah waktu bagi sel tubuh untuk memulihkan diri dan membakar cadangan lemak secara alami.',
    scientificInsight:
      'Setelah 12 jam tanpa asupan kalori, kadar insulin turun signifikan sehingga enzim lipase mulai memecah cadangan lemak.',
    actionTip: 'Minum 1 gelas air putih atau teh hijau tawar hangat saat rasa lapar ringan muncul di tengah jam puasa.',
  },
  {
    id: 'mot-3',
    phaseTag: 'Mindset & Ketahanan Mental',
    quote:
      'Rasa lapar saat Intermittent Fasting hanyalah sinyal gelombang sementara—ketika Anda tenang dan terhidrasi, gelombang itu akan reda.',
    scientificInsight:
      'Hormon ghrelin bekerja mengikuti irama sirkadian dan biasanya mereda dalam 15–20 menit setelah Anda minum air mineral.',
    actionTip: 'Lakukan peregangan ringan atau jalan kaki 10 menit untuk mengalihkan fokus dan menstabilkan energi.',
  },
  {
    id: 'mot-4',
    phaseTag: 'Nutrisi & Pemulihan Otot',
    quote:
      'Buka puasa Anda adalah investasi energi: pilih protein bersih dan serat alami agar tubuh tetap bertenaga tanpa rasa kantuk.',
    scientificInsight:
      'Mengonsumsi protein dan sayuran hijau terlebih dahulu saat berbuka menekan lonjakan glukosa darah hingga 40%.',
    actionTip: 'Siapkan dada ayam panggang, ikan kukus, atau telur rebus sebagai hidangan pertama saat jendela makan dibuka.',
  },
  {
    id: 'mot-5',
    phaseTag: 'Perayaan Progres',
    quote:
      'Jangan hanya melihat seberapa jauh sisa perjalanan Anda; hargai setiap kilogram dan setiap jam puasa yang telah berhasil Anda taklukkan.',
    scientificInsight:
      'Gerakan olahraga bodyweight selama 15–20 menit meningkatkan sensitivitas reseptor GLUT4 pada otot hingga 24 jam ke depan.',
    actionTip: 'Lakukan 3 set Bodyweight Squat atau Plank sebelum jadwal berbuka untuk memaksimalkan pembakaran lemak.',
  },
];

export function getPersonalizedMotivation(
  progressPercent: number,
  fastingStatus: FastingStatus,
  quoteIndex: number
): {
  activeCard: MotivationalCardItem;
  dynamicMilestoneMessage: string;
} {
  const safeIndex =
    ((quoteIndex % MOTIVATION_LIBRARY.length) + MOTIVATION_LIBRARY.length) %
    MOTIVATION_LIBRARY.length;
  const activeCard = MOTIVATION_LIBRARY[safeIndex];

  let dynamicMilestoneMessage = '';
  if (fastingStatus.isActive && !fastingStatus.isCompleted) {
    dynamicMilestoneMessage = `Puasa ${fastingStatus.protocol} sedang berlangsung (${fastingStatus.progressPercent}% selesai) · Anda berada di ${fastingStatus.metabolicStage}. Pertahankan fokus!`;
  } else if (progressPercent >= 75) {
    dynamicMilestoneMessage = `Luar biasa! Anda telah menempuh ${progressPercent}% perjalanan menuju target berat badan ideal Anda.`;
  } else if (progressPercent >= 30) {
    dynamicMilestoneMessage = `Progres konsisten (${progressPercent}% tercapai) · Ritme defisit kalori dan puasa Anda berjalan di jalur yang tepat.`;
  } else {
    dynamicMilestoneMessage = `Langkah awal yang kuat (${progressPercent}% tercapai) · Fokus pada konsistensi jadwal puasa dan pencatatan harian.`;
  }

  return {
    activeCard,
    dynamicMilestoneMessage,
  };
}

export interface LiveCalendarClockInfo {
  dayNameId: string;
  dayOfWeekIndex: number; // 0 = Minggu .. 6 = Sabtu
  dateNumber: number;
  monthNameId: string;
  yearNumber: number;
  isoDateStr: string; // YYYY-MM-DD
  formattedFullDateId: string; // e.g. "Rabu, 9 Desember 2026"
  formattedTimeHms: string; // e.g. "20:21:45"
}

export interface CalendarDailyMealItem {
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

export interface DailyCalendarMealSchedule {
  isoDateStr: string;
  dayNameId: string;
  formattedFullDateId: string;
  dailyTheme: string;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  meals: CalendarDailyMealItem[];
}

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatLiveCalendarClock(epochMs: number): LiveCalendarClockInfo {
  const d = new Date(epochMs);
  const dayOfWeekIndex = d.getDay();
  const dayNameId = INDONESIAN_DAYS[dayOfWeekIndex] || 'Senin';
  const dateNumber = d.getDate();
  const monthIndex = d.getMonth();
  const monthNameId = INDONESIAN_MONTHS[monthIndex] || 'Januari';
  const yearNumber = d.getFullYear();

  const pad = (n: number) => String(n).padStart(2, '0');
  const isoDateStr = `${yearNumber}-${pad(monthIndex + 1)}-${pad(dateNumber)}`;
  const formattedFullDateId = `${dayNameId}, ${dateNumber} ${monthNameId} ${yearNumber}`;
  const formattedTimeHms = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

  return {
    dayNameId,
    dayOfWeekIndex,
    dateNumber,
    monthNameId,
    yearNumber,
    isoDateStr,
    formattedFullDateId,
    formattedTimeHms,
  };
}

export function parseIsoDateToCalendarInfo(isoDateStr: string): {
  dayNameId: string;
  dayOfWeekIndex: number;
  dateNumber: number;
  monthNameId: string;
  yearNumber: number;
  isoDateStr: string;
  formattedFullDateId: string;
} {
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(isoDateStr.trim());
  const d = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0)
    : new Date();
  const dayOfWeekIndex = d.getDay();
  const dayNameId = INDONESIAN_DAYS[dayOfWeekIndex] || 'Senin';
  const dateNumber = d.getDate();
  const monthIndex = d.getMonth();
  const monthNameId = INDONESIAN_MONTHS[monthIndex] || 'Januari';
  const yearNumber = d.getFullYear();
  const pad = (n: number) => String(n).padStart(2, '0');
  const cleanIso = `${yearNumber}-${pad(monthIndex + 1)}-${pad(dateNumber)}`;

  return {
    dayNameId,
    dayOfWeekIndex,
    dateNumber,
    monthNameId,
    yearNumber,
    isoDateStr: cleanIso,
    formattedFullDateId: `${dayNameId}, ${dateNumber} ${monthNameId} ${yearNumber}`,
  };
}

export function shiftIsoDateByDays(isoDateStr: string, deltaDays: number): string {
  const info = parseIsoDateToCalendarInfo(isoDateStr);
  const d = new Date(info.yearNumber, INDONESIAN_MONTHS.indexOf(info.monthNameId), info.dateNumber, 12, 0, 0);
  d.setDate(d.getDate() + deltaDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const WEEKLY_CALENDAR_DIET_LIBRARY: Record<
  number,
  {
    dailyTheme: string;
    openingMeals: Array<Omit<CalendarDailyMealItem, 'mealTiming'>>;
    snackMeals: Array<Omit<CalendarDailyMealItem, 'mealTiming'>>;
    closingMeals: Array<Omit<CalendarDailyMealItem, 'mealTiming'>>;
  }
> = {
  // 0 = Minggu
  0: {
    dailyTheme: 'Minggu Pemulihan Metabolik & Antioksidan Segar',
    openingMeals: [
      {
        menuName: 'Soto Ayam Bening Kampung Tanpa Santan, Telur Rebus & Nasi Merah',
        calories: 530,
        proteinG: 44,
        carbsG: 46,
        fatG: 16,
        portionGuide: '150g suwiran dada ayam kampung, 1 butir telur rebus, 100g nasi merah, tauge & kol segar',
        ingredients: [
          '150g dada ayam kampung rebus suwir tanpa kulit',
          'Kuah kaldu bening kunyit, jahe, serai & daun jeruk',
          '100g nasi merah pulen & 1 butir telur ayam rebus',
          'Tauge pendek, seledri & perasan jeruk nipis segar',
        ],
        prepTip: 'Kuah kaldu hangat di hari Minggu menghidrasi kembali elektrolit tubuh setelah puasa Intermittent Fasting.',
      },
      {
        menuName: 'Ikan Gurame Bakar Kecap Rempah, Lalapan Segar & Nasi Kongbap',
        calories: 550,
        proteinG: 45,
        carbsG: 48,
        fatG: 17,
        portionGuide: '160g fillet gurame bakar, 100g nasi multigrain kongbap, mentimun, kemangi & sambal tomat rebus',
        ingredients: [
          '160g fillet ikan gurame bakar bumbu ketumbar & bawang putih',
          '100g nasi merah-putih kongbap kaya serat',
          'Lalapan kemangi, selada, timun & tomat ceri',
          'Sambal tomat kukus tanpa minyak goreng',
        ],
        prepTip: 'Panggang ikan dengan teflon anti lengket atau air fryer agar bebas lemak trans.',
      },
    ],
    snackMeals: [
      {
        menuName: 'Greek Yogurt Plain, Potongan Buah Naga Merah & Chia Seed',
        calories: 250,
        proteinG: 18,
        carbsG: 26,
        fatG: 7,
        portionGuide: '120g Greek yogurt tawar, 100g buah naga merah, 1 sdm chia seed',
        ingredients: [
          '120g Greek yogurt tinggi protein rendah gula',
          '100g buah naga merah potong dadu dingin',
          '1 sdm biji chia (chia seeds) kaya omega-3',
        ],
        prepTip: 'Probiotik yogurt dan serat prebiotik buah naga menjaga kesehatan mikrobioma usus di akhir pekan.',
      },
    ],
    closingMeals: [
      {
        menuName: 'Sup Ikan Kakap Kuah Asam Segar, Tahu Sutra & Ubi Rebus',
        calories: 510,
        proteinG: 45,
        carbsG: 42,
        fatG: 14,
        portionGuide: '160g fillet kakap merah, 100g tahu sutra kukus, 90g ubi cilembu/kuning kukus',
        ingredients: [
          '160g fillet ikan kakap merah segar',
          'Kuah asam segar tomat hijau, belimbing wuluh, jahe & kemangi',
          '100g tahu putih sutra potong dadu',
          '90g ubi kukus sebagai sumber karbohidrat lepas lambat malam hari',
        ],
        prepTip: 'Selesaikan makan malam penutup jendela makan sebelum puasa hari Senin dimulai.',
      },
    ],
  },
  // 1 = Senin
  1: {
    dailyTheme: 'Senin Fokus Protein Bersih & Kontrol Insulin Awal Pekan',
    openingMeals: [
      {
        menuName: 'Bowl Dada Ayam Panggang Kunyit, Nasi Merah & Brokoli Alpukat',
        calories: 560,
        proteinG: 46,
        carbsG: 48,
        fatG: 18,
        portionGuide: '150g dada ayam panggang, 100g nasi merah, 100g brokoli kukus, 1/4 buah alpukat',
        ingredients: [
          '150g dada ayam marinasi kunyit, bawang putih & lada hitam',
          '100g nasi merah hangat kaya serat',
          '100g brokoli & wortel kukus renyah',
          '50g irisan alpukat mentega & 1 butir telur rebus',
        ],
        prepTip: 'Makan protein ayam dan brokoli terlebih dahulu saat buka puasa hari Senin untuk menjaga fokus kerja tanpa kantuk.',
      },
      {
        menuName: 'Ayam Bakar Taliwang Diet (Tanpa Minyak), Plecing Kangkung & Nasi Merah',
        calories: 545,
        proteinG: 47,
        carbsG: 45,
        fatG: 16,
        portionGuide: '150g dada ayam bakar, 1 mangkuk plecing kangkung tauge rebus, 100g nasi merah',
        ingredients: [
          '150g dada ayam bakar bumbu cabai merah, bawang & tomat panggang',
          '150g kangkung & tauge rebus segar dengan perasan jeruk limau',
          '100g nasi merah pulen',
        ],
        prepTip: 'Capsaicin alami dari bumbu bakar membantu meningkatkan termogenesis pembakaran kalori di hari Senin.',
      },
    ],
    snackMeals: [
      {
        menuName: 'Edamame Kukus Garam Laut & Pepaya California Segar',
        calories: 280,
        proteinG: 21,
        carbsG: 32,
        fatG: 7,
        portionGuide: '120g edamame kupas kukus + 150g pepaya potong + teh hijau tawar',
        ingredients: [
          '120g kacang edamame kukus hangat',
          '150g potongan pepaya California matang',
          '250ml teh hijau tawar hangat',
        ],
        prepTip: 'Camilan sore tinggi protein nabati menjaga energi stabil hingga jadwal makan malam.',
      },
    ],
    closingMeals: [
      {
        menuName: 'Pepes Ikan Nila Kemangi, Tempe Kukus Rempah & Sayur Bening Bayam',
        calories: 520,
        proteinG: 46,
        carbsG: 41,
        fatG: 15,
        portionGuide: '160g ikan nila pepes daun pisang, 2 potong tempe kukus, 1 mangkuk sayur bayam jagung',
        ingredients: [
          '160g fillet ikan nila kukus bumbu kemangi, serai & tomat',
          '80g tempe kukus bumbu ketumbar bawang',
          '1 mangkuk sayur bening bayam dengan jagung manis pipil',
        ],
        prepTip: 'Protein ikan dan tempe kukus mudah dicerna malam hari sehingga kualitas tidur tetap optimal.',
      },
    ],
  },
  // 2 = Selasa
  2: {
    dailyTheme: 'Selasa Pembakaran Lemak Aktif & Serat Kompleks Nusantara',
    openingMeals: [
      {
        menuName: 'Gado-Gado Diet Saus Kacang Sangrai Tipis, Dada Ayam Rebus & Telur',
        calories: 550,
        proteinG: 43,
        carbsG: 47,
        fatG: 19,
        portionGuide: '120g dada ayam suwir, 1 butir telur rebus, tahu-tempe panggang, sayuran rebus & 2 sdm saus kacang sangrai',
        ingredients: [
          '120g dada ayam rebus suwir & 1 butir telur rebus utuh',
          '80g tahu & tempe panggang air fryer (tanpa digoreng)',
          'Kacang panjang, bayam, tauge, labu siam kukus & timun',
          '2 sdm saus kacang sangrai encer dengan air asam jawa',
        ],
        prepTip: 'Saus kacang yang disangrai tanpa digoreng minyak memberikan lemak tak jenuh sehat yang mengenyangkan.',
      },
      {
        menuName: 'Sate Lilit Ayam-Ikan Panggang Teflon, Lawar Kacang Panjang & Nasi Merah',
        calories: 540,
        proteinG: 45,
        carbsG: 46,
        fatG: 16,
        portionGuide: '5 tusuk sate lilit ayam-ikan panggang, 100g kacang panjang rebus bumbu bali, 100g nasi merah',
        ingredients: [
          '150g cincangan dada ayam & ikan tenggiri bumbu base genep panggang',
          '100g kacang panjang & tauge rebus',
          '100g nasi merah hangat',
        ],
        prepTip: 'Kombinasi protein ayam dan ikan laut memperkaya profil asam amino untuk menjaga massa otot.',
      },
    ],
    snackMeals: [
      {
        menuName: 'Telur Rebus Rempah Lada Hitam & Buah Apel Malang Renyah',
        calories: 245,
        proteinG: 15,
        carbsG: 25,
        fatG: 9,
        portionGuide: '2 butir telur rebus (1 utuh + 1 putih telur) & 1 buah apel Malang beserta kulitnya',
        ingredients: [
          '2 butir telur ayam rebus tabur lada hitam & oregano',
          '1 buah apel Malang cuci bersih potong baji',
        ],
        prepTip: 'Pektin pada kulit apel memperlambat pengosongan lambung sehingga Anda kenyang lebih lama.',
      },
    ],
    closingMeals: [
      {
        menuName: 'Tumis Daging Sapi Tanpa Lemak (Sirloin) Brokoli Bawang Putih & Kentang Kukus',
        calories: 545,
        proteinG: 47,
        carbsG: 40,
        fatG: 18,
        portionGuide: '140g irisan sirloin sapi tanpa lemak, 120g brokoli & jamur kancing, 100g kentang rebus',
        ingredients: [
          '140g daging sapi sirloin iris tipis tumis 1 sdt minyak zaitun',
          '120g kuntum brokoli hijau & jamur champignon',
          '100g kentang rebus kulit bersih tabur peterseli',
        ],
        prepTip: 'Kandungan zat besi dan L-carnitine alami pada daging sapi tanpa lemak mendukung metabolisme energi.',
      },
    ],
  },
  // 3 = Rabu
  3: {
    dailyTheme: 'Rabu Keseimbangan Omega-3 Laut & Energi Pertengahan Minggu',
    openingMeals: [
      {
        menuName: 'Ikan Kembung Panggang Sambal Matah Segar, Sayur Urap Kukus & Nasi Merah',
        calories: 565,
        proteinG: 46,
        carbsG: 47,
        fatG: 19,
        portionGuide: '160g ikan kembung panggang, 1 mangkuk sayur urap kelapa muda kukus, 100g nasi merah',
        ingredients: [
          '160g ikan kembung panggang kaya Omega-3 alami (lebih tinggi dari salmon)',
          'Sambal matah bawang merah, serai & daun jeruk dengan 1 sdt minyak kelapa murni',
          'Sayur urap bayam, kacang panjang & tauge dengan sedikit parutan kelapa kukus',
          '100g nasi merah hangat',
        ],
        prepTip: 'Ikan kembung lokal memiliki kadar EPA & DHA tinggi yang membantu menekan inflamasi dan mempercepat pemulihan otot.',
      },
      {
        menuName: 'Pecel Madiun Diet (Bumbu Kacang Sangrai), Dada Ayam Panggang & Tempe Kukus',
        calories: 550,
        proteinG: 45,
        carbsG: 48,
        fatG: 17,
        portionGuide: '140g dada ayam panggang, 1 potong tempe kukus, sayuran hijau rebus & 90g nasi merah',
        ingredients: [
          '140g dada ayam panggang suwir',
          'Sayur kenikir, bayam, kecipir & tauge rebus',
          '2 sdm bumbu pecel sangrai kencur daun jeruk (seduh air hangat)',
          '90g nasi merah hangat',
        ],
        prepTip: 'Daun kenikir dan kencur kaya antioksidan alami yang menyegarkan pencernaan saat berbuka puasa.',
      },
    ],
    snackMeals: [
      {
        menuName: 'Kacang Almond Panggang Tawar & Buah Jambu Biji Kristal',
        calories: 260,
        proteinG: 12,
        carbsG: 24,
        fatG: 13,
        portionGuide: '20 butir kacang almond panggang tanpa garam + 150g jambu kristal potong',
        ingredients: [
          '25g kacang almond panggang oven tawar',
          '150g jambu biji kristal renyah kaya Vitamin C',
        ],
        prepTip: 'Vitamin C tinggi pada jambu kristal mengoptimalkan penyerapan zat besi dan sintesis kolagen.',
      },
    ],
    closingMeals: [
      {
        menuName: 'Capcay Kuah Ayam Kampung & Udang Segar dengan Kembang Kol',
        calories: 505,
        proteinG: 46,
        carbsG: 36,
        fatG: 14,
        portionGuide: '100g dada ayam + 80g udang kupas, 200g aneka sayur capcay rebus, 80g jagung muda',
        ingredients: [
          '100g irisan dada ayam & 80g udang segar kupas',
          'Kembang kol, sawi hijau, wortel, kapri & jamur kuping',
          'Kuah kaldu bawang putih & jahe tanpa tepung maizena berlebih',
        ],
        prepTip: 'Makan malam rendah indeks glikemik di hari Rabu membantu tubuh lebih cepat masuk ke fase ketosis saat puasa dimulai.',
      },
    ],
  },
  // 4 = Kamis
  4: {
    dailyTheme: 'Kamis Penguatan Massa Otot & Defisit Kalori Terukur',
    openingMeals: [
      {
        menuName: 'Steak Tempe & Dada Ayam Fillet Panggang, Salad Timun Tomat & Ubi Panggang',
        calories: 560,
        proteinG: 48,
        carbsG: 49,
        fatG: 16,
        portionGuide: '140g dada ayam fillet, 80g steak tempe panggang, 110g ubi panggang & salad segar',
        ingredients: [
          '140g dada ayam fillet panggang bumbu rosemary & bawang putih',
          '80g tempe panggang oles kecap manis rendah kalori & lada',
          '110g ubi jalar panggang dengan kulit bersih',
          'Salad irisan timun, tomat, selada & perasan lemon',
        ],
        prepTip: 'Sinergi protein hewani (ayam) dan nabati (tempe) memberikan rasa kenyang panjang selama jendela makan Kamis.',
      },
      {
        menuName: 'Ikan Tuna Asam Padeh Tanpa Minyak, Daun Singkong Rebus & Nasi Merah',
        calories: 545,
        proteinG: 49,
        carbsG: 45,
        fatG: 15,
        portionGuide: '160g potongan tuna segar kuah asam padeh, 100g daun singkong rebus, 100g nasi merah',
        ingredients: [
          '160g daging ikan tuna segar dimasak kuah asam kandis, lengkuas & serai',
          '100g daun singkong & pucuk pepaya rebus empuk',
          '100g nasi merah hangat',
        ],
        prepTip: 'Kuah asam padeh asli Padang tidak menggunakan santan maupun minyak sehingga sangat ramah defisit kalori.',
      },
    ],
    snackMeals: [
      {
        menuName: 'Puding Chia Susu Kedelai Tanpa Gula & Potongan Stroberi/Melon',
        calories: 255,
        proteinG: 17,
        carbsG: 26,
        fatG: 8,
        portionGuide: '200ml susu kedelai tawar tinggi protein + 1,5 sdm chia seed + 100g buah melon/stroberi',
        ingredients: [
          '200ml susu kedelai (soymilk) plain tanpa tambahan gula',
          '1,5 sdm chia seed direndam hingga mengembang',
          '100g potongan melon hijau atau stroberi segar',
        ],
        prepTip: 'Isoflavon kedelai dan serat larut chia menjaga kestabilan gula darah sore hari.',
      },
    ],
    closingMeals: [
      {
        menuName: 'Sup Tahu Telur Puyuh, Dada Ayam Cincang & Sayur Pokcoy Bawang Putih',
        calories: 515,
        proteinG: 45,
        carbsG: 38,
        fatG: 16,
        portionGuide: '120g dada ayam cincang, 4 butir telur puyuh, 100g tahu putih, 150g pokcoy kukus',
        ingredients: [
          '120g dada ayam giling bentuk bola rebus dalam kaldu bening',
          '100g tahu putih lembut & 4 butir telur puyuh rebus',
          '150g sayur pokcoy hijau rebus dengan bawang putih panggang',
        ],
        prepTip: 'Tekstur sup hangat di Kamis malam menenangkan lambung sebelum memasuki fase puasa malam.',
      },
    ],
  },
  // 5 = Jumat
  5: {
    dailyTheme: 'Jumat Detoksifikasi Ringan & Stamina Menjelang Akhir Pekan',
    openingMeals: [
      {
        menuName: 'Ikan Tongkol Suwir Kemangi Pedas (Tumis Air/Minyak Zaitun), Sayur Asem & Nasi Merah',
        calories: 555,
        proteinG: 47,
        carbsG: 48,
        fatG: 16,
        portionGuide: '150g tongkol kukus suwir kemangi, 1 mangkuk sayur asem bening, 100g nasi merah',
        ingredients: [
          '150g ikan tongkol kukus suwir dimasak dengan cabai, tomat, kemangi & 1 sdt minyak zaitun',
          '1 mangkuk sayur asem Jakarta (jagung, labu siam, kacang panjang, melinjo sedikit)',
          '100g nasi merah hangat',
        ],
        prepTip: 'Sayur asem bening menyumbang serat beragam dan asam organik yang membantu metabolisme karbohidrat.',
      },
      {
        menuName: 'Ayam Panggang Bumbu Rujak Tanpa Santan, Tahu Kukus & Nasi Merah',
        calories: 550,
        proteinG: 46,
        carbsG: 47,
        fatG: 17,
        portionGuide: '150g dada ayam panggang bumbu rujak kemiri sedikit, 100g tahu kukus, 100g nasi merah',
        ingredients: [
          '150g dada ayam panggang bumbu tomat, cabai merah & daun jeruk tanpa santan',
          '100g tahu putih kukus & mentimun segar',
          '100g nasi merah hangat',
        ],
        prepTip: 'Gunakan tomat merah matang yang diblender sebagai pengganti santan untuk tekstur bumbu yang kental namun rendah kalori.',
      },
    ],
    snackMeals: [
      {
        menuName: 'Kacang Hijau Rebus Jahe Rendah Gula & 1 Butir Telur Rebus',
        calories: 275,
        proteinG: 19,
        carbsG: 33,
        fatG: 6,
        portionGuide: '1 mangkuk kecil bubur kacang hijau bening jahe (tanpa santan) + 1 butir telur rebus',
        ingredients: [
          '60g kacang hijau rebus dengan irisan jahe geprek & daun pandan (pemanis stevia/sedikit gula aren)',
          '1 butir telur ayam rebus matang',
        ],
        prepTip: 'Kacang hijau kaya folat, magnesium, dan pati resisten yang memberi energi tahan lama di Jumat sore.',
      },
    ],
    closingMeals: [
      {
        menuName: 'Fillet Ikan Dori/Tilapia Kukus Jahe Kecap Asin, Brokoli & Wortel Kukus',
        calories: 495,
        proteinG: 45,
        carbsG: 35,
        fatG: 14,
        portionGuide: '170g fillet ikan putih kukus jahe, 150g brokoli-wortel kukus, 80g kentang rebus',
        ingredients: [
          '170g fillet ikan nila/tilapia kukus dengan irisan jahe muda, daun bawang & 1 sdt minyak wijen',
          '150g brokoli & wortel kukus manis alami',
          '80g kentang baby rebus',
        ],
        prepTip: 'Kukusan ikan jahe di Jumat malam menjaga tubuh bebas retensi air (bloating) saat penimbangan Sabtu pagi.',
      },
    ],
  },
  // 6 = Sabtu
  6: {
    dailyTheme: 'Sabtu Variasi Kuliner Sehat & Keseimbangan Makronutrisi Akhir Pekan',
    openingMeals: [
      {
        menuName: 'Sate Ayam Dada Tanpa Kulit (Bumbu Kecap Jeruk Nipis), Sup Sayur & Lontong Beras Merah',
        calories: 570,
        proteinG: 48,
        carbsG: 50,
        fatG: 16,
        portionGuide: '8 tusuk sate dada ayam murni, irisan bawang merah-cabai-tomat, 120g lontong/nasi merah & sup bening',
        ingredients: [
          '160g dada ayam potong dadu tusuk sate panggang arang/teflon tanpa lemak kulit',
          'Topping irisan bawang merah segar, tomat, cabai rawit & jeruk nipis',
          '120g nasi merah padat atau lontong beras merah',
          '1 mangkuk sup wortel, buncis & seledri',
        ],
        prepTip: 'Memilih sate full dada ayam dengan irisan bawang-tomat dibanding bumbu kacang kental memangkas lebih dari 250 kkal lemak berlebih.',
      },
      {
        menuName: 'Nasi Campur Bali Sehat: Ayam Sisit Bumbu Rempah, Telur Rebus & Sayur Urab',
        calories: 560,
        proteinG: 46,
        carbsG: 49,
        fatG: 17,
        portionGuide: '140g ayam sisit rempah tanpa minyak, 1 telur rebus, sayur urab kukus & 100g nasi merah',
        ingredients: [
          '140g dada ayam suwir bumbu kunyit, serai, daun salam & jeruk limau',
          '1 butir telur ayam rebus',
          '100g sayur urab kacang panjang & bayam',
          '100g nasi merah hangat',
        ],
        prepTip: 'Menu akhir pekan tetap terasa spesial dan kaya rempah Nusantara tanpa mengorbankan progres penurunan berat badan.',
      },
    ],
    snackMeals: [
      {
        menuName: 'Salad Buah Segar Dressing Yogurt Lemon & Taburan Kacang Sangrai',
        calories: 265,
        proteinG: 15,
        carbsG: 29,
        fatG: 9,
        portionGuide: '150g campuran apel, pir, semangka & kiwi dengan 100g Greek yogurt plain + 1 sdm kacang tanah sangrai',
        ingredients: [
          '150g potongan buah apel, pir & kiwi segar',
          '100g Greek yogurt plain dicampur perasan lemon (tanpa mayones/susu kental manis)',
          '1 sdm kacang tanah sangrai tumbuk kasar',
        ],
        prepTip: 'Mengganti mayones dan kental manis dengan Greek yogurt meningkatkan protein camilan hingga 3 kali lipat.',
      },
    ],
    closingMeals: [
      {
        menuName: 'Ikan Salmon / Kembung Panggang Lemon Herb, Asparagus/Buncis & Jagung Manis Rebus',
        calories: 535,
        proteinG: 45,
        carbsG: 39,
        fatG: 18,
        portionGuide: '150g fillet ikan panggang lemon, 120g buncis baby panggang bawang putih, 100g jagung manis pipil rebus',
        ingredients: [
          '150g fillet ikan kembung atau salmon panggang teflon dengan lemon & lada hitam',
          '120g buncis muda tumis air & bawang putih cincang',
          '100g jagung manis rebus utuh',
        ],
        prepTip: 'Lemak sehat Omega-3 pada malam Minggu menjaga sensitivitas hormon leptin agar tidak mudah lapar saat puasa.',
      },
    ],
  },
};

function addMinutesToHm(hm: string, addMinutes: number): string {
  const match = /^([01]?[0-9]|2[0-3]):([0-5][0-9])$/.exec(hm.trim());
  const baseH = match ? Number(match[1]) : 12;
  const baseM = match ? Number(match[2]) : 0;
  const totalMinutes = (((baseH * 60 + baseM + addMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getCalendarDailyDietRecommendation(
  isoDateStr: string,
  fastingProtocol: FastingProtocol,
  eatingWindow: EatingWindowSchedule,
  targetDailyCalories: number = 1650
): DailyCalendarMealSchedule {
  const calInfo = parseIsoDateToCalendarInfo(isoDateStr);
  const dayBucket =
    WEEKLY_CALENDAR_DIET_LIBRARY[calInfo.dayOfWeekIndex] || WEEKLY_CALENDAR_DIET_LIBRARY[1];

  // Use dateNumber parity so even on the same weekday across different weeks, menu variations rotate deterministically by calendar date
  const dateSeed = calInfo.dateNumber + calInfo.yearNumber;
  const openTemplate =
    dayBucket.openingMeals[dateSeed % dayBucket.openingMeals.length];
  const snackTemplate =
    dayBucket.snackMeals[dateSeed % dayBucket.snackMeals.length];
  const closeTemplate =
    dayBucket.closingMeals[dateSeed % dayBucket.closingMeals.length];

  // Dynamically align meal timestamps with the user's automatic eatingWindow
  const openHm = eatingWindow.eatingWindowStartHm;
  const midOffsetMinutes = Math.round((eatingWindow.eatingHours * 60) / 2);
  const snackHm = addMinutesToHm(openHm, midOffsetMinutes);
  const closeHm = addMinutesToHm(eatingWindow.eatingWindowEndHm, -45);

  // Scale calories/macros proportionally if user's targetDailyCalories differs significantly from baseline
  const rawTotalCal =
    openTemplate.calories + snackTemplate.calories + closeTemplate.calories;
  const scaleFactor =
    targetDailyCalories > 900 && rawTotalCal > 0
      ? Math.min(1.35, Math.max(0.75, targetDailyCalories / rawTotalCal))
      : 1;

  const scaleMeal = (
    tpl: Omit<CalendarDailyMealItem, 'mealTiming'>,
    timingLabel: string
  ): CalendarDailyMealItem => ({
    mealTiming: timingLabel,
    menuName: tpl.menuName,
    calories: Math.round(tpl.calories * scaleFactor),
    proteinG: Math.round(tpl.proteinG * scaleFactor),
    carbsG: Math.round(tpl.carbsG * scaleFactor),
    fatG: Math.round(tpl.fatG * scaleFactor),
    portionGuide: tpl.portionGuide,
    ingredients: tpl.ingredients,
    prepTip: tpl.prepTip,
  });

  const meals: CalendarDailyMealItem[] = [
    scaleMeal(
      openTemplate,
      `Buka Puasa Pertama · Hari ${calInfo.dayNameId} (${openHm})`
    ),
    scaleMeal(
      snackTemplate,
      `Camilan Nutrisi Tengah Jendela (${snackHm})`
    ),
    scaleMeal(
      closeTemplate,
      `Makan Malam Penutup Jendela IF ${fastingProtocol} (${closeHm})`
    ),
  ];

  const totalCalories = meals.reduce((acc, m) => acc + m.calories, 0);
  const totalProteinG = meals.reduce((acc, m) => acc + m.proteinG, 0);
  const totalCarbsG = meals.reduce((acc, m) => acc + m.carbsG, 0);
  const totalFatG = meals.reduce((acc, m) => acc + m.fatG, 0);

  return {
    isoDateStr: calInfo.isoDateStr,
    dayNameId: calInfo.dayNameId,
    formattedFullDateId: calInfo.formattedFullDateId,
    dailyTheme: dayBucket.dailyTheme,
    totalCalories,
    totalProteinG,
    totalCarbsG,
    totalFatG,
    meals,
  };
}


