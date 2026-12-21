import { MedicineItem, MedicineTimeSlot } from '../../types';

export type ComplianceLevel = 'FULL' | 'PARTIAL' | 'NONE' | 'NO_DATA';

export interface SlotComplianceInfo {
  slot: MedicineTimeSlot;
  label: string;
  defaultTime: string;
  total: number;
  taken: number;
  isTaken: boolean;
  hasMeds: boolean;
  medicines: { name: string; isTaken: boolean }[];
}

export interface DayHeatmapData {
  dateStr: string; // "YYYY-MM-DD"
  year: number;
  month: number; // 1~12
  dayNumber: number; // 1~31
  isCurrentMonth: boolean;
  isFuture: boolean;
  totalScheduled: number;
  takenCount: number;
  rate: number; // 0.0 ~ 1.0
  level: ComplianceLevel;
  slots: Record<MedicineTimeSlot, SlotComplianceInfo>;
}

export interface MonthHeatmapSummary {
  year: number;
  month: number; // 1~12
  daysWithData: number; // 약 드실 날 수 (오늘까지 중 먹어야 할 약이 1개 이상 있던 날)
  fullDays: number; // 다 챙겨 드신 일수 (FULL)
  days: DayHeatmapData[];
}

export const TIME_SLOT_DEFS: { slot: MedicineTimeSlot; label: string; defaultTime: string }[] = [
  { slot: 'MORNING', label: '아침', defaultTime: '08:30' },
  { slot: 'LUNCH', label: '점심', defaultTime: '12:30' },
  { slot: 'DINNER', label: '저녁', defaultTime: '18:30' },
  { slot: 'BEDTIME', label: '자기 전', defaultTime: '21:30' },
];

/**
 * 약의 생성일(등록일)을 안전하게 파싱합니다.
 * 1) id 안의 타임스탬프 (예: med_1734238500000_xxx)
 * 2) createdAt ISO 문자열
 * 3) 파싱 실패 시 fallback (오래된 날짜로 간주하여 누락 방지)
 */
export function getMedicineCreatedAt(med: MedicineItem): Date {
  // 1순위: createdAt ISO 문자열 (명시적인 등록일자 최우선)
  if (med.createdAt && typeof med.createdAt === 'string') {
    const d = new Date(med.createdAt);
    if (!isNaN(d.getTime())) {
      return d;
    }
  }

  // 2순위: id 내 타임스탬프 (ms 단위: 13자리 이상)
  if (med.id && typeof med.id === 'string') {
    const match = med.id.match(/^med_(\d{10,15})/);
    if (match && match[1]) {
      const ts = parseInt(match[1], 10);
      if (!isNaN(ts) && ts > 0) {
        return new Date(ts);
      }
    }
  }

  return new Date(0);
}

/**
 * 특정 날짜("YYYY-MM-DD")에 특정 약이 복약 대상(등록 완료 상태)이었는지 확인
 */
export function isMedicineRegisteredByDate(med: MedicineItem, targetDateStr: string): boolean {
  try {
    const created = getMedicineCreatedAt(med);
    const cYear = created.getFullYear();
    const cMonth = String(created.getMonth() + 1).padStart(2, '0');
    const cDay = String(created.getDate()).padStart(2, '0');
    const createdDateStr = `${cYear}-${cMonth}-${cDay}`;
    return createdDateStr <= targetDateStr;
  } catch {
    return true; // 에러 발생 시 방어적으로 포함
  }
}

/**
 * 특정 날짜("YYYY-MM-DD")에 특정 약을 복용했는지 여부 판정 (당일 24:00 기준 마감 정산)
 * - 오늘 날짜: store의 실시간 med.isTaken 값 및 오늘 날짜 복약 이력을 24:00 마감 기준으로 실시간 반영
 * - 과거 날짜: 해당 날짜 24:00 시점에 기록된 med.history 로그에서 isTaken === true 기록 확인
 */
