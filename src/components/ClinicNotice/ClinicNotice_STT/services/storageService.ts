/**
 * =================================================================
 * [ClinicNotice_STT] storageService.ts
 * LocalStorage 기반 병원 일정 격리 데이터 저장소 관리
 * Key: 'clinic_appointments'
 * =================================================================
 */

import { ClinicAppointment, CLINIC_APPOINTMENTS_STORAGE_KEY } from '../types';
import { storageService as centralStorageService, getEffectiveSeniorId } from '../../../../services/storageService';

const DAEJEONG_HOSPITALS_KEY = 'dajeong_hospital_schedules_v4';
const STORE_EVENT = 'dajeongi_store_update';

function normalizeDateStr(rawDate?: string | null): string {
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

function calculateDDay(dateStr: string): number {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr);
    target.setHours(0, 0, 0, 0);
    const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return isNaN(diff) ? 0 : diff;
  } catch {
    return 0;
  }
}

/**
 * 브랜치 A 홈화면 대시보드 (dajeong_hospital_schedules_v4)와 실시간 동기화
 */
function syncToDajeongStore(appointments: ClinicAppointment[]) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(DAEJEONG_HOSPITALS_KEY);
    const currentList: any[] = raw ? JSON.parse(raw) : [];
    const activeSeniorId = getEffectiveSeniorId();

    const newHospItems = appointments.map((appt) => {
      const memoText = appt.title
        ? appt.memo
          ? `${appt.title} - ${appt.memo}`
          : appt.title
        : appt.memo || '진료 및 검사';

      const isFasting = /금식|조영제|채혈|내시경/i.test(memoText);
      const normDate = normalizeDateStr(appt.date);

      return {
        id: appt.id,
        seniorId: activeSeniorId,
        hospitalName: appt.hospitalName || appt.hospital_name || '병원',
        department: appt.departmentName || appt.department || '일반진료',
        date: normDate,
        time: appt.time || '',
        dDay: calculateDDay(normDate),
        fastingRequired: isFasting,
        fastingNote: isFasting ? '★주의★ 금식 및 준비 지침이 있습니다' : undefined,
        memo: memoText,
        registeredBy: 'SENIOR' as const,
      };
    });

    const newMap = new Map(newHospItems.map((item) => [item.id, item]));
    const updatedList = currentList.map((item) => newMap.get(item.id) || item);
    const existingIds = new Set(currentList.map((item) => item.id));
    const toAdd = newHospItems.filter((item) => !existingIds.has(item.id));
    const merged = [...toAdd, ...updatedList];

    localStorage.setItem(DAEJEONG_HOSPITALS_KEY, JSON.stringify(merged));

    newHospItems.forEach((item) => {
      try {
        centralStorageService.saveHospital(item, activeSeniorId);
      } catch (e) {
        console.error('[ClinicNotice_STT] centralStorageService saveHospital error:', e);
      }
    });

    window.dispatchEvent(new CustomEvent('dajeongi_storage_updated', { detail: { key: DAEJEONG_HOSPITALS_KEY } }));
    window.dispatchEvent(new Event(STORE_EVENT));
    window.dispatchEvent(new Event('storage'));
  } catch (err) {
    console.error('[ClinicNotice_STT] DajeongStore 병원 일정 동기화 오류:', err);
  }
}

/**
 * LocalStorage에서 저장된 병원 일정 목록을 조회합니다.
 */
export function getStoredAppointments(): ClinicAppointment[] {
  try {
    const raw = localStorage.getItem(CLINIC_APPOINTMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return [];
  } catch (error) {
    console.error('[ClinicNotice_STT] LocalStorage 조회 오류:', error);
    return [];
  }
}

/**
 * 신규 병원 일정들을 기존 목록에 추가(append)하여 LocalStorage에 저장합니다.
 * @param newAppointments 추가할 병원 일정 배열
 * @returns 갱신된 전체 병원 일정 목록
 */
export function saveClinicAppointments(newAppointments: ClinicAppointment[]): ClinicAppointment[] {
  try {
    const existing = getStoredAppointments();
    const updated = [...existing, ...newAppointments];
    localStorage.setItem(CLINIC_APPOINTMENTS_STORAGE_KEY, JSON.stringify(updated));

    // 홈 대시보드 및 중앙 스토리지 동기화
    syncToDajeongStore(newAppointments);

    return updated;
  } catch (error) {
    console.error('[ClinicNotice_STT] LocalStorage 저장 오류:', error);
    throw error;
  }
}
