import React, { useState, useMemo, useEffect } from 'react';
import { HospitalSchedule, CalendarType, SeniorStatus } from '../../types';
import { useDajeongStore } from '../../store/dajeongStore';
import { useActiveSenior } from '../../context/ActiveSeniorContext';
import { ChevronDown, ChevronLeft, ChevronRight, X, CheckCircle2, Clock } from 'lucide-react';
import { TopGnb } from '../../components/common/TopGnb';
import { calendarService, CalendarMedicationCheck } from '../../services/calendarService';
import { storageService } from '../../services/storageService';

interface HospitalDetailScreenProps {
  onBackToHome: () => void;
  onOpenRegisterHospital: () => void;
}

type HospitalMainTab = 'UPCOMING' | 'PAST';

export interface BirthdayEvent {
  targetId: string;
  name: string;
  isSelf: boolean;
  relationLabel: string;
  calendarType: CalendarType;
  label: string;
  congratulationTitle: string;
  congratulationMessage: string;
}

export interface BirthdayTarget {
  id: string;
  name: string;
  birthDate?: string;
  calendarType: CalendarType;
  isSelf: boolean;
  relationLabel: string;
}

interface MonthCalendarDay {
  dateStr: string;       // "2026-12-10"
  dayNumber: number;     // 10
  dayOfWeek: number;     // 1(월) ~ 6(토)
  isCurrentMonth: boolean;
  isToday: boolean;
  isHoliday: boolean;    // 12/25 등
  hasSchedule: boolean;
  schedules: HospitalSchedule[];
  isBirthday?: boolean;
  birthdayLabel?: string;
  birthdays?: BirthdayEvent[];
  medications?: CalendarMedicationCheck[];
  hasMedicineSchedule?: boolean;
  isAllMedsTaken?: boolean;
}

/**
 * 한국식 음력 변환 헬퍼 (Intl.DateTimeFormat ko-KR-u-ca-chinese 기반)
 */
