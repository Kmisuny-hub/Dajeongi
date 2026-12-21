import {
  MedicineItem,
  HospitalSchedule,
  SeniorStatus,
  CalendarType,
  UserRole,
  MedicineTimeSlot,
} from '../types';
import { calendarService } from './calendarService';

// ============================================================================
// [다정이 중앙 스토리지 서비스 (Central Storage Service - User Isolation)]
// - 사용자별 완전 격리 키 규격:
//   1. dajeongi_users: 회원/시니어/보호자 정보 테이블 (공통)
//   2. dajeongi_${userId}_medications: 시니어별 복약 아이템 배열
//   3. dajeongi_${userId}_hospitals: 시니어별 병원 예약 일정 배열
//   4. dajeongi_${userId}_logs: 시니어별 활동 및 복약 로그
//   5. dajeongi_${userId}_calendar: 시니어별 일자별 캘린더 복약/병원 스케줄
// ============================================================================

export const STORAGE_KEYS = {
  USERS: 'dajeongi_users',
  ACTIVE_SENIOR_ID: 'dajeongi_active_senior_id',
  CURRENT_USER_ID: 'dajeongi_user_id',
  USER_ROLE: 'dajeongi_user_role',
  // 레거시 하위 호환 키
  LEGACY_MEDICATIONS: 'dajeongi_medications',
  LEGACY_HOSPITALS: 'dajeongi_hospitals',
  LEGACY_LOGS: 'dajeongi_logs',
} as const;

export interface DajeongiUser {
  id: string; // 핸드폰번호_생년월일 (예: "01087654321_19540101")
  name: string;
  phone: string;
  birthDate: string;
  calendarType: CalendarType;
  role: UserRole;
  pairCode?: string;
  guardianName?: string; // 연결된 보호자 성함 (예: "김민수")
  guardianRelation?: string; // 가족 관계 (예: "아들")
  guardianPhone?: string;
  emergencyPhone?: string;
  batteryLevel?: number;
  isCharging?: boolean;
  lastActiveTime?: string;
  createdAt: string;
}

export interface DajeongiLog {
  id: string;
  seniorId: string;
  category: 'MEDICINE' | 'HOSPITAL' | 'SYSTEM' | 'CALL';
  action: string;
  message: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

// 헬퍼: localStorage 안전 조회 및 파싱
function getStoredItem<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch (err) {
    console.warn(`[storageService] Failed to parse key: ${key}`, err);
    return defaultValue;
  }
}

// 헬퍼: localStorage 저장 및 동기화 이벤트 발생
function setStoredItem<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent('dajeongi_storage_updated', { detail: { key } }));
    window.dispatchEvent(new Event('dajeongi_store_update'));
  } catch (err) {
    console.error(`[storageService] Failed to save key: ${key}`, err);
  }
}

/**
 * 현재 활성 시니어/사용자 ID 해석
 */
export function getEffectiveSeniorId(explicitId?: string | null): string {
  if (explicitId && explicitId.trim().length > 0) {
    if (explicitId !== 'senior_01' && explicitId !== 'senior_02') {
      return explicitId;
    }
  }
  if (typeof window !== 'undefined') {
    const active = localStorage.getItem(STORAGE_KEYS.ACTIVE_SENIOR_ID);
    if (active && active !== 'senior_01' && active !== 'senior_02') return active;

    const currentUserId =
      localStorage.getItem('dajeongi_current_user_id') ||
      localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID);
    const userRole =
      localStorage.getItem('dajeong_user_role_v4') ||
      localStorage.getItem(STORAGE_KEYS.USER_ROLE);
    if (
      userRole === 'SENIOR' &&
      currentUserId &&
      currentUserId !== 'senior_01' &&
      currentUserId !== 'senior_02'
    ) {
      return currentUserId;
    }

    // 현재 로그인된 user_info 정보로부터 복합 ID (전화번호_생년월일) 도출
    const userInfoRaw = localStorage.getItem('user_info');
    if (userInfoRaw) {
      try {
        const parsed = JSON.parse(userInfoRaw);
        if (parsed.role === 'GUARDIAN') {
          if (parsed.pairCode) {
            const cleanCode = parsed.pairCode.replace(/\D/g, '');
            return `senior_${cleanCode}`;
          }
          return '';
        }
        if (parsed?.id && parsed.id !== 'senior_01' && parsed.id !== 'senior_02') return parsed.id;
        if (parsed?.phone && parsed?.birthDate) {
          const cleanP = parsed.phone.replace(/\D/g, '');
          const cleanB = parsed.birthDate.replace(/\D/g, '');
          return `${cleanP}_${cleanB}`;
        }
      } catch {}
    }

    // dajeong_auth_session 세션 체크
    const authSessionRaw = localStorage.getItem('dajeong_auth_session');
    if (authSessionRaw) {
      try {
        const parsedAuth = JSON.parse(authSessionRaw);
        if (parsedAuth.role === 'SENIOR' && parsedAuth.phone && parsedAuth.birthDate) {
          const cleanP = parsedAuth.phone.replace(/\D/g, '');
          const cleanB = parsedAuth.birthDate.replace(/\D/g, '');
          return `${cleanP}_${cleanB}`;
        }
      } catch {}
    }

    // dajeong_senior_status_v4 체크
    const seniorRaw = localStorage.getItem('dajeong_senior_status_v4');
    if (seniorRaw) {
      try {
        const parsedSenior = JSON.parse(seniorRaw);
        if (parsedSenior?.id && parsedSenior.id !== 'senior_01' && parsedSenior.id !== 'senior_02') {
          return parsedSenior.id;
        }
      } catch {}
    }

    if (userRole === 'GUARDIAN') {
      return '';
    }
  }
  return '';
}