export function isMedicineTakenOnDate(
  med: MedicineItem,
  targetDateStr: string,
  todayStr: string
): boolean {
  if (targetDateStr === todayStr) {
    // 오늘 날짜의 경우 실시간 isTaken 값 또는 history 내 오늘자 복약 성공 기록 체크
    if (med.isTaken === true) return true;
    if (med.history && Array.isArray(med.history)) {
      const parts = targetDateStr.split('-');
      const targetMmDd1 = parts.length === 3 ? `${parts[1]}/${parts[2]}` : '';
      return med.history.some(
        (h) => h && h.isTaken === true && (h.date === targetDateStr || (targetMmDd1 && h.date.endsWith(targetMmDd1)))
      );
    }
    return false;
  }

  if (!med.history || !Array.isArray(med.history) || med.history.length === 0) {
    return false;
  }

  const parts = targetDateStr.split('-');
  if (parts.length !== 3) return false;
  const targetMmDd1 = `${parts[1]}/${parts[2]}`; // "12/05"
  const targetMmDd2 = `${Number(parts[1])}/${Number(parts[2])}`; // "12/5"

  return med.history.some((h) => {
    if (!h || !h.date || h.isTaken !== true) return false;
    const cleanDate = h.date.trim();
    return (
      cleanDate === targetDateStr ||
      cleanDate === targetMmDd1 ||
      cleanDate === targetMmDd2 ||
      cleanDate.endsWith(targetMmDd1)
    );
  });
}

/**
 * [당일 24:00 기준 복약 결과 정산 및 판정 로직]
 * - 하루 동안(00:00 ~ 24:00) 복용 대상인 약들에 대해 24:00 마감 시점까지의 복약 여부를 종합 체크하여 결과를 반영합니다.
 * - FULL (다 먹었어요): 복용 대상 약을 모두 복용 완료 (rate === 1.0)
 * - PARTIAL (일부 먹었어요): 복용 대상 약 중 일부만 복용 완료 (0 < rate < 1.0)
 * - NONE (안 먹었어요): 복용 대상 약을 하나도 복용하지 않음 (rate === 0.0)
 */
export function evaluateDailyComplianceAtMidnight(
  scheduledMeds: MedicineItem[],
  dateStr: string,
  todayStr: string,
  isFuture: boolean
): {
  totalScheduled: number;
  takenCount: number;
  rate: number;
  level: ComplianceLevel;
} {
  if (isFuture) {
    return { totalScheduled: 0, takenCount: 0, rate: 0, level: 'NO_DATA' };
  }

  const totalScheduled = scheduledMeds.length;
  if (totalScheduled === 0) {
    return { totalScheduled: 0, takenCount: 0, rate: 0, level: 'NO_DATA' };
  }

  let takenCount = 0;
  scheduledMeds.forEach((m) => {
    if (isMedicineTakenOnDate(m, dateStr, todayStr)) {
      takenCount += 1;
    }
  });

  const rate = totalScheduled > 0 ? takenCount / totalScheduled : 0;

  let level: ComplianceLevel = 'NONE';
  if (rate === 1) {
    level = 'FULL'; // 다 먹었어요
  } else if (rate > 0) {
    level = 'PARTIAL'; // 일부 먹었어요
  } else {
    level = 'NONE'; // 안 먹었어요
  }

  return { totalScheduled, takenCount, rate, level };
}

/**
 * 특정 날짜에 대한 4개 시간대(아침, 점심, 저녁, 자기 전) 상세 복용 정보 계산
 */
export function calculateSlotsForDate(
  dateStr: string,
  scheduledMeds: MedicineItem[],
  todayStr: string
): Record<MedicineTimeSlot, SlotComplianceInfo> {
  const result: Record<MedicineTimeSlot, SlotComplianceInfo> = {
    MORNING: {
      slot: 'MORNING',
      label: '아침',
      defaultTime: '08:30',
      total: 0,
      taken: 0,
      isTaken: false,
      hasMeds: false,
      medicines: [],
    },
    LUNCH: {
      slot: 'LUNCH',
      label: '점심',
      defaultTime: '12:30',
      total: 0,
      taken: 0,
      isTaken: false,
      hasMeds: false,
      medicines: [],
    },
    DINNER: {
      slot: 'DINNER',
      label: '저녁',
      defaultTime: '18:30',
      total: 0,
      taken: 0,
      isTaken: false,
      hasMeds: false,
      medicines: [],
    },
    BEDTIME: {
      slot: 'BEDTIME',
      label: '자기 전',
      defaultTime: '21:30',
      total: 0,
      taken: 0,
      isTaken: false,
      hasMeds: false,
      medicines: [],
    },
  };

  TIME_SLOT_DEFS.forEach(({ slot }) => {
    const slotMeds = scheduledMeds.filter((m) => m.timeSlot === slot);
    const total = slotMeds.length;
    if (total === 0) {
      result[slot].hasMeds = false;
      result[slot].isTaken = false;
      return;
    }

    result[slot].hasMeds = true;
    result[slot].total = total;

    let takenCount = 0;
    const medList: { name: string; isTaken: boolean }[] = [];

    slotMeds.forEach((m) => {
      const taken = isMedicineTakenOnDate(m, dateStr, todayStr);
      if (taken) takenCount += 1;
      medList.push({ name: m.name, isTaken: taken });
    });

    result[slot].taken = takenCount;
    result[slot].medicines = medList;
    result[slot].isTaken = takenCount === total;
  });

  return result;
}

