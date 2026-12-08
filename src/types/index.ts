// =================================================================
// [다정이 (Dajeongi) 공통 데이터 타입 정의]
// 세 명의 개발자가 각자의 브랜치에서 공통으로 참조하는 핵심 모델
// =================================================================

export type UserRole = 'SENIOR' | 'GUARDIAN';

export type MedicineTimeSlot = 'MORNING' | 'LUNCH' | 'DINNER' | 'BEDTIME';

export interface MedicineItem {
  id: string;
  name: string;             // 약 명칭 (예: 혈압·당뇨약)
  hospitalName: string;     // 처방 병원 (예: 다정내과의원)
  timeSlot: MedicineTimeSlot; // 아침 / 점심 / 저녁 / 취침전
  scheduledTime: string;    // 예정 시각 (예: "08:30")
  isTaken: boolean;         // 복약 완료 여부
  takenAt?: string;         // 실제 복약 시각 (예: "08:35")
  pills: string[];          // 알약 구성 (예: ["노란색 원형 알약 1정", "흰색 타원형 1정"])
  precautions: string;      // 복약 주의사항 (예: "식사 후 30분 이내 복용")
  imageUrl?: string;        // 약봉투 또는 약 알약 사진
  registeredBy: 'SENIOR' | 'GUARDIAN'; // 등록 주체
  createdAt: string;
}

export interface HospitalSchedule {
  id: string;
  hospitalName: string;     // 병원명 (예: 서울대병원)
  department: string;       // 진료과 (예: 순환기내과)
  doctorName?: string;      // 담당의사 (예: 김다정 교수)
  date: string;             // 방문일 (예: "2026-12-15")
  time: string;             // 방문 시각 (예: "10:30")
  dDay: number;             // D-Day 계산값
  fastingRequired: boolean; // 금식 지침 여부 (채혈 검사 등)
  fastingNote?: string;     // 금식 세부 지침 (예: "전날 밤 10시부터 물 포함 금식")
  memo?: string;            // 준비물 등 메모
  guideImageUrl?: string;   // 병원 안내문 스캔 사진
  registeredBy: 'SENIOR' | 'GUARDIAN';
}

export interface SeniorStatus {
  id: string;
  name: string;             // 시니어 성함 (예: 박길순 어르신)
  age: number;              // 연령 (예: 72세)
  batteryLevel: number;     // 배터리 잔량 (예: 85%)
  isCharging: boolean;      // 충전 중 여부
  lastActiveTime: string;   // 최근 앱 접속 시각 (예: "방금 전")
  pairCode: string;         // 가족 연동용 6자리 초대코드 (예: "782914")
  emergencyPhone: string;   // 긴급 SOS 통화 번호 (예: "010-1234-5678")
  guardianName: string;     // 연결된 자녀 이름 (예: "김민수 (아들)")
}

export interface DayCompliance {
  dayName: string;          // 월, 화, 수, 목, 금, 토, 일
  dateStr: string;          // 12/04
  totalCount: number;
  takenCount: number;
  rate: number;             // 퍼센트 (0~100)
}

export interface WeeklyComplianceReport {
  weekRange: string;        // 예: "12월 2일 ~ 12월 8일"
  averageRate: number;      // 이번 주 평균 복약 성공률 (%)
  targetRate: number;       // 목표 성공률 (예: 90%)
  totalTaken: number;
  totalScheduled: number;
  streakDays: number;       // 연속 성공 일수
  days: DayCompliance[];
}
