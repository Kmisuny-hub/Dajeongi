import { MedicineItem, HospitalSchedule, MedicineTimeSlot } from '../types';
import { getEffectiveSeniorId, getUserScopedKey } from './storageService';

// ============================================================================
// [다정이 캘린더 파이프라인 엔진 (calendarService.ts)]
// - 복약 등록 ➔ 시작일부터 복용일수까지 날짜별 복약 체크 일정 자동 생성
// - 병원 등록 ➔ 예약일 캘린더 이벤트 등록
// - 당일 복약 완료 ➔ 캘린더 체크 동기화 및 Dot 색상 초록색 전환
// - 스토리지 키: dajeongi_${userId}_calendar
// ============================================================================

export interface CalendarMedicationCheck {
  id: string; // `check_${medId}_${date}_${timeSlot}`
  medId: string;
  medName: string;
  hospitalName?: string;
  timeSlot: MedicineTimeSlot;
  scheduledTime?: string;
  isTaken: boolean;
  takenAt?: string;
}

export interface CalendarHospitalEvent {
  id: string;
  hospitalName: string;
  department: string;
  doctorName?: string;
  time?: string;
  memo?: string;
  fastingRequired?: boolean;
}

export interface CalendarDayData {
  date: string; // "YYYY-MM-DD"
  medications: CalendarMedicationCheck[];
  hospitals: CalendarHospitalEvent[];
  isAllMedsTaken?: boolean;
  hasMedicineSchedule?: boolean;
  hasHospitalSchedule?: boolean;
}

function getStoredCalendar(userId: string): Record<string, CalendarDayData> {
  if (typeof window === 'undefined') return {};
  try {
    const key = getUserScopedKey(userId, 'calendar');
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, CalendarDayData>;
  } catch (e) {
    console.error('[calendarService] Failed to read calendar storage:', e);
    return {};
  }
}

function saveStoredCalendar(userId: string, data: Record<string, CalendarDayData>): void {
  if (typeof window === 'undefined') return;
  try {
    const key = getUserScopedKey(userId, 'calendar');
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent('dajeongi_calendar_updated', { detail: { userId } }));
    window.dispatchEvent(new Event('dajeongi_store_update'));
  } catch (e) {
    console.error('[calendarService] Failed to save calendar storage:', e);
  }
}

/**
 * 특정 날짜 YYYY-MM-DD 포맷 헬퍼
 */