/**
 * 다음 목표 성취도(targetPercent: 90, 60, 50)에 도달하기 위해 앞으로 연속으로 다 챙겨야 하는 최소 일수 N 계산
 */
export function calculateDaysToNextLevel(
  fullDays: number,
  scheduledDays: number,
  targetPercent: number
): number | null {
  for (let k = 1; k <= 31; k++) {
    const rate = Math.round(((fullDays + k) / (scheduledDays + k)) * 100);
    if (rate >= targetPercent) {
      return k;
    }
  }
  return null;
}

/**
 * 특정 연·월에 대한 전체 달력(7열, 일요일 시작) 히트맵 데이터 및 통계 요약 계산 (순수 함수)
 */
export function calculateMonthHeatmap(
  year: number,
  month: number, // 1~12
  medicines: MedicineItem[],
  baseDate = new Date()
): MonthHeatmapSummary {
  const today = new Date(baseDate);
  const tYear = today.getFullYear();
  const tMonth = String(today.getMonth() + 1).padStart(2, '0');
  const tDay = String(today.getDate()).padStart(2, '0');
  const todayStr = `${tYear}-${tMonth}-${tDay}`;

  // 해당 월의 1일 및 마지막 날 계산
  const firstDayOfMonth = new Date(year, month - 1, 1);
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0(일) ~ 6(토)
  const lastDateOfMonth = new Date(year, month, 0).getDate(); // 28, 29, 30, 31

  // 달력 그리드 시작 일자 (이전 달 날짜 채우기)
  const calendarStartDate = new Date(year, month - 1, 1 - startDayOfWeek);

  // 총 칸 수 계산: 마지막 주 토요일까지
  const totalDaysNeeded = Math.ceil((startDayOfWeek + lastDateOfMonth) / 7) * 7;

  const days: DayHeatmapData[] = [];
  let daysWithData = 0;
  let fullDays = 0;

  for (let i = 0; i < totalDaysNeeded; i++) {
    const curDate = new Date(calendarStartDate);
    curDate.setDate(calendarStartDate.getDate() + i);

    const cYear = curDate.getFullYear();
    const cMonth = curDate.getMonth() + 1;
    const cDayNumber = curDate.getDate();
    const dateStr = `${cYear}-${String(cMonth).padStart(2, '0')}-${String(cDayNumber).padStart(2, '0')}`;

    const isCurrentMonth = cYear === year && cMonth === month;
    const isFuture = dateStr > todayStr;

    // 해당 날짜에 복용 대상인 약 필터링
    const scheduledMeds = isFuture
      ? []
      : medicines.filter((m) => isMedicineRegisteredByDate(m, dateStr));

    // 당일 24:00 기준 일일 복약 정산 및 상태 평가 (다 먹었어요 / 일부 먹었어요 / 안 먹었어요)
    const { totalScheduled, takenCount, rate, level } = evaluateDailyComplianceAtMidnight(
      scheduledMeds,
      dateStr,
      todayStr,
      isFuture
    );

    const slots = calculateSlotsForDate(dateStr, scheduledMeds, todayStr);

    // 이번 달에 속하고 약 드실 날(복약 일정이 있던 날)인 경우 통계 누적
    if (isCurrentMonth && !isFuture && totalScheduled > 0) {
      daysWithData += 1;
      if (level === 'FULL') {
        fullDays += 1;
      }
    }

    days.push({
      dateStr,
      year: cYear,
      month: cMonth,
      dayNumber: cDayNumber,
      isCurrentMonth,
      isFuture,
      totalScheduled,
      takenCount,
      rate,
      level,
      slots,
    });
  }

  return {
    year,
    month,
    daysWithData,
    fullDays,
    days,
  };
}
