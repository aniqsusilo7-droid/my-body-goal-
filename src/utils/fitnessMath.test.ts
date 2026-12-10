import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBmi,
  classifyBmi,
  calculateIdealWeightRange,
  calculateGoalProgress,
  formatDurationHms,
  evaluateFastingStatus,
  validateWeightInput,
  validateProfileGoalsInput,
  sortWeightLogsChronologically,
  getPersonalizedMotivation,
  computeEatingWindowSchedule,
  computeScheduleFromCustomStartHm,
  formatLiveCalendarClock,
  shiftIsoDateByDays,
  getCalendarDailyDietRecommendation,
} from './fitnessMath';

test('calculateBmi and classifyBmi compute accurate BMI and category', () => {
  const bmi = calculateBmi(72, 170);
  assert.equal(bmi, 24.9);
  assert.equal(classifyBmi(bmi).status, 'ideal');

  const overweightBmi = calculateBmi(78, 170);
  assert.equal(overweightBmi, 27);
  assert.equal(classifyBmi(overweightBmi).status, 'overweight');
});

test('calculateIdealWeightRange returns realistic min, max, and recommended weight', () => {
  const range = calculateIdealWeightRange(170);
  assert.equal(range.minKg, 53.5);
  assert.equal(range.maxKg, 72);
  assert.equal(range.recommendedKg, 62.7);
});

test('calculateGoalProgress tracks weight loss and weight gain percentages accurately', () => {
  const loss = calculateGoalProgress(80, 74, 68);
  assert.equal(loss.direction, 'lose');
  assert.equal(loss.totalDeltaKg, 12);
  assert.equal(loss.achievedDeltaKg, 6);
  assert.equal(loss.remainingKg, 6);
  assert.equal(loss.progressPercent, 50);

  const gain = calculateGoalProgress(50, 53, 56);
  assert.equal(gain.direction, 'gain');
  assert.equal(gain.progressPercent, 50);
});

test('formatDurationHms formats milliseconds into HH:MM:SS tabular string', () => {
  assert.equal(formatDurationHms(16 * 3600 * 1000), '16:00:00');
  assert.equal(formatDurationHms((2 * 3600 + 15 * 60 + 9) * 1000), '02:15:09');
  assert.equal(formatDurationHms(-500), '00:00:00');
});

test('evaluateFastingStatus computes countdown, metabolic phase, and completion state', () => {
  const start = 1_700_000_000_000;
  const target = start + 16 * 3600 * 1000;
  const mid = start + 13 * 3600 * 1000;

  const midStatus = evaluateFastingStatus('16:8', true, start, target, mid);
  assert.equal(midStatus.isActive, true);
  assert.equal(midStatus.isCompleted, false);
  assert.equal(midStatus.formattedRemaining, '03:00:00');
  assert.equal(midStatus.progressPercent, 81.3);
  assert.match(midStatus.metabolicStage, /Ketosis/);

  const doneStatus = evaluateFastingStatus('16:8', true, start, target, target + 5000);
  assert.equal(doneStatus.isCompleted, true);
  assert.equal(doneStatus.formattedRemaining, '00:00:00');
  assert.equal(doneStatus.progressPercent, 100);
});

test('validateWeightInput rejects invalid numbers and formats', () => {
  assert.equal(validateWeightInput('', '2026-12-09', '').valid, false);
  assert.equal(validateWeightInput('12', '2026-12-09', '').valid, false);
  assert.equal(validateWeightInput('68.45', '2026-12-09', 'Pagi hari').valid, true);
  assert.equal(validateWeightInput('68.45', '2026-12-09', 'Pagi hari').weightKg, 68.5);
});

test('sortWeightLogsChronologically orders entries by YYYY-MM-DD ascending', () => {
  const sorted = sortWeightLogsChronologically([
    { id: '2', dateStr: '2026-12-09', weightKg: 71.2, note: '' },
    { id: '1', dateStr: '2026-12-01', weightKg: 72.5, note: '' },
  ]);
  assert.equal(sorted[0].id, '1');
  assert.equal(sorted[1].id, '2');
});