/**
 * 사용자별 격리 키 생성
 */
export function getUserScopedKey(
  userId: string,
  category: 'medications' | 'hospitals' | 'logs' | 'calendar'
): string {
  return `dajeongi_${userId}_${category}`;
}

// ============================================================================
// 1951-01-01 / 010-1111-1111 계정 판별 헬퍼 (01011111111 / 19510101 / 19540101 / 일할매님 / 김다정 대응)
// ============================================================================
export function isTest19510101Account(targetId?: string | null): boolean {
  if (targetId) {
    const cleanId = targetId.replace(/\D/g, '');
    if (
      cleanId.includes('01011111111') ||
      cleanId.includes('19510101') ||
      cleanId.includes('19540101') ||
      targetId.includes('010-1111-1111') ||
      targetId.includes('1951-01-01') ||
      targetId.includes('1954-01-01')
    ) {
      return true;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const userInfoRaw = localStorage.getItem('user_info');
      if (userInfoRaw) {
        const u = JSON.parse(userInfoRaw);
        const p = (u.phone || '').replace(/\D/g, '');
        const b = (u.birthDate || '').replace(/\D/g, '');
        const n = u.name || '';
        if (p === '01011111111' || b === '19510101' || b === '19540101' || n === '일할매님' || n === '김다정') {
          return true;
        }
      }
      const authRaw = localStorage.getItem('dajeong_auth_session');
      if (authRaw) {
        const a = JSON.parse(authRaw);
        const p = (a.phone || '').replace(/\D/g, '');
        const b = (a.birthDate || '').replace(/\D/g, '');
        const n = a.name || '';
        if (p === '01011111111' || b === '19510101' || b === '19540101' || n === '일할매님' || n === '김다정') {
          return true;
        }
      }
      const seniorRaw = localStorage.getItem('dajeong_senior_status_v4');
      if (seniorRaw) {
        const s = JSON.parse(seniorRaw);
        const p = (s.phone || '').replace(/\D/g, '');
        const b = (s.birthDate || '').replace(/\D/g, '');
        const n = s.name || '';
        if (p === '01011111111' || b === '19510101' || b === '19540101' || n === '일할매님' || n === '김다정') {
          return true;
        }
      }
    } catch {}
  }
  return false;
}

