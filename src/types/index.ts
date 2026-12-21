// =================================================================
// [다정이 (Dajeongi) 공통 데이터 타입 정의 - 3인 협업 표준 모델]
// 세 명의 개발자(A, B, C)가 각자 브랜치에서 공통으로 참조하는 핵심 모델
// =================================================================

export type CalendarType = 'SOLAR' | 'LUNAR';

export type UserRole = 'SENIOR' | 'GUARDIAN';

export type FontSizeOption = 'NORMAL' | 'LARGE' | 'XLARGE';

export type MedicineTimeSlot = 'MORNING' | 'LUNCH' | 'DINNER' | 'BEDTIME';

export type TrafficLightStatus = 'GRAY' | 'RED' | 'ORANGE' | 'GREEN' | 'EMPTY';

export interface TimeSlotInfo {
  slot: MedicineTimeSlot;
  label: string;
  defaultTime: string;
}

export interface MedicineHistoryItem {
  date: string;       // "2026-12-08"
  time: string;       // "08:32"
  isTaken: boolean;   // 복약 성공 여부
}

export interface MedicinePhotoItem {
  imageUrl: string;
  dosageText: string;
  pillName?: string;
}

export interface MedicineItem {
  id: string;
  seniorId?: string;          // 시니어 ID (예: 'senior_01', 'senior_02')
  name: string;               // 약 명칭 (예: 혈압·위장약 / 소론도정 외 5개)
  hospitalName: string;       // 처방 병원 (예: 서울아산병원 순환기내과)
  timeSlot: MedicineTimeSlot; // 아침 / 점심 / 저녁 / 취침전
  scheduledTime: string;      // 예정 시각 (예: "08:30")
  isTaken: boolean;           // 오늘 복약 완료 여부
  takenAt?: string;           // 실제 복약 시각 (예: "08:32")
  isOverdue?: boolean;        // 복용 시간 1시간 초과 여부 플래그
  pills: string[];            // 알약 구성 (예: ["노란색 원형 알약 1정", "흰색 타원형 1정"])
  dosageText?: string;        // 투약량 문구 (예: "1포 (소론도정 외 3개)")
  photoItems?: MedicinePhotoItem[]; // 복수 약 사진 및 개별 투약량 정보
  precautions: string;        // 복약 주의사항 (예: "식후 30분, 따뜻한 물과 함께 복용")
  imageUrl?: string;          // 약봉투 또는 약 알약 사진
  registeredBy: 'SENIOR' | 'GUARDIAN'; // 등록 주체
  createdAt: string;
  history?: MedicineHistoryItem[];     // 최근 복약 기록 로그
  startDate?: string;                  // 복용 시작일 (예: "2026-12-22")
  endDate?: string;                    // 복용 종료일 (예: "2026-12-24" 또는 "계속 복용")
  intakePeriod?: string;               // 복용 기간 텍스트 (예: "2026-12-22 ~ 2026-12-24 (3일)")
  durationDays?: number;               // 복용 일수 (예: 3)
}

export interface PastMedicationRecord {
  id: string;
  seniorId?: string;          // 시니어 ID (예: 'senior_01', 'senior_02')
  hospitalName: string;       // 병원명 (예: 현성의원)
  startDate: string;          // 복용 시작일 (예: "2026/12/01")
  endDate: string;            // 복용 완료일 (예: "2026/12/03")
  medicines: string[];        // 처방 약 목록 (예: ["페니라민정", "알레스틴정", ...])
}

export interface HospitalSchedule {
  id: string;
  userId?: string;            // 회원 식별자 (핸드폰번호_생년월일: 예: "01087654321_19540101")
  seniorId?: string;          // 하위 호환용 시니어 식별자
  hospitalName: string;       // 병원명 (예: 서울대학교병원 본원)
  department: string;         // 진료과 (예: 순환기내과)
  doctorName?: string;        // 담당의사 (예: 김다정 교수)
  date: string;               // 방문일 (예: "2026-12-15")
  time: string;               // 방문 시각 (예: "10:30")
  dDay: number;               // D-Day 계산값
  memo?: string;              // 통합 안내 메모 (금식 지침, 주의사항, 준비물 등 통합)
  fastingRequired?: boolean;  // 하위 호환용 (권장: memo 필드로 통합)
  fastingNote?: string;       // 하위 호환용 (권장: memo 필드로 통합)
  location?: string;          // 병원 내 위치 (예: 본관 2층 심혈관센터)
  guideImageUrl?: string;     // 병원 안내문 스캔 사진
  registeredBy: 'SENIOR' | 'GUARDIAN';
}

export interface SeniorStatus {
  id: string;                 // 시니어 식별자 (핸드폰번호_생년월일: 예: "01087654321_19540101")
  name: string;               // 시니어 성함 (예: 박길순 어르신)
  age: number;                // 연령 (예: 72세)
  batteryLevel: number;       // 배터리 잔량 (예: 88%)
  isCharging: boolean;        // 충전 중 여부
  lastActiveTime: string;     // 최근 앱 접속 시각 (예: "방금 전")
  pairCode: string;           // 가족 연동용 6자리 초대코드 (예: "782914")
  emergencyPhone: string;     // 긴급 SOS 통화 번호 (예: "010-8765-4321")
  guardianName: string;       // 연결된 자녀 성함 (예: "김민수")
  guardianRelation?: string;  // 가족 관계 (예: "아들")
  guardianList?: { id: string; name: string; relation: string; phone: string }[];
  birthDate?: string;         // 생년월일 (예: "1954-10-25")
  calendarType?: CalendarType;// 양력/음력 구분
  phone?: string;             // 연락처 (예: "010-1234-5678")
}

export interface AppSettings {
  fontSize: FontSizeOption;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  highContrast: boolean;
}

export interface DayCompliance {
  dayName: string;            // 월, 화, 수, 목, 금, 토, 일
  dateStr: string;            // 12/04
  totalCount: number;
  takenCount: number;
  rate: number;               // 퍼센트 (0~100)
}

export interface WeeklyComplianceReport {
  weekRange: string;          // 예: "12월 2일 ~ 12월 8일"
  averageRate: number;        // 이번 주 평균 복약 성공률 (%)
  targetRate: number;         // 목표 성공률 (예: 90%)
  totalTaken: number;
  totalScheduled: number;
  streakDays: number;         // 연속 성공 일수
  days: DayCompliance[];
}
