/**
 * =================================================================
 * [ClinicNotice_OCR] types.ts
 * 병원 안내문 OCR 파이프라인 데이터 모델 및 저장 규격 정의
 * =================================================================
 */

// 단어 짝 (영문 -> 국문 번역)
export interface WordPair {
  en: string;
  ko: string;
}

// 개별 예약/검사 항목 (Gemini 원시 추출 데이터)
export interface RawAppointment {
  date_raw: string | null;            // 예: "11/9(토)", "2024.11.09"
  relative_raw: string | null;        // 예: "3개월 후"
  arrival_time_raw: string | null;    // 예: "10:30", "오후 4:00"
  exam_time_raw: string | null;       // 예: "10:50"
  meridiem_on_paper?: '오전' | '오후' | 'AM' | 'PM' | null; // 종이에 적힌 표시 ("오전" | "오후" | "AM" | "PM" | null)
  title_original: string | null;      // 예: "CT: Abdomen (Contrast)"
  word_pairs: WordPair[];
  source_text: string | null;
}

// 주의사항 (Gemini 원시 추출 데이터)
export interface RawCaution {
  text: string;
  kinds: ('marked' | 'time_action' | 'bring_item' | string)[];
  source_text: string;
}

// Gemini 호출 A (전체 읽기) 응답 스키마
export interface GeminiResponseA {
  is_hospital_notice: boolean;
  hospital_name: {
    value: string | null;
    source_text: string | null;
  } | null;
  department: {
    value: string | null;
    source_text: string | null;
  } | null;
  visit_date: {
    raw: string | null;
    source_text: string | null;
  } | null;
  appointments: RawAppointment[];
  cautions: RawCaution[];
}

// Gemini 호출 B (확인용 읽기) 응답 스키마
export interface GeminiResponseB {
  appointments: {
    date_raw: string | null;
    relative_raw: string | null;
    arrival_time_raw: string | null;
    exam_time_raw: string | null;
    meridiem_on_paper?: '오전' | '오후' | 'AM' | 'PM' | null;
    word_pairs: WordPair[];
    source_text?: string | null;
  }[];
}

// 화면 렌더링용 개별 일정 아이템
export interface ViewAppointmentItem {
  id: string;                         // 고유 식별자 (예: "appt_1")
  time: string | null;                // "10:30" (시각이 없으면 null)
  title: string | null;               // "CT: 복부 (조영제)"
  memo: string | null;                // 사용자 메모
  flagReason?: string | null;         // "꼭 확인해 주세요" 세부 사유
  check: {
    time: boolean;                    // 시간 불일치 시 true
    title: boolean;                   // 번역 불일치 시 true
  };
  cautions: RawCaution[];
  rawSource?: RawAppointment;
  isManual?: boolean;                 // 사용자가 직접 추가한 일정 여부 (true면 파란글씨 제외)
}

// 화면 렌더링용 날짜 그룹
export interface ViewDay {
  id: string;                         // 예: "day_2024-11-09"
  date: string;                       // YYYY-MM-DD
  label: string;                      // 탭 표시용 라벨 (예: "11/9 (토)")
  full: string;                       // 예: "2024년 11월 9일 (토)"
  short: string;                      // 예: "11월 9일"
  date_estimated: boolean;            // 상대 날짜 계산 여부 ("3개월 후")
  appointments: ViewAppointmentItem[];
}

// 화면 렌더링용 최종 파이프라인 결과 데이터
export interface NoticeViewData {
  is_hospital_notice: boolean;
  hospital_name: {
    value: string;
    check: boolean;
  };
  department: {
    value: string;
    check: boolean;
  };
  visit_date: {
    value: string;                    // YYYY-MM-DD 또는 ""
    check: boolean;                   // 진료일 누락 시 true
  };
  days: ViewDay[];
  common_cautions: RawCaution[];
  no_appointments: boolean;
}

// LocalStorage ('clinic_appointments') 최종 저장 규격
export interface ClinicAppointment {
  id: string;                         // uuid 또는 timestamp 기반 고유값
  hospital_name: string;
  department: string;
  date: string;                       // YYYY-MM-DD
  time: string | null;                // HH:MM (24시간제)
  title: string;
  memo: string | null;
  is_estimated: boolean;              // 상대 날짜 계산 여부 ("3개월 후")
  check_status: {
    time: boolean;                    // 두 번 읽기 불일치 시 true
    title: boolean;                   // 번역 실패 시 true
  };
  cautions: {
    text: string;
    kinds: string[];
  }[];
  // 상위/타 모듈 호환성용 optional fields
  hospitalName?: string;
  departmentName?: string;
  source?: 'stt' | 'ocr' | 'calendar';
  createdAt?: string;
  updatedAt?: string;
  preparation?: string[];
}