function getKoreanLunarMonthDay(date: Date): { month: number; day: number } {
  try {
    const formatter = new Intl.DateTimeFormat('ko-KR-u-ca-chinese', {
      month: 'numeric',
      day: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    let month = 0;
    let day = 0;
    for (const p of parts) {
      if (p.type === 'month') month = parseInt(p.value, 10);
      if (p.type === 'day') day = parseInt(p.value, 10);
    }
    return { month, day };
  } catch {
    return { month: date.getMonth() + 1, day: date.getDate() };
  }
}

/**
 * 특정 날짜가 생일인지 판별 (양력 / 한국식 음력 대응)
 */
function checkIsBirthday(
  date: Date,
  birthDateStr?: string,
  calendarType: CalendarType = 'SOLAR'
): { isBirthday: boolean; label?: string } {
  if (!birthDateStr) return { isBirthday: false };

  const clean = birthDateStr.replace(/\D/g, '');
  if (clean.length < 8) return { isBirthday: false };

  const targetMonth = parseInt(clean.slice(4, 6), 10);
  const targetDay = parseInt(clean.slice(6, 8), 10);

  if (calendarType === 'LUNAR') {
    const lunar = getKoreanLunarMonthDay(date);
    if (lunar.month === targetMonth && lunar.day === targetDay) {
      return {
        isBirthday: true,
        label: `음력 ${targetMonth}월 ${targetDay}일`,
      };
    }
  } else {
    const curMonth = date.getMonth() + 1;
    const curDay = date.getDate();
    if (curMonth === targetMonth && curDay === targetDay) {
      return {
        isBirthday: true,
        label: `양력 ${targetMonth}월 ${targetDay}일`,
      };
    }
  }

  return { isBirthday: false };
}

/**
 * 병원 일정 D-Day 계산 헬퍼
 */
function calcHospitalDDay(
  targetDateStr: string,
  todayStr: string
): { label: string; isToday: boolean; isPast: boolean } {
  try {
    const normTarget = normalizeDateStr(targetDateStr);
    const normToday = normalizeDateStr(todayStr);
    if (normTarget === normToday) {
      return { label: 'D-Day (오늘)', isToday: true, isPast: false };
    }
    const [y, m, d] = normTarget.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    const [ty, tm, td] = normToday.split('-').map(Number);
    const today = new Date(ty, tm - 1, td);
    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return { label: 'D-Day (오늘)', isToday: true, isPast: false };
    if (diffDays > 0) return { label: `D-${diffDays}`, isToday: false, isPast: false };
    return { label: '방문 완료', isToday: false, isPast: true };
  } catch {
    return { label: 'D-Day', isToday: false, isPast: false };
  }
}

/**
 * 날짜별 매핑된 모든 생일 대상(자녀 본인 + 매핑된 시니어 전체)의 생일 일치 여부 판별
 */
function findBirthdaysForDate(date: Date, targets: BirthdayTarget[]): BirthdayEvent[] {
  const events: BirthdayEvent[] = [];

  for (const target of targets) {
    if (!target.birthDate) continue;
    const result = checkIsBirthday(date, target.birthDate, target.calendarType);
    if (result.isBirthday) {
      events.push({
        targetId: target.id,
        name: target.name,
        isSelf: target.isSelf,
        relationLabel: target.relationLabel,
        calendarType: target.calendarType,
        label: result.label || (target.calendarType === 'LUNAR' ? '음력 생일' : '양력 생일'),
        congratulationTitle: target.isSelf
          ? `${target.name}님 생일 축하해요! 🎉`
          : `${target.name}님 생신 축하드려요! 🎉`,
        congratulationMessage: '건강하고 행복한 하루 보내세요♥️',
      });
    }
  }

  return events;
}

/**
 * 자녀 본인 정보 및 매핑된 시니어 전체 목록을 수집하여 BirthdayTarget 목록 생성
 */
function getBirthdayTargets(
  _senior: SeniorStatus | null,
  _seniors: SeniorStatus[]
): BirthdayTarget[] {
  // 사용자의 요청: 병원 상세 정보에 등록된 모든 생일 샘플 데이터 싹 다 제거 (표시하지 않음)
  return [];
}

/**
 * 24시간제 시각 문자열(HH:mm)을 한국어 12시간제 형식("오전 9:30", "오후 3:00")으로 변환
 */
function formatTimeKorean(time?: string | null): string {
  if (!time) return '';
  const trimmed = time.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return trimmed;
  const hour = parseInt(match[1], 10);
  const min = match[2];
  const period = hour < 12 ? '오전' : '오후';
  const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${period} ${displayHour}:${min}`;
}

/**
 * 날짜 및 시간 포맷터: YYYY/MM/DD (요일) 오전/오후 H:mm
 */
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
 * 날짜 및 요일, 시간 포맷팅 헬퍼 (예: 2026/12/21 (월) 오전 10:30)
 */
const formatDateTimeWithDay = (dateStr: string, timeStr?: string) => {
  const norm = normalizeDateStr(dateStr);
  const [y, m, d] = norm.split('-').map(Number);
  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  const dayOfWeek = dayNames[dateObj.getDay()] || '일';
  const displayTime = timeStr && timeStr.trim() !== '' ? formatTimeKorean(timeStr.trim()) : '시간 미정';
  return `${y}/${String(m || 1).padStart(2, '0')}/${String(d || 1).padStart(2, '0')} (${dayOfWeek}) ${displayTime}`;
};

/**
 * 일요일~토요일(7열) 월 달력 데이터 생성 헬퍼
 * - 일요일부터 토요일까지 7열 전체 일정을 포함
 * - 한국식 달력(양력/음력) 기반 매핑된 시니어 + 자녀(본인) 생일(🎂) 동시 자동 연동
 */
function generateMonthCalendar(
  year: number,
  month: number, // 0-based: 0~11
  hospitals: HospitalSchedule[],
  baseToday = new Date(),
  birthdayTargets: BirthdayTarget[] = [],
  calendarStorage: Record<string, any> = {}
): MonthCalendarDay[] {
  const todayStr = `${baseToday.getFullYear()}-${String(baseToday.getMonth() + 1).padStart(2, '0')}-${String(baseToday.getDate()).padStart(2, '0')}`;

  const scheduleMap = new Map<string, HospitalSchedule[]>();
  hospitals.forEach((h) => {
    const norm = normalizeDateStr(h.date);
    const list = scheduleMap.get(norm) || [];
    list.push({ ...h, date: norm });
    scheduleMap.set(norm, list);
  });

  const firstDate = new Date(year, month, 1);
  const lastDate = new Date(year, month + 1, 0);
  const daysInMonth = lastDate.getDate();

  const days: MonthCalendarDay[] = [];

  // 1일의 요일 (0: 일, 1: 월, 2: 화, 3: 수, 4: 목, 5: 금, 6: 토)
  // 일요일 시작 7열(0열~6열) 그리드: 이전 달에서 채워야 할 일수 = firstDayOfWeek
  const firstDayOfWeek = firstDate.getDay();
  const leadingDaysCount = firstDayOfWeek;

  if (leadingDaysCount > 0) {
    const prevMonthLastDate = new Date(year, month, 0);
    const prevYear = prevMonthLastDate.getFullYear();
    const prevMonth = prevMonthLastDate.getMonth();
    const prevLastDay = prevMonthLastDate.getDate();

    const leadingItems: MonthCalendarDay[] = [];
    for (let i = leadingDaysCount - 1; i >= 0; i--) {
      const curDay = prevLastDay - i;
      const d = new Date(prevYear, prevMonth, curDay);
      const dow = d.getDay();
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(curDay).padStart(2, '0')}`;
      const schedules = scheduleMap.get(dateStr) || [];
      const bdays = findBirthdaysForDate(d, birthdayTargets);
      const calDay = calendarStorage[dateStr];
      const meds: CalendarMedicationCheck[] = calDay?.medications || [];
      const hasMed = meds.length > 0;
      const allTaken = hasMed && meds.every((m) => m.isTaken);

      leadingItems.push({
        dateStr,
        dayNumber: curDay,
        dayOfWeek: dow,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isHoliday: (prevMonth + 1 === 12 && curDay === 25),
        hasSchedule: schedules.length > 0,
        schedules,
        isBirthday: bdays.length > 0,
        birthdayLabel: bdays.map((b) => `${b.relationLabel} (${b.label})`).join(', '),
        birthdays: bdays,
        medications: meds,
        hasMedicineSchedule: hasMed,
        isAllMedsTaken: allTaken,
      });
    }
    days.push(...leadingItems);
  }

  // 이번 달 날짜들 (일요일 포함 전체 1일~말일)
  for (let d = 1; d <= daysInMonth; d++) {
    const curDate = new Date(year, month, d);
    const dow = curDate.getDay();
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const schedules = scheduleMap.get(dateStr) || [];
    const isHoliday = (month + 1 === 12 && d === 25);
    const bdays = findBirthdaysForDate(curDate, birthdayTargets);
    const calDay = calendarStorage[dateStr];
    const meds: CalendarMedicationCheck[] = calDay?.medications || [];
    const hasMed = meds.length > 0;
    const allTaken = hasMed && meds.every((m) => m.isTaken);

    days.push({
      dateStr,
      dayNumber: d,
      dayOfWeek: dow,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isHoliday,
      hasSchedule: schedules.length > 0,
      schedules,
      isBirthday: bdays.length > 0,
      birthdayLabel: bdays.map((b) => `${b.relationLabel} (${b.label})`).join(', '),
      birthdays: bdays,
      medications: meds,
      hasMedicineSchedule: hasMed,
      isAllMedsTaken: allTaken,
    });
  }

  // 7열 그리드 마지막 행 패딩 (다음 달 날짜)
  const remainder = days.length % 7;
  if (remainder !== 0) {
    const trailingDaysCount = 7 - remainder;
    const nextMonthFirstDate = new Date(year, month + 1, 1);
    const nextYear = nextMonthFirstDate.getFullYear();
    const nextMonth = nextMonthFirstDate.getMonth();

    for (let curDay = 1; curDay <= trailingDaysCount; curDay++) {
      const d = new Date(nextYear, nextMonth, curDay);
      const dow = d.getDay();
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(curDay).padStart(2, '0')}`;
      const schedules = scheduleMap.get(dateStr) || [];
      const bdays = findBirthdaysForDate(d, birthdayTargets);
      const calDay = calendarStorage[dateStr];
      const meds: CalendarMedicationCheck[] = calDay?.medications || [];
      const hasMed = meds.length > 0;
      const allTaken = hasMed && meds.every((m) => m.isTaken);

      days.push({
        dateStr,
        dayNumber: curDay,
        dayOfWeek: dow,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        isHoliday: (nextMonth + 1 === 12 && curDay === 25),
        hasSchedule: schedules.length > 0,
        schedules,
        isBirthday: bdays.length > 0,
        birthdayLabel: bdays.map((b) => `${b.relationLabel} (${b.label})`).join(', '),
        birthdays: bdays,
        medications: meds,
        hasMedicineSchedule: hasMed,
        isAllMedsTaken: allTaken,
      });
    }
  }

  return days;
}

/**
 * [개발자 A 전담 영역] 병원 상세 정보 페이지
 * - 상단: '← 홈으로' & '병원 상세 정보' (중앙 정렬)
 * - 대분류 탭: '병원 일정' / '지난 일정'
 * - [병원 일정] 탭:
 *   - 오늘 및 방문 예정 일정 카드섹션 (당일: '오늘' 배지 + 주황 테두리/음영, 미래: 기본 회색 음영)
 *   - 날짜, 병원/과, 메모 내용, '수정·삭제 →' 버튼
 *   - 하단 대형 '+ 병원 등록하기' 버튼
 * - [지난 일정] 탭:
 *   - 월~토 6열 월 달력 (오늘 빨간색 음영, 병원 일정 🍀 네잎클로버 표시)
 *   - 지난달/다음달 이동 버튼
 *   - 🍀 칸 클릭 시 달력 하단에 세부 내용 카드섹션 표출
 */
export const HospitalDetailScreen: React.FC<HospitalDetailScreenProps> = ({
  onBackToHome,
  onOpenRegisterHospital,
}) => {
  const { role, senior, seniors, hospitals } = useDajeongStore();
  const { targetSeniorId } = useActiveSenior();
  const effectiveSeniorId =
    (role === 'SENIOR'
      ? (senior?.id || targetSeniorId)
      : (targetSeniorId || senior?.id)) || 'senior_01';

  // 스토리지 변경 이벤트 리스너 (병원 등록/수정/삭제 시 즉각 리렌더링)
  const [storageUpdateTrigger, setStorageUpdateTrigger] = useState(0);

  useEffect(() => {
    const handleUpdate = () => {
      setStorageUpdateTrigger((prev) => prev + 1);
    };

    window.addEventListener('dajeongi_storage_updated', handleUpdate);
    window.addEventListener('dajeongi_store_update', handleUpdate);
    window.addEventListener('storage', handleUpdate);

    return () => {
      window.removeEventListener('dajeongi_storage_updated', handleUpdate);
      window.removeEventListener('dajeongi_store_update', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const normalizeSeniorId = (id?: string | null): string => {
    if (!id) return '';
    return id.replace(/[-_]0?(\d+)/, '_$1');
  };

  const seniorHospitals: HospitalSchedule[] = useMemo(() => {
    // 1. 중앙 스토리지에서 조회 (effectiveSeniorId 기준)
    const fromStorage = storageService.getHospitals(effectiveSeniorId);
    // 2. 기본 활성 시니어 ID 스토리지 조회
    const defaultFromStorage = storageService.getHospitals();
    // 3. dajeongStore의 hospitals 목록
    const storeHospitals = hospitals || [];

    // 4. clinic_appointments 로컬스토리지 직접 조회 (OCR/STT/수동 등록 건)
    let clinicAppts: HospitalSchedule[] = [];
    try {
      const raw = localStorage.getItem('clinic_appointments');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          clinicAppts = parsed.map((a) => {
            const memoStr = Array.isArray(a.memo)
              ? a.memo.join(' ')
              : (a.memo || a.title || '진료 및 검사');
            return {
              id: a.id,
              seniorId: effectiveSeniorId,
              hospitalName: a.hospitalName || a.hospital_name || '병원',
              department: a.departmentName || a.department || '일반진료',
              date: normalizeDateStr(a.date),
              time: a.time || '',
              dDay: 0,
              fastingRequired: false,
              memo: memoStr,
              registeredBy: 'SENIOR' as const,
            };
          });
        }
      }
    } catch {}

    // 병합 및 중복 제거 (Map key: id)
    const mergedMap = new Map<string, HospitalSchedule>();

    // 우선순위: storeHospitals -> clinicAppts -> defaultFromStorage -> fromStorage
    storeHospitals.forEach((h: any) => {
      if (h && h.id) {
        const normItem: HospitalSchedule = {
          ...h,
          seniorId: h.seniorId || effectiveSeniorId,
          date: normalizeDateStr(h.date),
        };
        // seniorId가 없거나 일치하면 등록
        if (
          !h.seniorId ||
          h.seniorId === effectiveSeniorId ||
          normalizeSeniorId(h.seniorId) === normalizeSeniorId(effectiveSeniorId)
        ) {
          mergedMap.set(h.id, normItem);
        }
      }
    });

    clinicAppts.forEach((h) => {
      if (h && h.id && !mergedMap.has(h.id)) {
        mergedMap.set(h.id, h);
      }
    });

    defaultFromStorage.forEach((h) => {
      if (h && h.id) {
        mergedMap.set(h.id, { ...h, date: normalizeDateStr(h.date) });
      }
    });

    fromStorage.forEach((h) => {
      if (h && h.id) {
        mergedMap.set(h.id, { ...h, date: normalizeDateStr(h.date) });
      }
    });

    return Array.from(mergedMap.values());
  }, [hospitals, effectiveSeniorId, storageUpdateTrigger]);

  // 사용자(자녀 본인) 및 매핑된 시니어 전체 생일 타깃 목록 생성 (모든 생일 정보 연동)
  const birthdayTargets: BirthdayTarget[] = useMemo(() => {
    return getBirthdayTargets(senior, seniors);
  }, [senior, seniors]);

  // 기준 현재 날짜 (실시간 반영)
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // 상단 대분류 탭 상태 ('UPCOMING': 병원 일정, 'PAST': 지난 일정)
  const [mainTab, setMainTab] = useState<HospitalMainTab>('UPCOMING');

  // 월 달력 네비게이션 연/월 상태 (기본: 현재 연도 및 월)
  const [calendarYear, setCalendarYear] = useState<number>(today.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(today.getMonth()); // 0 ~ 11

  // 연/월 직접 선택 팝업 피커 상태
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(today.getFullYear());

  // 지난 일정 탭에서 선택된 날짜 (기본: 오늘 또는 최근 일정 날짜)
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // 이전 달 이동
  const handlePrevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarYear((prev) => prev - 1);
      setCalendarMonth(11);
    } else {
      setCalendarMonth((prev) => prev - 1);
    }
  };

  // 다음 달 이동
  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarYear((prev) => prev + 1);
      setCalendarMonth(0);
    } else {
      setCalendarMonth((prev) => prev + 1);
    }
  };

  // 캘린더 스토리지 데이터 동기화 조회 (복약 Dot 및 일자별 스케줄)
  const calendarStorage = useMemo(() => {
    return calendarService.getCalendarData(targetSeniorId);
  }, [targetSeniorId, hospitals]);

  // 월 달력 데이터 생성 (양력/음력 한국식 달력 자녀 + 시니어 생일 동시 자동 연동 + 복약 파이프라인)
  const monthCalendarDays = generateMonthCalendar(
    calendarYear,
    calendarMonth,
    seniorHospitals,
    today,
    birthdayTargets,
    calendarStorage
  );

  const selectedCalendarDay = monthCalendarDays.find((d) => d.dateStr === selectedDate);

  // 1. [병원 일정] 탭: 오늘 및 미래 예정 일정만 필터링 및 날짜순 정렬 (현재 날짜 기준)
  const upcomingSchedules = seniorHospitals
    .filter((h) => normalizeDateStr(h.date) >= todayStr)
    .sort((a, b) => normalizeDateStr(a.date).localeCompare(normalizeDateStr(b.date)) || (a.time || '').localeCompare(b.time || ''));

  // 2. [지난 일정] 탭: 오늘 이전 과거 일정 필터링 및 최근 날짜순 정렬 (현재 날짜 기준)
  const pastSchedules = seniorHospitals
    .filter((h) => normalizeDateStr(h.date) < todayStr)
    .sort((a, b) => normalizeDateStr(b.date).localeCompare(normalizeDateStr(a.date)) || (b.time || '').localeCompare(a.time || ''));

  // 3. [지난 일정] 탭: 선택된 날짜의 일정 목록
  const selectedDateSchedules = seniorHospitals
    .filter((h) => normalizeDateStr(h.date) === normalizeDateStr(selectedDate))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

  // 수정·삭제 버튼 클릭 핸들러: 해당 데이터를 가지고 병원 등록(수정) 화면으로 전환
  const handleEditDelete = (schedule: HospitalSchedule) => {
    try {
      sessionStorage.setItem('dajeong_edit_hospital_appointment', JSON.stringify(schedule));
    } catch (e) {
      console.error('[HospitalDetailScreen] 수정할 일정 저장 에러:', e);
    }
    onOpenRegisterHospital();
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
      {/* 1. 상단 GNB: '병원 상세 정보' (중앙 정렬 및 컴팩트 뒤로가기) */}
      <TopGnb
        title="병원 상세 정보"
        showBack={true}
        onBack={onBackToHome}
      />

      {/* 본문 스크롤 컨테이너: 상단 GNB와 분리되어 독립적으로 스크롤 */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-5 pb-8">
        {/* 2. 대분류 탭: [병원 일정] vs [지난 일정] */}
        <section className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setMainTab('UPCOMING')}
            className={`py-3.5 px-4 rounded-2xl text-[19px] sm:text-[21px] font-black transition active:scale-98 text-center ${
              mainTab === 'UPCOMING'
                ? 'bg-sky-50 border-2 border-sky-400 text-sky-950 shadow-xs'
                : 'bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            병원 일정
          </button>

          <button
            onClick={() => setMainTab('PAST')}
            className={`py-3.5 px-4 rounded-2xl text-[19px] sm:text-[21px] font-black transition active:scale-98 text-center ${
              mainTab === 'PAST'
                ? 'bg-sky-50 border-2 border-sky-400 text-sky-950 shadow-xs'
                : 'bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            지난 일정
          </button>
        </section>

        {/* 3. [병원 일정] 탭 본문 */}
        {mainTab === 'UPCOMING' && (
          <div className="space-y-4">
            {upcomingSchedules.length > 0 ? (
              upcomingSchedules.map((schedule) => {
                const isToday = schedule.date === todayStr;

                return (
                  <div
                    key={schedule.id}
                    className={`rounded-3xl p-5 sm:p-6 transition shadow-xs space-y-2.5 ${
                      isToday
                        ? 'bg-[#FFF7ED] border-2 border-[#FDBA74]' // 당일: 주황색 음영과 테두리
                        : 'bg-slate-100/90 border border-slate-300' // 미래: 기본 회색 음영
                    }`}
                  >
                    {/* D-Day 뱃지 표출 (D-Day, D-3, 방문 완료) */}
                    <div className="flex items-center gap-2">
                      {(() => {
                        const dDay = calcHospitalDDay(schedule.date, todayStr);
                        return (
                          <span
                            className={`inline-block text-[13px] sm:text-[14px] font-black px-2.5 py-0.5 rounded-full ${
                              dDay.isToday
                                ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-300'
                                : dDay.isPast
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {dDay.label}
                          </span>
                        );
                      })()}
                      <span className="text-xs font-bold text-slate-500">
                        🏥 병원 예약
                      </span>
                    </div>

                    {/* 날짜/시간: YYYY/MM/DD (요일) HH:mm (병원명보다 조금 더 큰 폰트) */}
                    <h3 className="text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight leading-snug">
                      {formatDateTimeWithDay(schedule.date, schedule.time)}
                    </h3>

                    {/* 병원명 및 진료과 */}
                    <p className="text-[19px] sm:text-[21px] font-bold text-slate-800 leading-snug">
                      {schedule.hospitalName} {schedule.department}
                    </p>

                    {/* 내용 (비어있지 않은 경우에만 표시) */}
                    {Boolean(schedule.memo?.trim() || schedule.fastingNote?.trim()) && (
                      <p className="text-[17px] sm:text-[19px] text-slate-700 leading-snug pt-0.5">
                        <span className="font-semibold">내용: </span>
                        <span>{schedule.memo || schedule.fastingNote}</span>
                      </p>
                    )}

                    {/* 우측 하단 수정·삭제 버튼 */}
                    <div className="flex justify-end pt-2">
                      <button
                        onClick={() => handleEditDelete(schedule)}
                        className="text-[16px] sm:text-[18px] font-bold text-slate-600 hover:text-slate-950 flex items-center gap-1 active:scale-95 transition"
                      >
                        <span>수정·삭제</span>
                        <span className="text-lg">→</span>
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 text-center text-slate-600 font-bold text-[18px] sm:text-[20px] shadow-xs">
                <p>예정된 병원 일정이 없어요😊</p>
                <p className="text-sm font-normal text-slate-400 mt-1">
                  아래 버튼을 눌러 새로운 일정을 등록해보세요.
                </p>
              </div>
            )}

            {/* 가장 하단: '+ 병원 등록하기' 버튼 (입체감, 생동감 있는 에메랄드 색감, 선명한 흰색 굵은 글씨) */}
            <div className="pt-2">
              <button
                onClick={onOpenRegisterHospital}
                className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-lg shadow-emerald-600/25 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
              >
                <span>+ 병원 등록하기</span>
              </button>
            </div>
          </div>
        )}

        {/* 4. [지난 일정] 탭 본문 */}
        {mainTab === 'PAST' && (
          <div className="space-y-5">
            {/* 월~토 월 달력 박스 */}
            <div className="bg-white border-2 border-slate-300 rounded-3xl overflow-hidden shadow-xs">
              {/* 상단 캘린더 네비게이션 헤더 (검은색 바: 지난달 / 2026년 12월 ▾ / 다음달) */}
              <div className="bg-slate-900 text-white py-3 px-3 sm:px-4 flex items-center justify-between text-[18px] sm:text-[20px] font-black border-b border-slate-300">
                <button
                  onClick={handlePrevMonth}
                  className="px-2.5 py-1 hover:bg-slate-800 rounded-xl transition active:scale-95 text-slate-200"
                >
                  지난달
                </button>

                {/* 중앙 정렬: 연도 + 월 (예: '2026년 12월 ▾') 클릭 시 피커 오픈 */}
                <button
                  type="button"
                  onClick={() => {
                    setPickerYear(calendarYear);
                    setIsPickerOpen(true);
                  }}
                  className="text-[19px] sm:text-[21px] font-black text-white tracking-tight hover:text-sky-300 flex items-center justify-center gap-1 px-2.5 py-1 rounded-xl hover:bg-slate-800 transition active:scale-95 cursor-pointer text-center"
                  title="년도 및 월 선택"
                >
                  <span>{calendarYear}년 {calendarMonth + 1}월</span>
                  <ChevronDown className="w-5 h-5 text-sky-400 stroke-[2.5]" />
                </button>

                <button
                  onClick={handleNextMonth}
                  className="px-2.5 py-1 hover:bg-slate-800 rounded-xl transition active:scale-95 text-slate-200"
                >
                  다음달
                </button>
              </div>

              {/* 요일 헤더: 일 월 화 수 목 금 토 (7열) */}
              <div className="grid grid-cols-7 bg-slate-100 text-slate-900 text-center text-[16px] sm:text-[18px] font-black py-2.5 border-b border-slate-200">
                <div className="text-rose-600">일</div>
                <div>월</div>
                <div>화</div>
                <div>수</div>
                <div>목</div>
                <div>금</div>
                <div className="text-sky-600">토</div>
              </div>

              {/* 날짜 그리드 행들 */}
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-200 text-center bg-white">
                {monthCalendarDays.map((cell, idx) => {
                  const isSelected = cell.dateStr === selectedDate;
                  const isToday = cell.isToday;
                  const isPast = cell.dateStr < todayStr;
                  const isSunday = cell.dayOfWeek === 0;
                  const isSaturday = cell.dayOfWeek === 6;

                  // 배경색 결정
                  let bgClass = 'bg-white';
                  if (isToday) {
                    bgClass = 'bg-red-200/80'; // 오늘임을 알려주는 빨간색 음영
                  } else if (!cell.isCurrentMonth) {
                    bgClass = 'bg-slate-50/70';
                  }

                  return (
                    <button
                      key={`${cell.dateStr}_${idx}`}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateStr)}
                      className={`py-3 sm:py-3.5 min-h-[84px] sm:min-h-[94px] flex flex-col items-center justify-between transition cursor-pointer select-none active:scale-95 ${bgClass} ${
                        isSelected ? 'ring-2 ring-inset ring-emerald-600 z-10' : ''
                      }`}
                    >
                      {/* 날짜 숫자 (기본 일: 빨강, 토: 파랑, 월~금: 검정 유지) */}
                      <span
                        className={`text-[18px] sm:text-[20px] font-black leading-none ${
                          !cell.isCurrentMonth
                            ? isSunday
                              ? 'text-rose-300'
                              : isSaturday
                              ? 'text-sky-300'
                              : 'text-slate-300'
                            : cell.isHoliday || isSunday
                            ? 'text-rose-600'
                            : isSaturday
                            ? 'text-sky-600'
                            : 'text-slate-900'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>

                      {/* 병원 일정 뱃지 🏥 및 네잎클로버 🍀 표식 및 생신/생일 케이크 🎂 표식 + 복약 Dot 🟢/🟡 */}
                      <div className="h-8 flex items-center justify-center gap-1 flex-wrap">
                        {cell.isBirthday && (
                          <span
                            className="text-xl select-none"
                            title={
                              cell.birthdays
                                ?.map((b) => `${b.name} (${b.relationLabel}, ${b.label})`)
                                .join(', ') || '생일'
                            }
                          >
                            🎂
                          </span>
                        )}
                        {cell.hasSchedule && (
                          <span
                            className={`inline-flex items-center gap-0.5 text-[11px] font-black px-1.5 py-0.2 rounded-md bg-sky-100 text-sky-800 border border-sky-300 select-none ${
                              isPast ? 'opacity-60' : ''
                            }`}
                            title="🏥 병원 예약 일정"
                          >
                            <span>🏥</span>
                            <span className="hidden sm:inline">예약</span>
                          </span>
                        )}
                        {cell.hasMedicineSchedule && (
                          <span
                            className={`inline-flex items-center gap-0.5 text-[11px] font-black px-1.5 py-0.2 rounded-md ${
                              cell.isAllMedsTaken
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}
                            title={cell.isAllMedsTaken ? '🟢 모든 약 복약 완료' : '🟡 복약 예정 (대기)'}
                          >
                            <span>{cell.isAllMedsTaken ? '🟢' : '🟡'}</span>
                          </span>
                        )}
                        {!cell.isBirthday && !cell.hasSchedule && !cell.hasMedicineSchedule && (
                          <span className="text-xs text-transparent select-none">·</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 달력 아래 세부 내용 영역: '네잎클로버' 또는 '케이크' 표시가 있는 칸 누르면 세부 내용 카드섹션 띄워주기 */}
            <div className="space-y-3 pt-1">
              <h4 className="text-[19px] sm:text-[21px] font-black text-slate-900 tracking-tight px-1">
                상세 일정
              </h4>

              {/* 생신/생일 특별 축하 카드 (자녀 본인 생일 & 매핑된 시니어 생일 복수 동시 노출 지원) */}
              {selectedCalendarDay?.birthdays && selectedCalendarDay.birthdays.length > 0 && (
                <div className="space-y-3">
                  {selectedCalendarDay.birthdays.map((b) => {
                    const isSelf = b.isSelf;
                    return (
                      <div
                        key={b.targetId}
                        className={`rounded-3xl p-5 sm:p-6 shadow-xs space-y-2 border-2 ${
                          isSelf
                            ? 'bg-gradient-to-r from-sky-50 to-indigo-50 border-sky-300'
                            : 'bg-gradient-to-r from-amber-50 to-orange-50 border-amber-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-block text-[14px] sm:text-[15px] font-black px-2.5 py-0.5 rounded-full ${
                              isSelf
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            🎂 {b.relationLabel}
                          </span>
                          <span
                            className={`text-xs sm:text-sm font-bold ${
                              isSelf ? 'text-sky-700' : 'text-amber-700'
                            }`}
                          >
                            {b.label}
                          </span>
                        </div>
                        <h3 className="text-[22px] sm:text-[24px] font-black text-slate-950 tracking-tight">
                          {b.congratulationTitle}
                        </h3>
                        <p className="text-[16px] sm:text-[18px] text-slate-700">
                          {b.congratulationMessage}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 선택된 날짜의 복약 스케줄 연동 카드 */}
              {selectedCalendarDay?.medications && selectedCalendarDay.medications.length > 0 && (
                <div className="bg-white rounded-3xl p-5 border-2 border-slate-200 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">💊</span>
                      <h5 className="text-[18px] font-black text-slate-900">당일 복약 스케줄</h5>
                    </div>
                    <span
                      className={`text-[13px] font-bold px-2.5 py-1 rounded-xl ${
                        selectedCalendarDay.isAllMedsTaken
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-orange-100 text-orange-800'
                      }`}
                    >
                      {selectedCalendarDay.isAllMedsTaken ? '전체 복약 완료 🧡' : '복약 대기'}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {selectedCalendarDay.medications.map((med) => (
                      <div
                        key={med.id}
                        className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100"
                      >
                        <div>
                          <p className="text-[16px] font-black text-slate-900">{med.medName}</p>
                          <p className="text-[13px] font-bold text-slate-500">
                            {med.timeSlot === 'MORNING'
                              ? '아침'
                              : med.timeSlot === 'LUNCH'
                              ? '점심'
                              : med.timeSlot === 'DINNER'
                              ? '저녁'
                              : '취침전'}{' '}
                            {med.scheduledTime && `(${med.scheduledTime})`}
                            {med.hospitalName && ` · ${med.hospitalName}`}
                          </p>
                        </div>
                        {med.isTaken ? (
                          <span className="flex items-center gap-1 text-[13px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>복용 완료</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[13px] font-bold text-slate-400 bg-slate-100 px-2.5 py-1 rounded-xl">
                            <Clock className="w-4 h-4" />
                            <span>예정</span>
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedDateSchedules.length > 0 ? (
                selectedDateSchedules.map((schedule) => {
                  const isToday = schedule.date === todayStr;

                  return (
                    <div
                      key={schedule.id}
                      className={`rounded-3xl p-5 sm:p-6 transition shadow-xs space-y-2.5 ${
                        isToday
                          ? 'bg-[#FFF7ED] border-2 border-[#FDBA74]' // 당일
                          : 'bg-slate-100/90 border border-slate-300' // 기타 일정
                      }`}
                    >
                      {/* D-Day 및 예약 뱃지 */}
                      <div className="flex items-center gap-2">
                        {(() => {
                          const dDay = calcHospitalDDay(schedule.date, todayStr);
                          return (
                            <span
                              className={`inline-block text-[13px] sm:text-[14px] font-black px-2.5 py-0.5 rounded-full ${
                                dDay.isToday
                                  ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-300'
                                  : dDay.isPast
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {dDay.label}
                            </span>
                          );
                        })()}
                        <span className="text-xs font-bold text-slate-500">
                          🏥 병원 예약
                        </span>
                      </div>

                      {/* 날짜/시간 (병원명보다 조금 더 큰 폰트) */}
                      <h3 className="text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight leading-snug">
                        {formatDateTimeWithDay(schedule.date, schedule.time)}
                      </h3>

                      {/* 병원명 및 진료과 */}
                      <p className="text-[19px] sm:text-[21px] font-bold text-slate-800 leading-snug">
                        {schedule.hospitalName} {schedule.department}
                      </p>

                      {/* 내용 (비어있지 않은 경우에만 표시) */}
                      {Boolean(schedule.memo?.trim() || schedule.fastingNote?.trim()) && (
                        <p className="text-[17px] sm:text-[19px] text-slate-700 leading-snug pt-0.5">
                          <span className="font-semibold">내용: </span>
                          <span>{schedule.memo || schedule.fastingNote}</span>
                        </p>
                      )}

                      {/* 수정·삭제 버튼 */}
                      <div className="flex justify-end pt-2">
                        <button
                          onClick={() => handleEditDelete(schedule)}
                          className="text-[16px] sm:text-[18px] font-bold text-slate-600 hover:text-slate-950 flex items-center gap-1 active:scale-95 transition"
                        >
                          <span>수정·삭제</span>
                          <span className="text-lg">→</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : pastSchedules.length > 0 ? (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[17px] sm:text-[18px] font-black text-slate-800">
                      🗓️ 지난 병원 방문 이력 ({pastSchedules.length}건)
                    </span>
                    <span className="text-xs text-slate-500 font-bold">
                      달력 날짜를 누르면 해당 일만 조회돼요
                    </span>
                  </div>
                  {pastSchedules.map((schedule) => (
                    <div
                      key={schedule.id}
                      className="rounded-3xl p-5 sm:p-6 transition shadow-xs space-y-2.5 bg-slate-100/90 border border-slate-300"
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-block text-[13px] sm:text-[14px] font-black px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700">
                          방문 완료
                        </span>
                        <span className="text-xs font-bold text-slate-500">
                          🏥 병원 기록
                        </span>
                      </div>

                      <h3 className="text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight leading-snug">
                        {formatDateTimeWithDay(schedule.date, schedule.time)}
                      </h3>

                      <p className="text-[19px] sm:text-[21px] font-bold text-slate-800 leading-snug">
                        {schedule.hospitalName} {schedule.department}
                      </p>

                      {Boolean(schedule.memo?.trim() || schedule.fastingNote?.trim()) && (
                        <p className="text-[17px] sm:text-[19px] text-slate-700 leading-snug pt-0.5">
                          <span className="font-semibold">내용: </span>
                          <span>{schedule.memo || schedule.fastingNote}</span>
                        </p>
                      )}

                      <div className="flex justify-end pt-2">
                        <button
                          onClick={() => handleEditDelete(schedule)}
                          className="text-[16px] sm:text-[18px] font-bold text-slate-600 hover:text-slate-950 flex items-center gap-1 active:scale-95 transition"
                        >
                          <span>수정·삭제</span>
                          <span className="text-lg">→</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : !selectedCalendarDay?.isBirthday ? (
                <div className="py-5 sm:py-6 text-center text-slate-700 font-bold text-[18px] sm:text-[19px] leading-relaxed space-y-1">
                  <p>지난 병원 일정이 없어요😊</p>
                  <p className="text-sm font-normal text-slate-400 mt-1">
                    일정(🍀)이 있는 과거 날짜를 누르거나 새로 등록해보세요.
                  </p>
                </div>
              ) : null}
            </div>

            {/* 가장 하단: '+ 병원 등록하기' 버튼 (입체감, 생동감 있는 에메랄드 색감, 선명한 흰색 굵은 글씨) */}
            <div className="pt-2">
              <button
                onClick={onOpenRegisterHospital}
                className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-lg shadow-emerald-600/25 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
              >
                <span>+ 병원 등록하기</span>
              </button>
            </div>
          </div>
        )}
      </div>
      {/* 5. 년도/월 선택 팝업 피커 모달 */}
      {isPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-2xs animate-fade-in">
          <div className="bg-white rounded-3xl p-6 w-full max-w-[340px] shadow-2xl space-y-5 border-2 border-slate-200">
            {/* 피커 상단: 연도 선택 바 & 닫기 버튼 */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickerYear((prev) => prev - 1)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-700 transition active:scale-90"
                  title="이전 연도"
                >
                  <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
                </button>
                <span className="text-[22px] font-black text-slate-900 tracking-tight">
                  {pickerYear}년
                </span>
                <button
                  type="button"
                  onClick={() => setPickerYear((prev) => prev + 1)}
                  className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-700 transition active:scale-90"
                  title="다음 연도"
                >
                  <ChevronRight className="w-6 h-6 stroke-[2.5]" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition active:scale-90"
                title="닫기"
              >
                <X className="w-6 h-6 stroke-[2.2]" />
              </button>
            </div>

            {/* 피커 본문: 1월 ~ 12월 그리드 버튼 (4열 x 3행) */}
            <div>
              <p className="text-xs font-bold text-slate-400 mb-2">이동할 월을 선택해주세요</p>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 12 }, (_, i) => i).map((mIndex) => {
                  const isCurrentSelection =
                    pickerYear === calendarYear && mIndex === calendarMonth;

                  return (
                    <button
                      key={mIndex}
                      type="button"
                      onClick={() => {
                        setCalendarYear(pickerYear);
                        setCalendarMonth(mIndex);
                        setIsPickerOpen(false);
                      }}
                      className={`py-3 rounded-2xl font-black text-[17px] transition active:scale-95 cursor-pointer ${
                        isCurrentSelection
                          ? 'bg-sky-500 text-white shadow-md'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      {mIndex + 1}월
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 하단 오늘로 이동 버튼 (월 버튼 스타일의 큼직한 둥근 버튼 형태) */}
            <div className="pt-2 border-t border-slate-100 flex justify-between items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCalendarYear(today.getFullYear());
                  setCalendarMonth(today.getMonth());
                  setIsPickerOpen(false);
                }}
                className="py-2.5 px-4 rounded-2xl font-black text-[17px] sm:text-[18px] bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 shadow-2xs active:scale-95 transition cursor-pointer tracking-tight"
              >
                오늘({today.getMonth() + 1}월)로 이동
              </button>

              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="py-2.5 px-4 rounded-2xl font-bold text-[16px] sm:text-[17px] bg-slate-100 hover:bg-slate-200 text-slate-600 active:scale-95 transition cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
