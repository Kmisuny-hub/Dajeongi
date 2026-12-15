/**
 * =================================================================
 * [ClinicNotice_STT] storageService.ts
 * LocalStorage 기반 병원 일정 격리 데이터 저장소 관리
 * Key: 'clinic_appointments'
 * =================================================================
 */

import { ClinicAppointment, CLINIC_APPOINTMENTS_STORAGE_KEY } from '../types';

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
    return updated;
  } catch (error) {
    console.error('[ClinicNotice_STT] LocalStorage 저장 오류:', error);
    throw error;
  }
}
