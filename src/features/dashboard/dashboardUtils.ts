import { MedicineItem, MedicineTimeSlot, TrafficLightStatus, HospitalSchedule } from '../../types';

export interface TimeSlotDef {
  slot: MedicineTimeSlot;
  label: string;
  defaultTime: string;
}

export const TIME_SLOTS: TimeSlotDef[] = [
  { slot: 'MORNING', label: '아침', defaultTime: '08:30' },
  { slot: 'LUNCH', label: '점심', defaultTime: '12:30' },
  { slot: 'DINNER', label: '저녁', defaultTime: '18:30' },
  { slot: 'BEDTIME', label: '자기 전', defaultTime: '21:30' },
];

/**
 * 신호등 상태 판정 알고리즘
 * ⚪ 회색 (미도래): 아직 복용 예정 시간이 되지 않은 상태
 * 🔴 빨강 (미복용, 30분 지연): 복용 예정 시간보다 30분 이상 지났는데 단 한 개도 복용하지 않은 상태
 * 🟡 주황 (도래/일부복용): 복용 예정 시간이 도래했으나 미복용 약이 남아있거나 일부만 복용 완료한 상태
 * 🟢 초록 (전체복용): 해당 시간대에 등록된 모든 약을 복용 완료
 * 빈 값 (EMPTY): 등록된 약이 없음
 */
export function calculateSlotTrafficLight(
  slot: MedicineTimeSlot,
  medicines: MedicineItem[],
  currentDate = new Date()
): TrafficLightStatus {
  const slotMeds = medicines.filter((m) => m.timeSlot === slot);
  if (slotMeds.length === 0) return 'EMPTY';

  const takenCount = slotMeds.filter((m) => m.isTaken).length;
  if (takenCount === slotMeds.length) {
    return 'GREEN';
  }
  if (takenCount > 0) {
    return 'ORANGE';
  }

  // 아직 복용한 약이 0개인 경우 -> 시간 초과 여부 체크
  // 명시적 isOverdue 플래그 우선 지원
  if (slotMeds.some((m) => m.isOverdue === true)) {
    return 'RED';
  }
  if (slotMeds.every((m) => m.isOverdue === false)) {
    return 'GRAY';
  }

  // 슬롯별 기본 시간 또는 첫번째 약의 scheduledTime
  const firstScheduled =
    slotMeds[0]?.scheduledTime ||
    (slot === 'MORNING'
      ? '08:30'
      : slot === 'LUNCH'
      ? '12:30'
      : slot === 'DINNER'
      ? '18:30'
      : '21:30');

  const [hours, minutes] = firstScheduled.split(':').map(Number);
  const scheduledDate = new Date(currentDate);
  scheduledDate.setHours(hours, minutes, 0, 0);

  // 30분 초과 시점 (빨강 지연 경고)
  const thirtyMinutesAfter = new Date(scheduledDate.getTime() + 30 * 60 * 1000);

  if (currentDate.getTime() >= thirtyMinutesAfter.getTime()) {
    return 'RED'; // 복용 예정 시간보다 30분 이상 경과 미복용
  }

  // 복용 예정 시간이 도래했으나 아직 30분 미만인 경우
  if (currentDate.getTime() >= scheduledDate.getTime()) {
    return 'ORANGE'; // 복용 예정 시간 도래 및 미복용 대기 상태
  }

  return 'GRAY'; // 아직 시간이 되지 않음
}

export interface WeekDayInfo {
  dayName: string;      // 월, 화, 수, 목, 금, 토
  dayNumber: number;    // 7, 8, 9 ...
  fullDate: string;     // "2026-12-09"
  isToday: boolean;
  isPast: boolean;
  hasSchedule: boolean;
  schedules: HospitalSchedule[];
}

/**
 * 현재 주차의 일~토요일(7일간) 계산
 * - 일요일(Day 0)부터 토요일(Day 6)까지 7일간 반환
 * - 일요일 00:00이 되면 해당 일요일부터 시작하는 새로운 주(일~토)로 자동 전환
 */
export function getCurrentWeekDays(baseDate = new Date()): WeekDayInfo[] {
  // 기준 날짜 (기본: 현재 날짜)
  const current = new Date(baseDate);
  const dayOfWeek = current.getDay(); // 0(일), 1(월), 2(화), 3(수), 4(목), 5(금), 6(토)
  
  // 이번 주 일요일 계산 (일요일 00:00에 새로운 주차 시작)
  const sunday = new Date(current);
  sunday.setDate(current.getDate() - dayOfWeek);

  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
  const weekDays: WeekDayInfo[] = [];

  const todayStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;

  for (let i = 0; i < 7; i++) {
    const d = new Date(sunday);
    d.setDate(sunday.getDate() + i);

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const fullDate = `${year}-${month}-${day}`;

    const isToday = fullDate === todayStr;
    const isPast = fullDate < todayStr;

    weekDays.push({
      dayName: dayNames[i],
      dayNumber: d.getDate(),
      fullDate,
      isToday,
      isPast,
      hasSchedule: false,
      schedules: [],
    });
  }

  return weekDays;
}

