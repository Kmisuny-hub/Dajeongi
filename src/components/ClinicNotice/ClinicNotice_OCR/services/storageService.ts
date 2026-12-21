/**
 * =================================================================
 * [ClinicNotice_OCR] storageService.ts
 * LocalStorage 기반 병원 일정 누적 저장소 & 다정이 홈 대시보드 자동 연동
 * =================================================================
 */

import { ClinicAppointment } from '../types';
import { storageService as centralStorageService, getEffectiveSeniorId } from '../../../../services/storageService';

const STORAGE_KEY = 'clinic_appointments';
const DAEJEONG_HOSPITALS_KEY = 'dajeong_hospital_schedules_v4';
const STORE_EVENT = 'dajeongi_store_update';

/**
 * 날짜 문자열 정규화 (YYYY-MM-DD)
 */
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

/**
 * 방문 날짜 기준 D-Day 계산 헬퍼
 */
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

    // 기존 데이터 업데이트 또는 신규 추가 병합
    const newMap = new Map(newHospItems.map((item) => [item.id, item]));
    const updatedList = currentList.map((item) => newMap.get(item.id) || item);
    const existingIds = new Set(currentList.map((item) => item.id));
    const toAdd = newHospItems.filter((item) => !existingIds.has(item.id));
    const merged = [...toAdd, ...updatedList];

    localStorage.setItem(DAEJEONG_HOSPITALS_KEY, JSON.stringify(merged));

    // [중앙 스토리지 및 캘린더 파이프라인 자동 동기화]
    newHospItems.forEach((item) => {
      try {
        centralStorageService.saveHospital(item, activeSeniorId);
      } catch (e) {
        console.error('[ClinicNotice_OCR] centralStorageService saveHospital error:', e);
      }
    });

    window.dispatchEvent(new CustomEvent('dajeongi_storage_updated', { detail: { key: DAEJEONG_HOSPITALS_KEY } }));
    window.dispatchEvent(new Event(STORE_EVENT));
    window.dispatchEvent(new Event('storage'));
  } catch (err) {
    console.error('[ClinicNotice_OCR] DajeongStore 병원 일정 동기화 오류:', err);
  }
}

/**
 * 대시보드 스토어에서 특정 일정 삭제 동기화
 */
function deleteFromDajeongStore(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(DAEJEONG_HOSPITALS_KEY);
    if (!raw) return;
    const currentList: any[] = JSON.parse(raw);
    const filtered = currentList.filter((item) => item.id !== id);
    localStorage.setItem(DAEJEONG_HOSPITALS_KEY, JSON.stringify(filtered));
    window.dispatchEvent(new Event(STORE_EVENT));
    window.dispatchEvent(new Event('storage'));
  } catch (err) {
    console.error('[ClinicNotice_OCR] DajeongStore 병원 일정 삭제 오류:', err);
  }
}

/**
 * LocalStorage에서 저장된 병원 일정 목록을 조회합니다.
 */
export function getStoredClinicAppointments(): ClinicAppointment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[ClinicNotice_OCR] LocalStorage 조회 오류:', err);
    return [];
  }
}

/**
 * 새 병원 일정들을 기존 LocalStorage 데이터에 병합(push)하여 영구 누적 저장합니다.
 * (새로고침 시에도 유지되며, 홈 화면 병원 일정 대시보드와 자동 연동)
 */
export function saveClinicAppointments(newAppointments: ClinicAppointment[]): ClinicAppointment[] {
  try {
    const existing = getStoredClinicAppointments();
    // 기존 아이템 수정 반영 및 신규 아이템 병합
    const newMap = new Map(newAppointments.map((a) => [a.id, a]));
    const updatedExisting = existing.map((a) => newMap.get(a.id) || a);
    const existingIds = new Set(existing.map((a) => a.id));
    const toAdd = newAppointments.filter((a) => !existingIds.has(a.id));
    const merged = [...toAdd, ...updatedExisting];

    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));

    // 브랜치 A 홈화면 대시보드 스토어에도 즉시 동기화
    syncToDajeongStore(newAppointments);

    return merged;
  } catch (err) {
    console.error('[ClinicNotice_OCR] LocalStorage 저장 오류:', err);
    return [];
  }
}

/**
 * 특정 일정 삭제
 */
export function deleteStoredClinicAppointment(id: string): ClinicAppointment[] {
  try {
    const activeSeniorId = getEffectiveSeniorId();
    const existing = getStoredClinicAppointments();
    const filtered = existing.filter((a) => a.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));

    deleteFromDajeongStore(id);
    centralStorageService.deleteHospital(id, activeSeniorId);

    return filtered;
  } catch (err) {
    console.error('[ClinicNotice_OCR] LocalStorage 삭제 오류:', err);
    return [];
  }
}