// ============================================================================
// 1951-01-01 / 010-1111-1111 계정 전용 안심리포트 12월 테스트 복약 데이터
// (12/1 ~ 12/22: 다먹었어요(FULL/초록), 일부 먹었어요(PARTIAL/주황), 안먹었어요(NONE/빨강) 균형 분배)
// ============================================================================
const TEST_MEDS_19510101: MedicineItem[] = [
  {
    id: 'med_19510101_morning',
    seniorId: '01011111111_19510101',
    name: '혈압·위장약',
    hospitalName: '서울아산병원 순환기내과',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: true,
    takenAt: '08:32',
    pills: ['노란색 원형 알약 1정', '흰색 타원형 1정'],
    dosageText: '1포 (노바스크정 외 1개)',
    precautions: '식후 30분, 따뜻한 물과 함께 복용',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-30T00:00:00.000Z',
    history: [
      { date: '2026-12-01', time: '08:30', isTaken: true },
      { date: '2026-12-02', time: '08:25', isTaken: true },
      { date: '2026-12-03', time: '08:35', isTaken: true },
      { date: '2026-12-04', time: '08:31', isTaken: true },
      { date: '2026-12-05', time: '08:30', isTaken: false },
      { date: '2026-12-06', time: '08:20', isTaken: true },
      { date: '2026-12-07', time: '08:40', isTaken: true },
      { date: '2026-12-08', time: '08:30', isTaken: true },
      { date: '2026-12-09', time: '08:33', isTaken: true },
      { date: '2026-12-10', time: '08:28', isTaken: true },
      { date: '2026-12-11', time: '08:30', isTaken: false },
      { date: '2026-12-12', time: '08:30', isTaken: true },
      { date: '2026-12-13', time: '08:45', isTaken: true },
      { date: '2026-12-14', time: '08:32', isTaken: true },
      { date: '2026-12-15', time: '08:29', isTaken: true },
      { date: '2026-12-16', time: '08:30', isTaken: true },
      { date: '2026-12-17', time: '08:30', isTaken: false },
      { date: '2026-12-18', time: '08:35', isTaken: true },
      { date: '2026-12-19', time: '08:30', isTaken: false },
      { date: '2026-12-20', time: '08:22', isTaken: true },
      { date: '2026-12-21', time: '08:30', isTaken: true },
      { date: '2026-12-22', time: '08:32', isTaken: true },
    ],
  },
  {
    id: 'med_19510101_lunch',
    seniorId: '01011111111_19510101',
    name: '당뇨약',
    hospitalName: '서울아산병원 내분비내과',
    timeSlot: 'LUNCH',
    scheduledTime: '12:30',
    isTaken: true,
    takenAt: '12:35',
    pills: ['흰색 원형 알약 1정'],
    dosageText: '1포 (다이아벡스정 500mg)',
    precautions: '식사 직후 복용',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-30T00:00:00.000Z',
    history: [
      { date: '2026-12-01', time: '12:30', isTaken: true },
      { date: '2026-12-02', time: '12:35', isTaken: true },
      { date: '2026-12-03', time: '12:40', isTaken: true },
      { date: '2026-12-04', time: '12:30', isTaken: true },
      { date: '2026-12-05', time: '12:30', isTaken: false },
      { date: '2026-12-06', time: '12:28', isTaken: true },
      { date: '2026-12-07', time: '12:33', isTaken: true },
      { date: '2026-12-08', time: '12:30', isTaken: false },
      { date: '2026-12-09', time: '12:31', isTaken: true },
      { date: '2026-12-10', time: '12:30', isTaken: true },
      { date: '2026-12-11', time: '12:30', isTaken: false },
      { date: '2026-12-12', time: '12:36', isTaken: true },
      { date: '2026-12-13', time: '12:30', isTaken: false },
      { date: '2026-12-14', time: '12:30', isTaken: true },
      { date: '2026-12-15', time: '12:25', isTaken: true },
      { date: '2026-12-16', time: '12:32', isTaken: true },
      { date: '2026-12-17', time: '12:30', isTaken: false },
      { date: '2026-12-18', time: '12:30', isTaken: true },
      { date: '2026-12-19', time: '12:40', isTaken: true },
      { date: '2026-12-20', time: '12:30', isTaken: true },
      { date: '2026-12-21', time: '12:30', isTaken: false },
      { date: '2026-12-22', time: '12:35', isTaken: true },
    ],
  },
  {
    id: 'med_19510101_dinner',
    seniorId: '01011111111_19510101',
    name: '관절·소염진통제',
    hospitalName: '바른정형외과의원',
    timeSlot: 'DINNER',
    scheduledTime: '18:30',
    isTaken: false,
    pills: ['분홍색 장방형 알약 1정', '주황색 캡슐 1정'],
    dosageText: '1포 (세레브렉스캡슐 외 1개)',
    precautions: '저녁 식후 즉시 복용',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-30T00:00:00.000Z',
    history: [
      { date: '2026-12-01', time: '18:30', isTaken: true },
      { date: '2026-12-02', time: '18:35', isTaken: true },
      { date: '2026-12-03', time: '18:30', isTaken: false },
      { date: '2026-12-04', time: '18:32', isTaken: true },
      { date: '2026-12-05', time: '18:30', isTaken: false },
      { date: '2026-12-06', time: '18:40', isTaken: true },
      { date: '2026-12-07', time: '18:30', isTaken: true },
      { date: '2026-12-08', time: '18:30', isTaken: false },
      { date: '2026-12-09', time: '18:30', isTaken: true },
      { date: '2026-12-10', time: '18:25', isTaken: true },
      { date: '2026-12-11', time: '18:30', isTaken: false },
      { date: '2026-12-12', time: '18:30', isTaken: true },
      { date: '2026-12-13', time: '18:45', isTaken: true },
      { date: '2026-12-14', time: '18:30', isTaken: true },
      { date: '2026-12-15', time: '18:38', isTaken: true },
      { date: '2026-12-16', time: '18:30', isTaken: true },
      { date: '2026-12-17', time: '18:30', isTaken: false },
      { date: '2026-12-18', time: '18:31', isTaken: true },
      { date: '2026-12-19', time: '18:30', isTaken: true },
      { date: '2026-12-20', time: '18:30', isTaken: true },
      { date: '2026-12-21', time: '18:30', isTaken: false },
      { date: '2026-12-22', time: '18:30', isTaken: false },
    ],
  },
];