function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const calendarService = {
  // ==========================================================================
  // 1. 전체 캘린더 데이터 조회
  // ==========================================================================
  getCalendarData(userId?: string | null): Record<string, CalendarDayData> {
    const targetId = getEffectiveSeniorId(userId);
    return getStoredCalendar(targetId);
  },

  // 특정 일자의 스케줄 조회
  getDayData(dateStr: string, userId?: string | null): CalendarDayData | undefined {
    const calendar = this.getCalendarData(userId);
    return calendar[dateStr];
  },

  // ==========================================================================
  // 2. 복약 등록 시 ➔ 처방일수 기간 날짜별 복약 스케줄 자동 생성 파이프라인
  // ==========================================================================
  generateMedicationSchedule(
    userId: string | null | undefined,
    med: MedicineItem,
    startDateStr?: string,
    daysCount: number = 14 // 기본 14일치 생성
  ): void {
    const targetId = getEffectiveSeniorId(userId || med.seniorId);
    const calendar = getStoredCalendar(targetId);

    const baseDate = startDateStr ? new Date(startDateStr) : new Date();
    if (isNaN(baseDate.getTime())) {
      baseDate.setTime(Date.now());
    }

    const effectiveDays = Math.max(1, Math.min(daysCount || 14, 90));

    for (let i = 0; i < effectiveDays; i++) {
      const curDate = new Date(baseDate);
      curDate.setDate(baseDate.getDate() + i);
      const dateStr = formatDate(curDate);

      if (!calendar[dateStr]) {
        calendar[dateStr] = {
          date: dateStr,
          medications: [],
          hospitals: [],
        };
      }

      const dayObj = calendar[dateStr];
      const checkId = `check_${med.id}_${dateStr}_${med.timeSlot}`;

      // 이미 존재하는 항목인지 확인
      const existingIdx = dayObj.medications.findIndex(
        (m) => m.medId === med.id && m.timeSlot === med.timeSlot
      );

      const checkItem: CalendarMedicationCheck = {
        id: checkId,
        medId: med.id,
        medName: med.name,
        hospitalName: med.hospitalName,
        timeSlot: med.timeSlot,
        scheduledTime: med.scheduledTime,
        isTaken: i === 0 ? Boolean(med.isTaken) : false,
        takenAt: i === 0 ? med.takenAt : undefined,
      };

      if (existingIdx >= 0) {
        dayObj.medications[existingIdx] = {
          ...dayObj.medications[existingIdx],
          ...checkItem,
          // 이미 복약 완료한 경우 상태 유지
          isTaken: dayObj.medications[existingIdx].isTaken || checkItem.isTaken,
          takenAt: dayObj.medications[existingIdx].takenAt || checkItem.takenAt,
        };
      } else {
        dayObj.medications.push(checkItem);
      }

      // 상태 플래그 갱신
      dayObj.hasMedicineSchedule = dayObj.medications.length > 0;
      dayObj.isAllMedsTaken =
        dayObj.medications.length > 0 && dayObj.medications.every((m) => m.isTaken);
    }

    saveStoredCalendar(targetId, calendar);
    console.log(
      `[calendarService] Generated ${effectiveDays} days medication schedule for med: ${med.name} (${targetId})`
    );
  },

  // ==========================================================================
  // 3. 병원 등록 시 ➔ 해당 예약일 캘린더 이벤트 등록
  // ==========================================================================
  addHospitalSchedule(
    userId: string | null | undefined,
    hospital: HospitalSchedule & { seniorId?: string }
  ): void {
    const targetId = getEffectiveSeniorId(userId || hospital.seniorId);
    const calendar = getStoredCalendar(targetId);

    const dateStr = hospital.date;
    if (!dateStr || !dateStr.includes('-')) return;

    if (!calendar[dateStr]) {
      calendar[dateStr] = {
        date: dateStr,
        medications: [],
        hospitals: [],
      };
    }

    const dayObj = calendar[dateStr];
    const eventItem: CalendarHospitalEvent = {
      id: hospital.id,
      hospitalName: hospital.hospitalName,
      department: hospital.department,
      doctorName: hospital.doctorName,
      time: hospital.time,
      memo: hospital.memo,
      fastingRequired: hospital.fastingRequired,
    };

    const existingIdx = dayObj.hospitals.findIndex((h) => h.id === hospital.id);
    if (existingIdx >= 0) {
      dayObj.hospitals[existingIdx] = eventItem;
    } else {
      dayObj.hospitals.push(eventItem);
    }

    dayObj.hasHospitalSchedule = dayObj.hospitals.length > 0;

    saveStoredCalendar(targetId, calendar);
    console.log(
      `[calendarService] Linked hospital schedule on ${dateStr}: ${hospital.hospitalName} ${hospital.department}`
    );
  },

  removeHospitalSchedule(userId: string | null | undefined, hospitalId: string): void {
    const targetId = getEffectiveSeniorId(userId);
    const calendar = getStoredCalendar(targetId);
    let changed = false;

    Object.keys(calendar).forEach((dateStr) => {
      const dayObj = calendar[dateStr];
      if (dayObj && Array.isArray(dayObj.hospitals)) {
        const initialLen = dayObj.hospitals.length;
        dayObj.hospitals = dayObj.hospitals.filter((h) => h.id !== hospitalId);
        if (dayObj.hospitals.length !== initialLen) {
          dayObj.hasHospitalSchedule = dayObj.hospitals.length > 0;
          changed = true;
        }
      }
    });

    if (changed) {
      saveStoredCalendar(targetId, calendar);
    }
  },

  // ==========================================================================
  // 4. 복약 체크 완료/취소 상태 캘린더 동기화
  // ==========================================================================
  markMedicationTakenInCalendar(
    userId: string | null | undefined,
    dateStr: string,
    medId: string,
    isTaken: boolean,
    takenAt?: string
  ): void {
    const targetId = getEffectiveSeniorId(userId);
    const calendar = getStoredCalendar(targetId);

    const dayObj = calendar[dateStr];
    if (!dayObj) return;

    let modified = false;
    dayObj.medications.forEach((m) => {
      if (m.medId === medId) {
        m.isTaken = isTaken;
        m.takenAt = isTaken ? takenAt || new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : undefined;
        modified = true;
      }
    });

    if (modified) {
      dayObj.isAllMedsTaken =
        dayObj.medications.length > 0 && dayObj.medications.every((m) => m.isTaken);
      saveStoredCalendar(targetId, calendar);
      console.log(`[calendarService] Updated medication check on ${dateStr}: isTaken=${isTaken}`);
    }
  },

  // 오늘 날짜의 모든 약 일괄 복약 완료 처리
  markAllTodayMedsTaken(userId?: string | null): void {
    const targetId = getEffectiveSeniorId(userId);
    const todayStr = formatDate(new Date());
    const calendar = getStoredCalendar(targetId);

    const dayObj = calendar[todayStr];
    if (dayObj && dayObj.medications.length > 0) {
      const nowTime = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      dayObj.medications.forEach((m) => {
        m.isTaken = true;
        m.takenAt = nowTime;
      });
      dayObj.isAllMedsTaken = true;
      saveStoredCalendar(targetId, calendar);
    }
  },

  // ==========================================================================
  // 5. 데모 데이터 캘린더 동기화
  // ==========================================================================
  syncDemoCalendar(
    targetUserId: string,
    meds: MedicineItem[],
    hospitals: HospitalSchedule[]
  ): void {
    meds.forEach((med) => {
      this.generateMedicationSchedule(targetUserId, med, undefined, 14);
    });
    hospitals.forEach((hosp) => {
      this.addHospitalSchedule(targetUserId, hosp);
    });
  },
};

// window 전역 등록 (storageService.injectDemoData 등에서 연동용)
if (typeof window !== 'undefined') {
  (window as any).dajeongiCalendarService = calendarService;
}