test('getPersonalizedMotivation returns live fasting encouragement and rotates quotes', () => {
  const start = 1_700_000_000_000;
  const target = start + 16 * 3600 * 1000;
  const mid = start + 10 * 3600 * 1000;
  const status = evaluateFastingStatus('16:8', true, start, target, mid);

  const mot0 = getPersonalizedMotivation(45, status, 0);
  const mot1 = getPersonalizedMotivation(45, status, 1);

  assert.notEqual(mot0.activeCard.id, mot1.activeCard.id);
  assert.match(mot0.dynamicMilestoneMessage, /sedang berlangsung/);
});

test('validateProfileGoalsInput supports dot and comma decimals and rejects out-of-range values', () => {
  const ok = validateProfileGoalsInput('172', '76,4', '65.5');
  assert.equal(ok.valid, true);
  assert.equal(ok.heightCm, 172);
  assert.equal(ok.startWeightKg, 76.4);
  assert.equal(ok.targetWeightKg, 65.5);

  const badHeight = validateProfileGoalsInput('15', '75', '65');
  assert.equal(badHeight.valid, false);
});

test('computeScheduleFromCustomStartHm and computeEatingWindowSchedule automatically adjust eating window based on start time and protocol', () => {
  // Reference time: 2026-12-09 10:00 local time
  const refDate = new Date(2026, 11, 9, 10, 0, 0, 0);
  const sched168 = computeScheduleFromCustomStartHm('20:00', '16:8', refDate.getTime());

  assert.equal(sched168.eatingWindow.fastStartTimeHm, '20:00');
  assert.equal(sched168.eatingWindow.fastEndTimeHm, '12:00');
  assert.equal(sched168.eatingWindow.eatingWindowStartHm, '12:00');
  assert.equal(sched168.eatingWindow.eatingWindowEndHm, '20:00');
  assert.equal(sched168.eatingWindow.fastingHours, 16);
  assert.equal(sched168.eatingWindow.eatingHours, 8);

  const sched186 = computeEatingWindowSchedule('18:6', sched168.startEpochMs);
  assert.equal(sched186.fastStartTimeHm, '20:00');
  assert.equal(sched186.eatingWindowStartHm, '14:00');
  assert.equal(sched186.eatingWindowEndHm, '20:00');
});

test('formatLiveCalendarClock and getCalendarDailyDietRecommendation return accurate Indonesian day, date, clock, and distinct daily diet menus', () => {
  const wedDate = new Date(2026, 11, 9, 14, 30, 15, 0);
  const clockInfo = formatLiveCalendarClock(wedDate.getTime());
  assert.equal(clockInfo.dayNameId, 'Rabu');
  assert.equal(clockInfo.formattedFullDateId, 'Rabu, 9 Desember 2026');
  assert.equal(clockInfo.formattedTimeHms, '14:30:15');
  assert.equal(clockInfo.isoDateStr, '2026-12-09');

  const nextDayStr = shiftIsoDateByDays('2026-12-09', 1);
  assert.equal(nextDayStr, '2026-12-10');

  const eatingWin = computeEatingWindowSchedule('16:8', new Date(2026, 11, 8, 20, 0, 0).getTime());
  const wedMenu = getCalendarDailyDietRecommendation('2026-12-09', '16:8', eatingWin, 1650);
  const thuMenu = getCalendarDailyDietRecommendation('2026-12-10', '16:8', eatingWin, 1650);

  assert.equal(wedMenu.dayNameId, 'Rabu');
  assert.equal(thuMenu.dayNameId, 'Kamis');
  assert.notEqual(wedMenu.meals[0].menuName, thuMenu.meals[0].menuName);
  assert.equal(wedMenu.meals.length, 3);
});