export const storageService = {
  // ============================================================================
  // 1. Users CRUD (dajeongi_users)
  // ============================================================================

  getUsers(): DajeongiUser[] {
    return getStoredItem<DajeongiUser[]>(STORAGE_KEYS.USERS, []);
  },

  getUserById(id: string): DajeongiUser | undefined {
    const users = this.getUsers();
    return users.find((u) => u.id === id);
  },

  saveUser(user: DajeongiUser): void {
    const users = this.getUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...user };
    } else {
      users.push(user);
    }
    setStoredItem(STORAGE_KEYS.USERS, users);
  },

  deleteUser(id: string): void {
    const users = this.getUsers().filter((u) => u.id !== id);
    setStoredItem(STORAGE_KEYS.USERS, users);
  },

  getSeniors(): SeniorStatus[] {
    const users = this.getUsers();
    return users
      .filter((u) => u.role === 'SENIOR')
      .map((u) => ({
        id: u.id,
        name: u.name,
        age: u.birthDate ? calculateAge(u.birthDate) : 75,
        batteryLevel: u.batteryLevel ?? 88,
        isCharging: u.isCharging ?? false,
        lastActiveTime: u.lastActiveTime || '방금 전',
        pairCode: u.pairCode || '123456',
        emergencyPhone: u.emergencyPhone || u.phone,
        guardianName: u.guardianName || '',
        birthDate: u.birthDate,
        calendarType: u.calendarType,
        phone: u.phone,
      }));
  },

  // ============================================================================
  // 2. Medications CRUD (사용자 ID 격리: dajeongi_${userId}_medications)
  // ============================================================================

  getMedications(userId?: string | null): MedicineItem[] {
    const targetId = getEffectiveSeniorId(userId);
    const is1951Test = isTest19510101Account(targetId || userId);

    // 1951-01-01 / 010-1111-1111 테스트 계정 전용 복약 데이터 반환 및 격리 저장 보장
    if (is1951Test) {
      const testId = targetId || '01011111111_19510101';
      const scopedKey = getUserScopedKey(testId, 'medications');
      const preparedMeds = TEST_MEDS_19510101.map((m) => ({ ...m, seniorId: testId }));
      if (typeof window !== 'undefined') {
        const scopedRaw = localStorage.getItem(scopedKey);
        if (scopedRaw) {
          try {
            const parsed = JSON.parse(scopedRaw) as MedicineItem[];
            // 12월 1일~22일 히스토리가 온전히 들어있는 경우에만 사용, 부족하면 갱신
            if (
              Array.isArray(parsed) &&
              parsed.length >= 3 &&
              parsed.some((m) => m.history && m.history.length >= 20)
            ) {
              return parsed.map((m) => ({ ...m, seniorId: testId }));
            }
          } catch {}
        }
        setStoredItem(scopedKey, preparedMeds);
      }
      return preparedMeds;
    }

    if (!targetId) return [];
    const scopedKey = getUserScopedKey(targetId, 'medications');

    // 1) 사용자 전용 키에서 우선 조회 및 targetId 일치 필터링 강제
    if (typeof window !== 'undefined') {
      const scopedRaw = localStorage.getItem(scopedKey);
      if (scopedRaw) {
        try {
          const parsed = JSON.parse(scopedRaw) as MedicineItem[];
          if (Array.isArray(parsed)) {
            return parsed
              .filter((m) => m && m.seniorId === targetId)
              .map((m) => ({ ...m, seniorId: targetId }));
          }
        } catch {}
      }
    }

    // 2) 레거시 전역 키에서 targetId 일치 데이터만 엄격 조회 및 마이그레이션
    const legacyAll = getStoredItem<MedicineItem[]>(STORAGE_KEYS.LEGACY_MEDICATIONS, []);
    const matching = legacyAll
      .filter((m) => m && m.seniorId === targetId)
      .map((m) => ({ ...m, seniorId: targetId }));
    if (matching.length > 0) {
      setStoredItem(scopedKey, matching);
      return matching;
    }

    // 3) 없으면 빈 배열 반환 (신규 회원 Empty State 완전 보장)
    return [];
  },

  getMedicationById(id: string, userId?: string | null): MedicineItem | undefined {
    const meds = this.getMedications(userId);
    return meds.find((item) => item.id === id);
  },

  /**
   * 현재 시간 기준 다음에 발생하게 될 알람 정보 계산
   * - 1순위: 아직 미복용(!isTaken) 상태이며 현재 시각 이후에 예정된 가장 빠른 약
   * - 2순위: 미복용(!isTaken) 상태이지만 현재 시각 이전인 지연 복약
   * - 3순위: 오늘 약을 모두 복용했거나 전체 완료 시, 현재 시각 이후의 가장 가까운 슬롯 약
   * - 4순위: 다음 날 첫 번째 슬롯 약 (예: 내일 아침 약)
   */
  getNextScheduledMedication(userId?: string | null): {
    slot: '아침' | '점심' | '저녁' | '취침전';
    timeSlot: MedicineTimeSlot;
    scheduledTime: string;
    med: MedicineItem | null;
    allMatchingMeds: MedicineItem[];
  } {
    const meds = this.getMedications(userId);

    const slotDefaultTimes: Record<MedicineTimeSlot, string> = {
      MORNING: '08:30',
      LUNCH: '12:30',
      DINNER: '18:30',
      BEDTIME: '21:30',
    };

    const slotLabels: Record<MedicineTimeSlot, '아침' | '점심' | '저녁' | '취침전'> = {
      MORNING: '아침',
      LUNCH: '점심',
      DINNER: '저녁',
      BEDTIME: '취침전',
    };

    if (!meds || meds.length === 0) {
      return {
        slot: '아침',
        timeSlot: 'MORNING',
        scheduledTime: '08:30',
        med: null,
        allMatchingMeds: [],
      };
    }

    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const medsWithTime = meds.map((m) => {
      const timeStr = m.scheduledTime || slotDefaultTimes[m.timeSlot] || '08:30';
      const [hh, mm] = timeStr.split(':').map((v) => parseInt(v, 10) || 0);
      return {
        med: m,
        minutes: hh * 60 + mm,
        timeStr,
        slotLabel: slotLabels[m.timeSlot] || '아침',
      };
    });

    // 1순위: 미복용(!isTaken) 상태이며 현재 시각 이후(>= currentMinutes) 예정인 약 (오름차순)
    const upcomingUntaken = medsWithTime
      .filter((item) => !item.med.isTaken && item.minutes >= currentMinutes)
      .sort((a, b) => a.minutes - b.minutes);

    if (upcomingUntaken.length > 0) {
      const chosen = upcomingUntaken[0];
      const allMatching = meds.filter((m) => m.timeSlot === chosen.med.timeSlot);
      return {
        slot: chosen.slotLabel,
        timeSlot: chosen.med.timeSlot,
        scheduledTime: chosen.timeStr,
        med: chosen.med,
        allMatchingMeds: allMatching,
      };
    }

    // 2순위: 미복용(!isTaken) 상태이지만 현재 시각 이전인 지연 약 (늦은 시간대 우선)
    const overdueUntaken = medsWithTime
      .filter((item) => !item.med.isTaken)
      .sort((a, b) => b.minutes - a.minutes);

    if (overdueUntaken.length > 0) {
      const chosen = overdueUntaken[0];
      const allMatching = meds.filter((m) => m.timeSlot === chosen.med.timeSlot);
      return {
        slot: chosen.slotLabel,
        timeSlot: chosen.med.timeSlot,
        scheduledTime: chosen.timeStr,
        med: chosen.med,
        allMatchingMeds: allMatching,
      };
    }

    // 3순위: 오늘 약이 모두 완료된 경우, 현재 시각 이후의 가장 가까운 일정
    const upcomingAny = medsWithTime
      .filter((item) => item.minutes >= currentMinutes)
      .sort((a, b) => a.minutes - b.minutes);

    if (upcomingAny.length > 0) {
      const chosen = upcomingAny[0];
      const allMatching = meds.filter((m) => m.timeSlot === chosen.med.timeSlot);
      return {
        slot: chosen.slotLabel,
        timeSlot: chosen.med.timeSlot,
        scheduledTime: chosen.timeStr,
        med: chosen.med,
        allMatchingMeds: allMatching,
      };
    }

    // 4순위: 다음 날 첫 번째 약
    const sortedAll = [...medsWithTime].sort((a, b) => a.minutes - b.minutes);
    const chosen = sortedAll[0];
    const allMatching = meds.filter((m) => m.timeSlot === chosen.med.timeSlot);
    return {
      slot: chosen.slotLabel,
      timeSlot: chosen.med.timeSlot,
      scheduledTime: chosen.timeStr,
      med: chosen.med,
      allMatchingMeds: allMatching,
    };
  },

  saveMedication(med: MedicineItem, userId?: string | null): void {
    const targetId = getEffectiveSeniorId(userId || med.seniorId);
    const scopedKey = getUserScopedKey(targetId, 'medications');
    const itemWithSenior: MedicineItem = { ...med, seniorId: targetId };

    const meds = this.getMedications(targetId);
    const idx = meds.findIndex((m) => m.id === med.id);
    if (idx >= 0) {
      meds[idx] = { ...meds[idx], ...itemWithSenior };
    } else {
      meds.unshift(itemWithSenior);
    }
    setStoredItem(scopedKey, meds);

    // 레거시 전역 키도 백업 동기화
    const legacy = getStoredItem<MedicineItem[]>(STORAGE_KEYS.LEGACY_MEDICATIONS, []);
    const legacyIdx = legacy.findIndex((m) => m.id === med.id);
    if (legacyIdx >= 0) {
      legacy[legacyIdx] = { ...legacy[legacyIdx], ...itemWithSenior };
    } else {
      legacy.unshift(itemWithSenior);
    }
    setStoredItem(STORAGE_KEYS.LEGACY_MEDICATIONS, legacy);

    // 로그 기록
    this.addLog({
      seniorId: targetId,
      category: 'MEDICINE',
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      message: `${med.name} (${getTimeSlotLabel(med.timeSlot)}) 등록/수정`,
    });

    // 캘린더 복약 스케줄 자동 동기화 (시작일부터 14일치 생성)
    try {
      calendarService.generateMedicationSchedule(targetId, itemWithSenior, undefined, 14);
    } catch (err) {
      console.error('[storageService] Failed to generate calendar schedule:', err);
    }
  },

  deleteMedication(id: string, userId?: string | null): void {
    const targetId = getEffectiveSeniorId(userId);
    const scopedKey = getUserScopedKey(targetId, 'medications');

    const meds = this.getMedications(targetId);
    const target = meds.find((m) => m.id === id);
    const filtered = meds.filter((m) => m.id !== id);
    setStoredItem(scopedKey, filtered);

    // 레거시 키에서도 제거
    const legacy = getStoredItem<MedicineItem[]>(STORAGE_KEYS.LEGACY_MEDICATIONS, []);
    setStoredItem(
      STORAGE_KEYS.LEGACY_MEDICATIONS,
      legacy.filter((m) => m.id !== id)
    );

    if (target) {
      this.addLog({
        seniorId: targetId,
        category: 'MEDICINE',
        action: 'DELETE',
        message: `${target.name} 삭제`,
      });
    }
  },

  recordMedicationTaken(
    id: string,
    isTaken: boolean,
    takenAtTime?: string,
    userId?: string | null
  ): void {
    const targetId = getEffectiveSeniorId(userId);
    const scopedKey = getUserScopedKey(targetId, 'medications');

    const meds = this.getMedications(targetId);
    const idx = meds.findIndex((m) => m.id === id);
    if (idx >= 0) {
      const med = meds[idx];
      const now = new Date();
      const timeStr =
        takenAtTime ||
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dateStr = now.toISOString().split('T')[0];

      med.isTaken = isTaken;
      med.takenAt = isTaken ? timeStr : undefined;

      if (!med.history) med.history = [];
      const histIdx = med.history.findIndex((h) => h.date === dateStr);
      if (histIdx >= 0) {
        med.history[histIdx] = { date: dateStr, time: timeStr, isTaken };
      } else {
        med.history.push({ date: dateStr, time: timeStr, isTaken });
      }

      setStoredItem(scopedKey, meds);

      // 레거시 키에도 업데이트
      const legacy = getStoredItem<MedicineItem[]>(STORAGE_KEYS.LEGACY_MEDICATIONS, []);
      const legIdx = legacy.findIndex((m) => m.id === id);
      if (legIdx >= 0) {
        legacy[legIdx] = { ...med };
        setStoredItem(STORAGE_KEYS.LEGACY_MEDICATIONS, legacy);
      }

      this.addLog({
        seniorId: targetId,
        category: 'MEDICINE',
        action: isTaken ? 'TAKEN' : 'UNTAKEN',
        message: `${med.name} 복약 ${isTaken ? '완료' : '취소'} (${timeStr})`,
      });

      // 캘린더 복약 체크 동기화
      try {
        calendarService.markMedicationTakenInCalendar(
          targetId,
          dateStr,
          id,
          isTaken,
          isTaken ? timeStr : undefined
        );
      } catch (err) {
        console.error('[storageService] Failed to sync calendar taken status:', err);
      }
    }
  },

  /**
   * 복약 완료 실수 되돌리기 (Undo)
   * - 복약 상태를 isTaken = false, takenAt = undefined 로 원복
   * - 캘린더 및 신호등 실시간 원복
   */
  cancelMedicationTaken(id: string, userId?: string | null): void {
    this.recordMedicationTaken(id, false, undefined, userId);
  },

  // ============================================================================
  // 3. Hospitals CRUD (사용자 ID 격리: dajeongi_${userId}_hospitals)
  // ============================================================================

  getHospitals(userId?: string | null): HospitalSchedule[] {
    const targetId = getEffectiveSeniorId(userId);
    if (!targetId) return [];
    const scopedKey = getUserScopedKey(targetId, 'hospitals');

    if (typeof window !== 'undefined') {
      const scopedRaw = localStorage.getItem(scopedKey);
      if (scopedRaw) {
        try {
          const parsed = JSON.parse(scopedRaw) as (HospitalSchedule & { seniorId?: string })[];
          if (Array.isArray(parsed)) {
            return parsed
              .filter((h) => h && (h.seniorId === targetId || !h.seniorId))
              .map((h) => ({ ...h, seniorId: targetId }));
          }
        } catch {}
      }
    }

    const legacyAll = getStoredItem<(HospitalSchedule & { seniorId?: string })[]>(
      STORAGE_KEYS.LEGACY_HOSPITALS,
      []
    );
    const matching = legacyAll
      .filter((h) => h && (h.seniorId === targetId || !h.seniorId))
      .map((h) => ({ ...h, seniorId: targetId }));
    if (matching.length > 0) {
      setStoredItem(scopedKey, matching);
      return matching;
    }

    // 하위 호환: dajeong_hospital_schedules_v4 스토어에서 targetId 기준 병합 조회
    if (typeof window !== 'undefined') {
      const v4Raw = localStorage.getItem('dajeong_hospital_schedules_v4');
      if (v4Raw) {
        try {
          const parsedV4 = JSON.parse(v4Raw);
          if (Array.isArray(parsedV4)) {
            const v4Matching = parsedV4
              .filter((h: any) => h && (h.seniorId === targetId || !h.seniorId))
              .map((h: any) => ({ ...h, seniorId: targetId }));
            if (v4Matching.length > 0) {
              setStoredItem(scopedKey, v4Matching);
              return v4Matching;
            }
          }
        } catch {}
      }
    }

    return [];
  },

  getHospitalById(id: string, userId?: string | null): HospitalSchedule | undefined {
    const list = this.getHospitals(userId);
    return list.find((item) => item.id === id);
  },

  saveHospital(hospital: HospitalSchedule & { seniorId?: string }, userId?: string | null): void {
    const targetId = getEffectiveSeniorId(userId || hospital.seniorId);
    if (!targetId) {
      console.warn('[storageService] saveHospital: targetId is empty');
      return;
    }
    const scopedKey = getUserScopedKey(targetId, 'hospitals');
    const itemWithSenior = { ...hospital, seniorId: targetId };

    const list = this.getHospitals(targetId);
    const idx = list.findIndex((h) => h.id === hospital.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...itemWithSenior };
    } else {
      list.unshift(itemWithSenior);
    }
    setStoredItem(scopedKey, list);

    // 레거시 키 동기화
    const legacy = getStoredItem<(HospitalSchedule & { seniorId?: string })[]>(
      STORAGE_KEYS.LEGACY_HOSPITALS,
      []
    );
    const legIdx = legacy.findIndex((h) => h.id === hospital.id);
    if (legIdx >= 0) {
      legacy[legIdx] = { ...legacy[legIdx], ...itemWithSenior };
    } else {
      legacy.unshift(itemWithSenior);
    }
    setStoredItem(STORAGE_KEYS.LEGACY_HOSPITALS, legacy);

    // DAEJEONG_HOSPITALS_KEY ('dajeong_hospital_schedules_v4') 동기화
    if (typeof window !== 'undefined') {
      try {
        const v4Raw = localStorage.getItem('dajeong_hospital_schedules_v4');
        const v4List: any[] = v4Raw ? JSON.parse(v4Raw) : [];
        const v4Idx = v4List.findIndex((h: any) => h.id === hospital.id);
        if (v4Idx >= 0) {
          v4List[v4Idx] = { ...v4List[v4Idx], ...itemWithSenior };
        } else {
          v4List.unshift(itemWithSenior);
        }
        localStorage.setItem('dajeong_hospital_schedules_v4', JSON.stringify(v4List));
      } catch {}
    }

    this.addLog({
      seniorId: targetId,
      category: 'HOSPITAL',
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      message: `${hospital.hospitalName} ${hospital.department} 일정 등록/수정`,
    });

    // 캘린더 병원 예약 일정 자동 바인딩
    try {
      calendarService.addHospitalSchedule(targetId, itemWithSenior);
    } catch (err) {
      console.error('[storageService] Failed to bind hospital calendar event:', err);
    }
  },

  deleteHospital(id: string, userId?: string | null): void {
    const targetId = getEffectiveSeniorId(userId);
    const scopedKey = getUserScopedKey(targetId, 'hospitals');

    const list = this.getHospitals(targetId);
    const target = list.find((h) => h.id === id);
    const filtered = list.filter((h) => h.id !== id);
    setStoredItem(scopedKey, filtered);

    const legacy = getStoredItem<(HospitalSchedule & { seniorId?: string })[]>(
      STORAGE_KEYS.LEGACY_HOSPITALS,
      []
    );
    setStoredItem(
      STORAGE_KEYS.LEGACY_HOSPITALS,
      legacy.filter((h) => h.id !== id)
    );

    if (typeof window !== 'undefined') {
      try {
        const v4Raw = localStorage.getItem('dajeong_hospital_schedules_v4');
        if (v4Raw) {
          const v4List: any[] = JSON.parse(v4Raw);
          localStorage.setItem(
            'dajeong_hospital_schedules_v4',
            JSON.stringify(v4List.filter((h: any) => h.id !== id))
          );
        }
      } catch {}
    }

    try {
      calendarService.removeHospitalSchedule(targetId, id);
    } catch {}

    if (target) {
      this.addLog({
        seniorId: targetId,
        category: 'HOSPITAL',
        action: 'DELETE',
        message: `${target.hospitalName} 일정 삭제`,
      });
    }
  },

  // ============================================================================
  // 4. Logs CRUD (사용자 ID 격리: dajeongi_${userId}_logs)
  // ============================================================================

  getLogs(userId?: string | null): DajeongiLog[] {
    const targetId = getEffectiveSeniorId(userId);
    const scopedKey = getUserScopedKey(targetId, 'logs');

    if (typeof window !== 'undefined') {
      const scopedRaw = localStorage.getItem(scopedKey);
      if (scopedRaw) {
        try {
          const parsed = JSON.parse(scopedRaw) as DajeongiLog[];
          if (Array.isArray(parsed)) {
            return parsed.filter((log) => log && log.seniorId === targetId);
          }
        } catch {}
      }
    }

    const legacyAll = getStoredItem<DajeongiLog[]>(STORAGE_KEYS.LEGACY_LOGS, []);
    return legacyAll.filter((log) => log && log.seniorId === targetId);
  },

  addLog(log: Omit<DajeongiLog, 'id' | 'timestamp'>): void {
    const targetId = log.seniorId || getEffectiveSeniorId();
    const scopedKey = getUserScopedKey(targetId, 'logs');

    const list = this.getLogs(targetId);
    const newLog: DajeongiLog = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    };
    list.unshift(newLog);
    if (list.length > 200) list.length = 200;
    setStoredItem(scopedKey, list);

    // 레거시 전역 로그도 보관
    const legacy = getStoredItem<DajeongiLog[]>(STORAGE_KEYS.LEGACY_LOGS, []);
    legacy.unshift(newLog);
    if (legacy.length > 300) legacy.length = 300;
    setStoredItem(STORAGE_KEYS.LEGACY_LOGS, legacy);
  },

  // ============================================================================
  // 5. 시연용 데모 데이터 주입 (injectDemoData) & 초기화 (clearAllData)
  // ============================================================================

  injectDemoData(targetUserId?: string): void {
    const targetId = targetUserId || getEffectiveSeniorId();
    console.log(`[storageService] Injecting demo data for target: ${targetId}...`);

    const demoUser: DajeongiUser = {
      id: targetId,
      name: '일할매',
      phone: '010-8765-4321',
      birthDate: '1954-01-01',
      calendarType: 'SOLAR',
      role: 'SENIOR',
      pairCode: '782914',
      guardianName: '김민수',
      guardianRelation: '아들',
      guardianPhone: '010-9999-8888',
      emergencyPhone: '010-8765-4321',
      batteryLevel: 92,
      isCharging: true,
      lastActiveTime: '방금 전',
      createdAt: '2026-12-01T09:00:00Z',
    };

    const demoMeds: MedicineItem[] = [
      {
        id: `med_${targetId}_01`,
        seniorId: targetId,
        name: '소론도정 외 5개 (혈압 및 항염제)',
        hospitalName: '한국병원 내과',
        timeSlot: 'MORNING',
        scheduledTime: '08:30',
        isTaken: true,
        takenAt: '08:32',
        pills: ['흰색 원형 알약 (소론도정 5mg)', '노란색 타원형 알약 (항압제)'],
        dosageText: '아침 식후 30분, 1포 복용',
        precautions: '충분한 미온수와 함께 천천히 복용하세요.',
        registeredBy: 'GUARDIAN',
        createdAt: new Date().toISOString(),
        history: [
          {
            date: new Date().toISOString().split('T')[0],
            time: '08:32',
            isTaken: true,
          },
        ],
      },
      {
        id: `med_${targetId}_02`,
        seniorId: targetId,
        name: '시네츄라시럽 (진해거담제)',
        hospitalName: '한국병원 내과',
        timeSlot: 'LUNCH',
        scheduledTime: '12:30',
        isTaken: false,
        pills: ['갈색 시럽 1포 (15ml)'],
        dosageText: '점심 식후 30분, 1포 복용',
        precautions: '복용 전 가볍게 흔들어 드세요.',
        registeredBy: 'SENIOR',
        createdAt: new Date().toISOString(),
      },
      {
        id: `med_${targetId}_03`,
        seniorId: targetId,
        name: '위장보호제 및 진통소염제',
        hospitalName: '한국병원 내과',
        timeSlot: 'DINNER',
        scheduledTime: '18:30',
        isTaken: false,
        pills: ['초록색 캡슐 1정', '흰색 원형 알약 1정'],
        dosageText: '저녁 식후 즉시 복용',
        precautions: '속쓰림 예방을 위해 식사 후 바로 복용하세요.',
        registeredBy: 'GUARDIAN',
        createdAt: new Date().toISOString(),
      },
    ];

    // 내일 날짜 계산
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    const demoHospitals: (HospitalSchedule & { seniorId: string })[] = [
      {
        id: `hosp_${targetId}_01`,
        seniorId: targetId,
        hospitalName: '한국병원',
        department: '내과',
        doctorName: '김진료 과장',
        date: tomorrowStr,
        time: '오전 10:00',
        dDay: 1,
        memo: '진료 전 혈액검사 예정 (아침 식사 및 물 절대 금식 필수), 혈압약은 새벽 6시 전 소량의 물과 함께 복용 가능',
        location: '본관 2층 소화기내과 4번 진료실',
        registeredBy: 'GUARDIAN',
      },
    ];

    const demoLogs: DajeongiLog[] = [
      {
        id: `log_${Date.now()}_01`,
        seniorId: targetId,
        category: 'MEDICINE',
        action: 'TAKEN',
        message: '한국병원 내과 소론도정 외 5개 아침 복약 완료 🧡',
        timestamp: new Date().toISOString(),
      },
      {
        id: `log_${Date.now()}_02`,
        seniorId: targetId,
        category: 'HOSPITAL',
        action: 'CREATE',
        message: `한국병원 내과 진료 일정 등록됨 (내일 오전 10:00)`,
        timestamp: new Date().toISOString(),
      },
    ];

    this.saveUser(demoUser);
    setStoredItem(getUserScopedKey(targetId, 'medications'), demoMeds);
    setStoredItem(getUserScopedKey(targetId, 'hospitals'), demoHospitals);
    setStoredItem(getUserScopedKey(targetId, 'logs'), demoLogs);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SENIOR_ID, targetId);

    // 캘린더 연동도 자동 호출
    try {
      if (typeof window !== 'undefined' && (window as any).dajeongiCalendarService) {
        (window as any).dajeongiCalendarService.syncDemoCalendar(targetId, demoMeds, demoHospitals);
      }
    } catch {}

    window.dispatchEvent(new Event('dajeongi_store_update'));
  },

  // 특정 유저의 격리 데이터만 비우기 (신규 가입 테스트)
  clearUserData(userId: string): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(getUserScopedKey(userId, 'medications'));
    localStorage.removeItem(getUserScopedKey(userId, 'hospitals'));
    localStorage.removeItem(getUserScopedKey(userId, 'logs'));
    localStorage.removeItem(getUserScopedKey(userId, 'calendar'));
    window.dispatchEvent(new Event('dajeongi_store_update'));
  },

  // 전체 데이터 완전 초기화
  clearAllData(): void {
    console.log('[storageService] Clearing all data (Empty State)...');
    if (typeof window === 'undefined') return;
    const allUsers = this.getUsers();
    allUsers.forEach((u) => {
      this.clearUserData(u.id);
    });
    this.clearUserData('senior-01');
    this.clearUserData('senior-02');
    this.clearUserData('guardian-01');
    setStoredItem(STORAGE_KEYS.USERS, []);
    setStoredItem(STORAGE_KEYS.LEGACY_MEDICATIONS, []);
    setStoredItem(STORAGE_KEYS.LEGACY_HOSPITALS, []);
    setStoredItem(STORAGE_KEYS.LEGACY_LOGS, []);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SENIOR_ID);
    window.dispatchEvent(new Event('dajeongi_store_update'));
  },
};

function calculateAge(birthDate: string): number {
  const parts = birthDate.split('-');
  if (parts.length < 1) return 75;
  const birthYear = parseInt(parts[0], 10);
  if (isNaN(birthYear)) return 75;
  return new Date().getFullYear() - birthYear + 1;
}

function getTimeSlotLabel(slot: MedicineTimeSlot): string {
  switch (slot) {
    case 'MORNING':
      return '아침';
    case 'LUNCH':
      return '점심';
    case 'DINNER':
      return '저녁';
    case 'BEDTIME':
      return '취침 전';
    default:
      return '';
  }
}
