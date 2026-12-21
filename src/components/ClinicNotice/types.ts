/**
 * =================================================================
 * [ClinicNotice] types.ts
 * 병원 진료 후 안내문 (STT / OCR / Calendar) 공통 데이터 규격 및 인터페이스
 * =================================================================
 */

/**
 * LocalStorage에 보관되는 병원 일정 공통 데이터 규격 인터페이스
 * (Key: 'clinic_appointments')
 */
export interface ClinicAppointment {
  id: string;            // crypto.randomUUID() 기반 유니크 ID
  hospitalName: string;  // 병원명
  departmentName: string;// 진료과명
  department?: string;   // 하위 호환성용 alias
  date: string;          // YYYY-MM-DD
  time: string | null;   // HH:mm (없을 경우 null 또는 '00:00')
  memo: string[];        // 주의사항 리스트
  preparation?: string[];// 하위 호환성용 alias
  source: 'stt' | 'ocr' | 'calendar'; // 생성 경로 구분자
  createdAt: string;     // ISO 8601 string
  updatedAt: string;     // ISO 8601 string
}

export const CLINIC_APPOINTMENTS_STORAGE_KEY = 'clinic_appointments';

/**
 * 개별 일정 항목
 */
export interface FutureScheduleItem {
  id: string;
  date: string;          // YYYY-MM-DD
  time: string;          // HH:MM (예: "10:40")
  content: string;       // 세부 내용 (예: "진료 및 혈액 검사")
}

/**
 * 동일 날짜 내 시간별 세부 일정 슬롯
 */
export interface ScheduleTimeSlot {
  id: string;
  time: string;          // HH:MM (예: "10:40")
  content: string;       // 세부 내용 (예: "진료 2시간 전 소변 검사")
}

/**
 * 날짜별로 그룹화된 향후 일정 카드 구조
 */
export interface DateGroupedSchedule {
  id: string;
  date: string;          // YYYY-MM-DD (예: "2026-07-18")
  slots: ScheduleTimeSlot[]; // 해당 날짜의 시간별 일정 목록 (1. [시간] [내용], 2. [시간] [내용])
}

/**
 * 제미나이(Gemini)가 안내문 이미지로부터 추출한 정형 데이터
 */
export interface ClinicNoticeExtractData {
  hospitalName: string;            // 진료병원
  departmentName: string;          // 진료과
  visitDate: string;               // 진료일 (안내문을 수령한 날짜, YYYY-MM-DD)
  futureSchedules: FutureScheduleItem[]; // 진료일 이후의 모든 예약/검사 일정 목록
  departmentNotices: string[];     // 진료과 안내사항 및 주의사항 목록
  isEditMode?: boolean;            // 기존 일정 수정 모드 여부
}

/**
 * 안내문 등록 프로세스 화면 단계
 */
export type NoticeStep = 'upload' | 'loading' | 'register_form' | 'complete';

/**
 * 제미나이 파이프라인 응답 결과
 */
export interface NoticeExtractionResult {
  success: boolean;
  data: ClinicNoticeExtractData | null;
  errorMessage?: string;
}
