export type RegisterMethod = 'direct' | 'ocr' | 'voice';

export type RegisterStep = 1 | 2 | 3 | 4;

export interface HospitalFormData {
  // 방법 선택
  method: RegisterMethod;

  // Step 1: 병원 및 진료과
  hospitalName: string;
  department: string;
  address?: string;
  telephone?: string;

  // Step 2: 일정 및 시간
  visitDate: string; // YYYY-MM-DD
  visitTime: string; // HH:mm
  isRoutine: boolean; // 정기 진료 여부
  alarmMinutesBefore: number; // 몇 분 전 알림 (예: 60, 120, 1440 등)

  // Step 3: 담당의 및 메모
  doctorName?: string;
  purpose?: string; // 진료 목적/증상
  memo?: string; // 참고 사항

  // 첨부 이미지 (처방전/영수증 등)
  attachedImage?: string;
}

export interface DepartmentOption {
  id: string;
  name: string;
  icon?: string;
  category: 'frequent' | 'internal' | 'surgery' | 'special';
}

export interface HospitalSearchResult {
  id: string;
  name: string;
  department: string;
  address: string;
  phone: string;
}