export type HospitalDashboardStateType =
  | 'HAS_WEEKLY_SCHEDULE'             // 이번 주 일정 있음
  | 'WEEKLY_SCHEDULE_COMPLETED'       // 이번 주 일정 완료 (캘린더에 과거 일정 있음)
  | 'NO_WEEKLY_SCHEDULE_HAS_FUTURE'   // 이번 주는 없으나(캘린더 빈칸) 가까운 미래에 있음
  | 'NO_SCHEDULE_AT_ALL';             // 등록된 일정 전혀 없음

export interface HospitalDashboardAnalysis {
  stateType: HospitalDashboardStateType;
  weekDays: WeekDayInfo[];
  weeklySchedules: HospitalSchedule[]; // 이번 주 전체 일정 (달력 표시용)
  upcomingWeeklySchedules: HospitalSchedule[]; // 이번 주 오늘 이후 남은 예정 일정 (달력 밑 안내용)
  todaySchedules: HospitalSchedule[];
  closestFutureSchedule: HospitalSchedule | null;
  summaryText: string;
  subTextList?: string[];
}

/**
 * 날짜 문자열 정규화 헬퍼: 'YYYY/MM/DD' 또는 'YYYY.MM.DD' -> 'YYYY-MM-DD'
 */
export function normalizeDateStr(rawDate?: string | null): string {
  if (!rawDate) return '';
  const cleaned = rawDate.trim().replace(/[./]/g, '-');
  const parts = cleaned.split('-');
  if (parts.length === 3) {
    const y = parts[0].padStart(4, '20');
    const m = parts[1].padStart(2, '0');
    const d = parts[2].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return cleaned;
}

/**
 * 병원 일정 대시보드 상태 및 안내 문구 분석
 */
export function analyzeHospitalDashboard(
  hospitals: HospitalSchedule[],
  baseDate = new Date()
): HospitalDashboardAnalysis {
  const weekDays = getCurrentWeekDays(baseDate);
  const weekDateSet = new Set(weekDays.map((w) => w.fullDate));
  const todayStr = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}`;

  const normalizedHospitals = hospitals.map((h) => ({
    ...h,
    date: normalizeDateStr(h.date),
  }));

  // 이번 주 스케줄 매핑 (달력 표시용)
  const weeklySchedules: HospitalSchedule[] = [];
  const todaySchedules: HospitalSchedule[] = [];

  normalizedHospitals.forEach((h) => {
    if (weekDateSet.has(h.date)) {
      weeklySchedules.push(h);
      const targetDay = weekDays.find((w) => w.fullDate === h.date);
      if (targetDay) {
        targetDay.hasSchedule = true;
        targetDay.schedules.push(h);
      }
    }
    if (h.date === todayStr) {
      todaySchedules.push(h);
    }
  });

  // 이번 주 남은 예정 일정 (오늘 포함 이후: date >= todayStr)
  // 어제 등 지나간 요일의 일정은 달력 밑 안내 텍스트에서 제외
  const upcomingWeeklySchedules = weeklySchedules
    .filter((h) => h.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  // 오늘 이후 미래 일정 전체 중 가장 가까운 것 찾기 (과거 일정은 절대 미래 일정에 포함하지 않음)
  const futureSchedules = normalizedHospitals
    .filter((h) => h.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  const closestFutureSchedule = futureSchedules.length > 0 ? futureSchedules[0] : null;

  // 전체 데이터 유무 확인
  if (normalizedHospitals.length === 0) {
    return {
      stateType: 'NO_SCHEDULE_AT_ALL',
      weekDays,
      weeklySchedules: [],
      upcomingWeeklySchedules: [],
      todaySchedules: [],
      closestFutureSchedule: null,
      summaryText: '아직 등록된 일정이 없어요',
    };
  }

  // 1) 이번 주 남은 예정 일정이 있는 경우 (오늘 포함)
  if (upcomingWeeklySchedules.length > 0) {
    return {
      stateType: 'HAS_WEEKLY_SCHEDULE',
      weekDays,
      weeklySchedules,
      upcomingWeeklySchedules,
      todaySchedules,
      closestFutureSchedule,
      summaryText: '',
    };
  }

  // 2) 이번 주 일정은 끝났는데 이번 주가 아직 지나지 않았을 경우 (캘린더에 일정 표식 있음 - 슬라이드 3)
  if (weeklySchedules.length > 0) {
    return {
      stateType: 'WEEKLY_SCHEDULE_COMPLETED',
      weekDays,
      weeklySchedules,
      upcomingWeeklySchedules: [],
      todaySchedules: [],
      closestFutureSchedule,
      summaryText: '이번주 일정을 모두 마쳤어요👏🏻',
    };
  }

  // 3) 이번 주 일정이 애초에 전혀 없고(캘린더 빈칸), 미래 일정이 있는 경우
  if (closestFutureSchedule) {
    return {
      stateType: 'NO_WEEKLY_SCHEDULE_HAS_FUTURE',
      weekDays,
      weeklySchedules: [],
      upcomingWeeklySchedules: [],
      todaySchedules: [],
      closestFutureSchedule,
      summaryText: '이번주는 일정이 없어요😊',
    };
  }

  // 4) 미래 예정 일정이 전혀 없음 (과거 일정만 있거나 등록된 일정이 없음)
  return {
    stateType: 'NO_SCHEDULE_AT_ALL',
    weekDays,
    weeklySchedules,
    upcomingWeeklySchedules: [],
    todaySchedules: [],
    closestFutureSchedule: null,
    summaryText: '아직 등록된 일정이 없어요',
  };
}
