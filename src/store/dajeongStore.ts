import { useState, useEffect } from 'react';
import {
  MedicineItem,
  PastMedicationRecord,
  HospitalSchedule,
  SeniorStatus,
  UserRole,
  WeeklyComplianceReport,
  AppSettings,
} from '../types';
import { storageService } from '../services/storageService';
import { calendarService } from '../services/calendarService';
import { syncService } from '../services/syncService';

export const DATA_VERSION = 'v261215_clean_v5';

/**
 * 생년월일(YYYY-MM-DD 또는 YYYYMMDD) 기반 현재 연도 기준 한국식 나이 계산 (현재 연도 - 출생 연도)
 * 예: 2026년 기준 1950년생 -> 76세, 1947년생 -> 79세, 1954년생 -> 72세
 */
export function calculateKoreanAge(birthDate?: string, fallbackAge?: number): number {
  if (!birthDate) return fallbackAge || 76;
  const clean = birthDate.replace(/[^0-9]/g, '');
  if (clean.length < 4) return fallbackAge || 76;
  const birthYear = parseInt(clean.substring(0, 4), 10);
  if (isNaN(birthYear) || birthYear < 1900 || birthYear > 2100) return fallbackAge || 76;

  const now = new Date();
  const currentYear = now.getFullYear();
  const age = currentYear - birthYear;
  return age > 0 ? age : (fallbackAge || 76);
}

export const calculateAgeFromBirthDate = calculateKoreanAge;

export const SENIORS_POOL_KEY = 'dajeong_registered_seniors_pool_v2';
export const REGISTERED_USERS_KEY = 'dajeong_registered_users_v1';

export interface RegisteredUser {
  id?: string;
  name: string;
  birthDate: string; // "YYYY-MM-DD"
  phone: string; // "010-XXXX-XXXX"
  role: 'SENIOR' | 'GUARDIAN';
  calendarType?: 'SOLAR' | 'LUNAR';
  pairCode?: string;
  createdAt?: string;
}

export const INITIAL_REGISTERED_USERS: RegisteredUser[] = [
  {
    id: 'user_senior_1',
    name: '조할배',
    birthDate: '1947-05-14',
    phone: '010-1234-5678',
    role: 'SENIOR',
    calendarType: 'LUNAR',
    pairCode: '102938',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'user_senior_2',
    name: '김할매님',
    birthDate: '1947-12-10',
    phone: '010-9988-7766',
    role: 'SENIOR',
    calendarType: 'SOLAR',
    pairCode: '439201',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'user_guardian_1',
    name: '박자녀',
    birthDate: '1980-03-15',
    phone: '010-8765-4321',
    role: 'GUARDIAN',
    calendarType: 'SOLAR',
    pairCode: '102938',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const STORAGE_KEYS = {
  VERSION: 'dajeong_data_version',
  ROLE: 'dajeong_user_role_v4',
  SENIOR: 'dajeong_senior_status_v4',
  SENIORS_LIST: 'dajeong_seniors_list_v4',
  MEDICINES: 'dajeong_medicines_v9',
  HOSPITALS: 'dajeong_hospital_schedules_v4',
  SETTINGS: 'dajeong_app_settings',
  SELECTED_MED: 'dajeong_selected_med_id',
  SELECTED_HOSP: 'dajeong_selected_hosp_id',
};


export const DEFAULT_SENIOR: SeniorStatus = {
  id: '',
  name: '어르신',
  age: 76,
  batteryLevel: 80,
  isCharging: false,
  lastActiveTime: '방금 전 활동',
  pairCode: '',
  emergencyPhone: '',
  guardianName: '',
  birthDate: '1950-10-25',
  calendarType: 'LUNAR',
  phone: '',
  guardianList: [],
};

export const INITIAL_SENIORS: SeniorStatus[] = [];

export function getRegisteredSeniorsPool(): SeniorStatus[] {
  if (typeof window === 'undefined') return INITIAL_SENIORS;
  try {
    const raw = localStorage.getItem(SENIORS_POOL_KEY);
    if (raw) return JSON.parse(raw);
    localStorage.setItem(SENIORS_POOL_KEY, JSON.stringify(INITIAL_SENIORS));
  } catch {}
  return INITIAL_SENIORS;
}

export function registerSeniorToPool(senior: SeniorStatus) {
  if (typeof window === 'undefined') return;
  try {
    const pool = getRegisteredSeniorsPool();
    const idx = pool.findIndex(
      (s) => (senior.pairCode && s.pairCode === senior.pairCode) || s.id === senior.id
    );
    if (idx >= 0) {
      pool[idx] = {
        ...pool[idx],
        ...senior,
        // 기존에 연동된 guardianName/guardianList가 있고 신규 객체에 없을 때 보존
        guardianName: senior.guardianName || pool[idx].guardianName || '',
        guardianList:
          senior.guardianList && senior.guardianList.length > 0
            ? senior.guardianList
            : pool[idx].guardianList || [],
      };
    } else {
      pool.push(senior);
    }
    localStorage.setItem(SENIORS_POOL_KEY, JSON.stringify(pool));
    try {
      syncService.pushSenior(senior).catch(() => {});
    } catch {}
  } catch {}
}

export function findSeniorByPairCode(pairCode: string): SeniorStatus | null {
  if (typeof window === 'undefined') return null;
  const cleanCode = pairCode.replace(/\D/g, '');
  if (cleanCode.length !== 6) return null;
  const pool = getRegisteredSeniorsPool();
  const inPool = pool.find((s) => s.pairCode === cleanCode);
  if (inPool) return inPool;

  // 2차 탐색: 가입 회원 풀(RegisteredUser)에서 일치하는 시니어 조회 및 자동 풀 등록
  try {
    const regUsers = getRegisteredUsers();
    const matchedReg = regUsers.find((u) => u.role === 'SENIOR' && u.pairCode === cleanCode);
    if (matchedReg) {
      const seniorFromReg: SeniorStatus = {
        id: matchedReg.id || `senior_${cleanCode}`,
        name: matchedReg.name,
        age: calculateKoreanAge(matchedReg.birthDate),
        batteryLevel: 80,
        isCharging: false,
        lastActiveTime: '방금 전 활동',
        pairCode: cleanCode,
        emergencyPhone: matchedReg.phone,
        guardianName: '',
        birthDate: matchedReg.birthDate,
        calendarType: matchedReg.calendarType || 'LUNAR',
        phone: matchedReg.phone,
        guardianList: [],
      };
      registerSeniorToPool(seniorFromReg);
      return seniorFromReg;
    }
  } catch {}

  return null;
}

/**
 * 등록/가입 완료된 회원 목록 조회 (시드 유저 + 회원가입 완료 사용자)
 */
export function getRegisteredUsers(): RegisteredUser[] {
  if (typeof window === 'undefined') return INITIAL_REGISTERED_USERS;
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    let users: RegisteredUser[] = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(users) || users.length === 0) {
      users = [...INITIAL_REGISTERED_USERS];
    }

    // localStorage에 기존에 저장된 user_info 또는 dajeong_auth_session이 있다면 목록에 자동 동기화
    const userInfoRaw = localStorage.getItem('user_info');
    if (userInfoRaw) {
      try {
        const singleUser = JSON.parse(userInfoRaw);
        if (singleUser?.birthDate && singleUser?.phone && singleUser?.name) {
          const cleanP = singleUser.phone.replace(/\D/g, '');
          const cleanB = singleUser.birthDate.replace(/\D/g, '');
          const exists = users.some(
            (u) =>
              u.phone.replace(/\D/g, '') === cleanP &&
              u.birthDate.replace(/\D/g, '') === cleanB
          );
          if (!exists) {
            users.push({
              id: singleUser.id || `user_${Date.now()}`,
              name: singleUser.name,
              birthDate: singleUser.birthDate,
              phone: singleUser.phone,
              role: singleUser.role || 'SENIOR',
              calendarType: singleUser.calendarType || 'LUNAR',
              pairCode: singleUser.pairCode,
              createdAt: singleUser.createdAt || new Date().toISOString(),
            });
          }
        }
      } catch {}
    }

    const authSessionRaw = localStorage.getItem('dajeong_auth_session');
    if (authSessionRaw) {
      try {
        const sess = JSON.parse(authSessionRaw);
        if (sess?.birthDate && sess?.phone && sess?.name) {
          const cleanP = sess.phone.replace(/\D/g, '');
          const cleanB = sess.birthDate.replace(/\D/g, '');
          const exists = users.some(
            (u) =>
              u.phone.replace(/\D/g, '') === cleanP &&
              u.birthDate.replace(/\D/g, '') === cleanB
          );
          if (!exists) {
            users.push({
              id: `user_${Date.now()}`,
              name: sess.name,
              birthDate: sess.birthDate,
              phone: sess.phone,
              role: sess.role || 'SENIOR',
              calendarType: sess.calendarType || 'LUNAR',
              pairCode: sess.pairCode,
              createdAt: sess.loginAt || new Date().toISOString(),
            });
          }
        }
      } catch {}
    }

    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
    return users;
  } catch {
    return INITIAL_REGISTERED_USERS;
  }
}

/**
 * 회원가입 완료 시 사용자 정보를 가입 회원 풀에 저장/업데이트
 */
export function saveRegisteredUser(user: RegisteredUser): void {
  if (typeof window === 'undefined') return;
  try {
    const users = getRegisteredUsers();
    const cleanPhone = user.phone.replace(/\D/g, '');

    const existingIdx = users.findIndex(
      (u) => u.phone.replace(/\D/g, '') === cleanPhone
    );

    const cleanBirth = user.birthDate.replace(/\D/g, '');
    const compositeId = cleanPhone && cleanBirth ? `${cleanPhone}_${cleanBirth}` : `user_${Date.now()}`;

    const newUser: RegisteredUser = {
      ...user,
      id: user.id || (existingIdx >= 0 ? users[existingIdx].id : compositeId),
      createdAt:
        user.createdAt ||
        (existingIdx >= 0 ? users[existingIdx].createdAt : new Date().toISOString()),
    };

    if (existingIdx >= 0) {
      users[existingIdx] = { ...users[existingIdx], ...newUser };
    } else {
      users.push(newUser);
    }

    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
    try {
      syncService.pushUser(newUser).catch(() => {});
    } catch {}
  } catch {}
}

/**
 * 생년월일과 전화번호로 회원가입 완료된 회원 조회
 */
export function findRegisteredUser(birthDate: string, phone: string): RegisteredUser | null {
  const cleanBirth = birthDate.replace(/\D/g, '');
  const cleanPhone = phone.replace(/\D/g, '');

  if (!cleanBirth || !cleanPhone) return null;

  const users = getRegisteredUsers();
  return (
    users.find(
      (u) =>
        u.birthDate.replace(/\D/g, '') === cleanBirth &&
        u.phone.replace(/\D/g, '') === cleanPhone
    ) || null
  );
}

/**
 * 휴대폰 번호로 등록/가입된 회원 조회 (관리자 정책: 1개 휴대폰 번호당 1회만 가입 가능)
 */
export function findRegisteredUserByPhone(phone: string): RegisteredUser | null {
  const cleanPhone = phone.replace(/\D/g, '');
  if (!cleanPhone || cleanPhone.length < 10) return null;

  const users = getRegisteredUsers();
  return (
    users.find((u) => u.phone.replace(/\D/g, '') === cleanPhone) || null
  );
}

export const INITIAL_MEDICINES: MedicineItem[] = [];

export const INITIAL_PAST_MEDICATIONS: PastMedicationRecord[] = [];

export const INITIAL_HOSPITALS: HospitalSchedule[] = [];

const INITIAL_SETTINGS: AppSettings = {
  fontSize: 'LARGE',
  soundEnabled: true,
  vibrationEnabled: true,
  highContrast: false,
};

const INITIAL_WEEKLY_REPORT: WeeklyComplianceReport = {
  weekRange: '12월 2일(월) ~ 12월 8일(일)',
  averageRate: 91,
  targetRate: 90,
  totalTaken: 20,
  totalScheduled: 22,
  streakDays: 4,
  days: [
    { dayName: '월', dateStr: '12/02', totalCount: 3, takenCount: 3, rate: 100 },
    { dayName: '화', dateStr: '12/03', totalCount: 3, takenCount: 3, rate: 100 },
    { dayName: '수', dateStr: '12/04', totalCount: 3, takenCount: 2, rate: 67 },
    { dayName: '목', dateStr: '12/05', totalCount: 3, takenCount: 3, rate: 100 },
    { dayName: '금', dateStr: '12/06', totalCount: 3, takenCount: 3, rate: 100 },
    { dayName: '토', dateStr: '12/07', totalCount: 3, takenCount: 3, rate: 100 },
    { dayName: '일 (오늘)', dateStr: '12/08', totalCount: 3, takenCount: 1, rate: 33 },
  ],
};

const STORE_EVENT = 'dajeongi_store_update';

function notifyStoreChange() {
  window.dispatchEvent(new Event(STORE_EVENT));
}

// 클라이언트 브라우저 로컬 캐시 초기화 방지: 기존 저장된 데이터가 없는 최초 진입 시에만 기본값 세팅
function ensureStorageVersion() {
  if (typeof window === 'undefined') return;
  try {
    const savedVersion = localStorage.getItem(STORAGE_KEYS.VERSION);
    if (!savedVersion) {
      localStorage.setItem(STORAGE_KEYS.VERSION, DATA_VERSION);
      localStorage.setItem(STORAGE_KEYS.ROLE, 'SENIOR');
      localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(DEFAULT_SENIOR));
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(INITIAL_MEDICINES));
      localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(INITIAL_HOSPITALS));
    }
  } catch (e) {
    console.error('Storage version sync error:', e);
  }
}

function loadHospitalsWithSync(): HospitalSchedule[] {
  if (typeof window === 'undefined') return INITIAL_HOSPITALS;
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.HOSPITALS);
    const hospList: HospitalSchedule[] = saved ? JSON.parse(saved) : [];
    const hospIds = new Set(hospList.map((h) => h.id));

    // clinic_appointments 키에 저장된 안내문 OCR/직접등록 일정도 안전하게 자동 병합
    const rawClinic = localStorage.getItem('clinic_appointments');
    if (rawClinic) {
      const clinicList: any[] = JSON.parse(rawClinic);
      if (Array.isArray(clinicList)) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const newItems: HospitalSchedule[] = [];
        clinicList.forEach((c) => {
          if (c && c.id && !hospIds.has(c.id)) {
            const target = new Date(c.date);
            target.setHours(0, 0, 0, 0);
            const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            const memoText = c.title
              ? c.memo
                ? `${c.title} - ${c.memo}`
                : c.title
              : c.memo || '진료 및 검사';

            const isFasting = /금식|조영제|채혈|내시경/i.test(memoText);

            newItems.push({
              id: c.id,
              hospitalName: c.hospitalName || c.hospital_name || '병원',
              department: c.departmentName || c.department || '일반진료',
              date: c.date,
              time: c.time || '10:00',
              dDay: isNaN(diffDays) ? 0 : diffDays,
              fastingRequired: isFasting,
              fastingNote: isFasting ? '★주의★ 금식 지침이 있습니다' : undefined,
              memo: memoText,
              registeredBy: 'SENIOR',
            });
            hospIds.add(c.id);
          }
        });

        if (newItems.length > 0) {
          const merged = [...newItems, ...hospList];
          localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(merged));
          return merged;
        }
      }
    }

    return hospList;
  } catch (e) {
    console.error('loadHospitalsWithSync error:', e);
    return INITIAL_HOSPITALS;
  }
}

ensureStorageVersion();

export const normalizeSeniorId = (id?: string | null): string => {
  if (!id) return '';
  return id.replace(/[-_]0?(\d+)/, '_$1');
};

/**
 * 시니어 식별자(ID, 복합ID, pairCode 기반 ID)의 모든 동등 ID 집합 반환
 * 자녀와 시니어 간 홈, 약, 병원 데이터가 완벽히 매핑 연동되도록 지원
 */
export function getSeniorMatchingIds(targetSeniorId?: string | null): Set<string> {
  const ids = new Set<string>();
  if (!targetSeniorId) return ids;
  ids.add(targetSeniorId);
  ids.add(targetSeniorId.replace('_', '-'));
  ids.add(targetSeniorId.replace('-', '_'));
  ids.add(normalizeSeniorId(targetSeniorId));

  try {
    const pool = getRegisteredSeniorsPool();
    const targetInPool = pool.find(
      (s) =>
        s.id === targetSeniorId ||
        s.id.replace('_', '-') === targetSeniorId.replace('_', '-') ||
        normalizeSeniorId(s.id) === normalizeSeniorId(targetSeniorId) ||
        s.pairCode === targetSeniorId ||
        `senior_${s.pairCode}` === targetSeniorId
    );
    if (targetInPool) {
      if (targetInPool.id) ids.add(targetInPool.id);
      if (targetInPool.pairCode) {
        ids.add(`senior_${targetInPool.pairCode}`);
        ids.add(targetInPool.pairCode);
      }
      if (targetInPool.phone && targetInPool.birthDate) {
        const cleanP = targetInPool.phone.replace(/\D/g, '');
        const cleanB = targetInPool.birthDate.replace(/\D/g, '');
        if (cleanP && cleanB) ids.add(`${cleanP}_${cleanB}`);
      }
    }

    const regUsers = getRegisteredUsers();
    const targetInUsers = regUsers.find(
      (u) =>
        u.id === targetSeniorId ||
        u.pairCode === targetSeniorId ||
        `senior_${u.pairCode}` === targetSeniorId ||
        (u.phone &&
          u.birthDate &&
          `${u.phone.replace(/\D/g, '')}_${u.birthDate.replace(/\D/g, '')}` === targetSeniorId)
    );
    if (targetInUsers) {
      if (targetInUsers.id) ids.add(targetInUsers.id);
      if (targetInUsers.pairCode) {
        ids.add(`senior_${targetInUsers.pairCode}`);
        ids.add(targetInUsers.pairCode);
      }
      if (targetInUsers.phone && targetInUsers.birthDate) {
        const cleanP = targetInUsers.phone.replace(/\D/g, '');
        const cleanB = targetInUsers.birthDate.replace(/\D/g, '');
        if (cleanP && cleanB) ids.add(`${cleanP}_${cleanB}`);
      }
    }
  } catch {}

  return ids;
}

export const isMedicineForSenior = (
  m: MedicineItem,
  targetSeniorId?: string | null
): boolean => {
  if (!m) return false;
  // targetSeniorId가 지정되지 않은 경우 어떤 약도 노출하지 않음 (타 회원 유출 원천 차단)
  if (!targetSeniorId) return false;
  // 약에 seniorId가 없는 레거시 아이템은 차단
  if (!m.seniorId) return false;
  
  if (m.seniorId === targetSeniorId) return true;
  if (m.seniorId.replace('_', '-') === targetSeniorId.replace('_', '-')) return true;
  if (normalizeSeniorId(m.seniorId) === normalizeSeniorId(targetSeniorId)) return true;
  const matchIds = getSeniorMatchingIds(targetSeniorId);
  if (matchIds.has(m.seniorId)) return true;
  if (matchIds.has(m.seniorId.replace('_', '-'))) return true;
  if (matchIds.has(normalizeSeniorId(m.seniorId))) return true;
  return false;
};

export const isHospitalForSenior = (
  h: HospitalSchedule & { seniorId?: string; userId?: string },
  targetSeniorId?: string | null
): boolean => {
  if (!h) return false;
  if (!targetSeniorId) return false;
  const itemSeniorId = h.seniorId || h.userId;
  if (!itemSeniorId) return false;
  if (itemSeniorId === targetSeniorId) return true;
  if (itemSeniorId.replace('_', '-') === targetSeniorId.replace('_', '-')) return true;
  if (normalizeSeniorId(itemSeniorId) === normalizeSeniorId(targetSeniorId)) return true;
  const matchIds = getSeniorMatchingIds(targetSeniorId);
  if (matchIds.has(itemSeniorId)) return true;
  if (matchIds.has(itemSeniorId.replace('_', '-'))) return true;
  if (matchIds.has(normalizeSeniorId(itemSeniorId))) return true;
  return false;
};

export function useDajeongStore() {
  const [role, setRoleState] = useState<UserRole>(() => {
    return (localStorage.getItem(STORAGE_KEYS.ROLE) as UserRole) || 'SENIOR';
  });

  const [seniors, setSeniorsState] = useState<SeniorStatus[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const sessionStr = localStorage.getItem('dajeong_auth_session');
      const userStr = localStorage.getItem('user_info');
      const session = sessionStr ? JSON.parse(sessionStr) : null;
      const user = userStr ? JSON.parse(userStr) : null;
      const curRole = session?.role || user?.role;

      if (curRole === 'GUARDIAN') {
        const saved = localStorage.getItem(STORAGE_KEYS.SENIORS_LIST);
        const list: SeniorStatus[] = saved ? JSON.parse(saved) : [];
        // 더미 시니어 필터링: 실제로 pairCode가 있는 정상 연동 시니어만 유지
        const cleanList = list.filter(
          (s) =>
            s &&
            s.id !== 'senior_01' &&
            s.id !== 'senior_02' &&
            s.name !== '조할배' &&
            s.name !== '어르신' &&
            s.pairCode
        );

        // 현재 로그인된 자녀에게 pairCode가 있다면 해당 시니어 포함 여부 확인 및 추가
        const pairCode = session?.pairCode || user?.pairCode;
        if (pairCode) {
          const cleanCode = pairCode.replace(/\D/g, '');
          const found = findSeniorByPairCode(cleanCode);
          if (found && !cleanList.some((s) => s.pairCode === cleanCode || s.id === found.id)) {
            cleanList.unshift(found);
          }
        }

        // 로컬스토리지에 더미가 남아있었다면 클린 목록으로 갱신
        if (saved && cleanList.length !== list.length) {
          localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(cleanList));
        }

        return cleanList;
      }

      const saved = localStorage.getItem(STORAGE_KEYS.SENIORS_LIST);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [senior, setSeniorState] = useState<SeniorStatus>(() => {
    if (typeof window === 'undefined') return DEFAULT_SENIOR;
    try {
      const sessionStr = localStorage.getItem('dajeong_auth_session');
      const userStr = localStorage.getItem('user_info');
      const session = sessionStr ? JSON.parse(sessionStr) : null;
      const user = userStr ? JSON.parse(userStr) : null;
      const curRole = session?.role || user?.role;

      // 자녀(GUARDIAN) 모드일 때: activeSeniorId 또는 연동된 어르신 목록 첫 번째 사용
      if (curRole === 'GUARDIAN') {
        const cachedActiveId = localStorage.getItem('dajeongi_active_senior_id');
        const savedList = localStorage.getItem(STORAGE_KEYS.SENIORS_LIST);
        const parsedList: SeniorStatus[] = savedList
          ? JSON.parse(savedList).filter(
              (s: SeniorStatus) =>
                s &&
                s.id !== 'senior_01' &&
                s.id !== 'senior_02' &&
                s.name !== '조할배' &&
                s.name !== '어르신' &&
                s.pairCode
            )
          : [];

        if (cachedActiveId && cachedActiveId !== 'senior_01' && cachedActiveId !== 'senior_02') {
          const matched = parsedList.find(
            (s) =>
              s.id === cachedActiveId ||
              s.id.replace('_', '-') === cachedActiveId.replace('_', '-') ||
              s.pairCode === cachedActiveId
          );
          if (matched) return matched;
        }

        if (parsedList.length > 0) {
          return parsedList[0];
        }

        const pairCode = session?.pairCode || user?.pairCode;
        if (pairCode) {
          const cleanCode = pairCode.replace(/\D/g, '');
          const found = findSeniorByPairCode(cleanCode);
          if (found) return found;
        }

        // 연동된 시니어가 없는 신규 자녀: 빈 시니어 상태 반환 (더미 노출 방지)
        return {
          id: '',
          name: '',
          age: 0,
          batteryLevel: 0,
          isCharging: false,
          lastActiveTime: '',
          pairCode: '',
          emergencyPhone: '',
          guardianName: session?.name || user?.name || '',
          birthDate: '',
          calendarType: 'LUNAR',
          phone: '',
          guardianList: [],
        };
      }

      // 시니어(SENIOR) 모드일 때: user_info / session 에 저장된 본인 정보 반영
      const saved = localStorage.getItem(STORAGE_KEYS.SENIOR);
      const parsed: SeniorStatus = saved ? JSON.parse(saved) : { ...DEFAULT_SENIOR };

      if (user) {
        if (user.role === 'SENIOR' && user.name) {
          parsed.name = user.name;
        }
        if (user.birthDate) {
          parsed.birthDate = user.birthDate;
          parsed.age = calculateKoreanAge(user.birthDate);
        }
        if (user.pairCode) {
          parsed.pairCode = user.pairCode;
        }
        if (user.phone) {
          parsed.phone = user.phone;
          parsed.emergencyPhone = user.phone;
        }
      }
      if (session) {
        if (session.role === 'SENIOR' && session.name) {
          parsed.name = session.name;
        }
        if (session.birthDate) {
          parsed.birthDate = session.birthDate;
          parsed.age = calculateKoreanAge(session.birthDate);
        }
        if (session.pairCode) {
          parsed.pairCode = session.pairCode;
        }
        if (session.phone) {
          parsed.phone = session.phone;
          parsed.emergencyPhone = session.phone;
        }
      }
      return parsed;
    } catch {}
    return DEFAULT_SENIOR;
  });

  const [medicines, setMedicinesState] = useState<MedicineItem[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.MEDICINES);
    return saved ? JSON.parse(saved) : INITIAL_MEDICINES;
  });

  const [hospitals, setHospitalsState] = useState<HospitalSchedule[]>(() => {
    return loadHospitalsWithSync();
  });

  const [settings, setSettingsState] = useState<AppSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    return saved ? JSON.parse(saved) : INITIAL_SETTINGS;
  });

  const [selectedMedicineId, setSelectedMedicineIdState] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEYS.SELECTED_MED) || null;
  });

  const [selectedHospitalId, setSelectedHospitalIdState] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEYS.SELECTED_HOSP) || null;
  });

  useEffect(() => {
    const handleStorage = () => {
      const savedRole = localStorage.getItem(STORAGE_KEYS.ROLE) as UserRole;
      if (savedRole) setRoleState(savedRole);

      const savedSeniors = localStorage.getItem(STORAGE_KEYS.SENIORS_LIST);
      if (savedSeniors) setSeniorsState(JSON.parse(savedSeniors));

      const savedSenior = localStorage.getItem(STORAGE_KEYS.SENIOR);
      if (savedSenior) setSeniorState(JSON.parse(savedSenior));

      const savedMeds = localStorage.getItem(STORAGE_KEYS.MEDICINES);
      if (savedMeds) setMedicinesState(JSON.parse(savedMeds));

      const savedHosps = localStorage.getItem(STORAGE_KEYS.HOSPITALS);
      if (savedHosps) setHospitalsState(JSON.parse(savedHosps));

      const savedSettings = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (savedSettings) setSettingsState(JSON.parse(savedSettings));

      setSelectedMedicineIdState(localStorage.getItem(STORAGE_KEYS.SELECTED_MED));
      setSelectedHospitalIdState(localStorage.getItem(STORAGE_KEYS.SELECTED_HOSP));
    };

    window.addEventListener(STORE_EVENT, handleStorage);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(STORE_EVENT, handleStorage);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setRole = (newRole: UserRole) => {
    localStorage.setItem(STORAGE_KEYS.ROLE, newRole);
    localStorage.setItem('dajeongi_user_role', newRole);
    setRoleState(newRole);
    if (newRole === 'GUARDIAN') {
      const saved = localStorage.getItem(STORAGE_KEYS.SENIORS_LIST);
      const list: SeniorStatus[] = saved ? JSON.parse(saved) : [];
      const cleanList = list.filter(
        (s) =>
          s &&
          s.id !== 'senior_01' &&
          s.id !== 'senior_02' &&
          s.name !== '조할배' &&
          s.name !== '어르신' &&
          s.pairCode
      );
      setSeniorsState(cleanList);
      localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(cleanList));
      if (cleanList.length > 0) {
        setSeniorState(cleanList[0]);
        localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(cleanList[0]));
        localStorage.setItem('dajeongi_active_senior_id', cleanList[0].id);
      } else {
        localStorage.removeItem('dajeongi_active_senior_id');
        setSeniorState({
          id: '',
          name: '',
          age: 0,
          batteryLevel: 0,
          isCharging: false,
          lastActiveTime: '',
          pairCode: '',
          emergencyPhone: '',
          guardianName: '',
          birthDate: '',
          calendarType: 'LUNAR',
          phone: '',
          guardianList: [],
        });
      }
    }
    notifyStoreChange();
  };

  const switchSenior = (seniorId: string) => {
    const target = seniors.find(
      (s) => s.id === seniorId || s.id.replace('_', '-') === seniorId.replace('_', '-')
    );
    if (target) {
      setSeniorState(target);
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(target));
      localStorage.setItem('dajeongi_active_senior_id', target.id);
      notifyStoreChange();
    }
  };

  const toggleMedicineTaken = (id: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    const fullDateStr = now.toISOString().split('T')[0];

    let toggledMed: MedicineItem | undefined;

    // 동기적으로 최신 상태 계산 및 로컬스토리지 즉시 반영 (1회 클릭 즉시 전환 보장)
    const next = medicines.map((med) => {
      if (med.id === id) {
        const isTaken = !med.isTaken;
        const updatedHistory = isTaken
          ? [{ date: dateStr, time: timeStr, isTaken: true }, ...(med.history || [])]
          : (med.history || []);
        toggledMed = {
          ...med,
          isTaken,
          takenAt: isTaken ? timeStr : undefined,
          history: updatedHistory,
        };
        return toggledMed;
      }
      return med;
    });

    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
    setMedicinesState(next);

    if (toggledMed) {
      storageService.recordMedicationTaken(id, toggledMed.isTaken, toggledMed.takenAt, toggledMed.seniorId);
      calendarService.markMedicationTakenInCalendar(toggledMed.seniorId, fullDateStr, id, toggledMed.isTaken, toggledMed.takenAt);
    }

    notifyStoreChange();
  };

  const addMedicine = (item: Omit<MedicineItem, 'id' | 'createdAt'>) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MEDICINES);
      const currentMeds: MedicineItem[] = raw ? JSON.parse(raw) : [];
      const newItem: MedicineItem = {
        ...item,
        id: `med_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        history: [],
      };
      const next = [newItem, ...currentMeds];
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      setMedicinesState(next);
      try {
        syncService.pushStorageItem(STORAGE_KEYS.MEDICINES, next).catch(() => {});
      } catch {}

      // [중앙 스토리지 및 캘린더 파이프라인 자동 연동]
      storageService.saveMedication(newItem, newItem.seniorId);
      calendarService.generateMedicationSchedule(newItem.seniorId, newItem);

      notifyStoreChange();
    } catch (e) {
      console.error('addMedicine error:', e);
    }
  };

  const addMedicines = (items: Array<Omit<MedicineItem, 'id' | 'createdAt'>>) => {
    if (!items || items.length === 0) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MEDICINES);
      const currentMeds: MedicineItem[] = raw ? JSON.parse(raw) : [];
      const nowIso = new Date().toISOString();
      const newItems: MedicineItem[] = items.map((item, idx) => ({
        ...item,
        id: `med_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: nowIso,
        history: [],
      }));
      const next = [...newItems, ...currentMeds];
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      setMedicinesState(next);
      try {
        syncService.pushStorageItem(STORAGE_KEYS.MEDICINES, next).catch(() => {});
      } catch {}

      // [중앙 스토리지 및 캘린더 파이프라인 자동 연동]
      newItems.forEach((newItem) => {
        storageService.saveMedication(newItem, newItem.seniorId);
        calendarService.generateMedicationSchedule(newItem.seniorId, newItem);
      });

      notifyStoreChange();
    } catch (e) {
      console.error('addMedicines error:', e);
    }
  };

  const updateMedicine = (id: string, updates: Partial<MedicineItem>) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MEDICINES);
      const currentMeds: MedicineItem[] = raw ? JSON.parse(raw) : medicines;
      let updatedItem: MedicineItem | undefined;
      const next = currentMeds.map((m) => {
        if (m.id === id) {
          updatedItem = { ...m, ...updates };
          return updatedItem;
        }
        return m;
      });
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      setMedicinesState(next);
      try {
        syncService.pushStorageItem(STORAGE_KEYS.MEDICINES, next).catch(() => {});
      } catch {}

      if (updatedItem) {
        storageService.saveMedication(updatedItem, updatedItem.seniorId);
        calendarService.generateMedicationSchedule(updatedItem.seniorId, updatedItem);
      }

      notifyStoreChange();
    } catch (e) {
      console.error('updateMedicine error:', e);
    }
  };

  const deleteMedicine = (id: string) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MEDICINES);
      const currentMeds: MedicineItem[] = raw ? JSON.parse(raw) : medicines;
      const next = currentMeds.filter((m) => m.id !== id);
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      setMedicinesState(next);
      try {
        syncService.pushStorageItem(STORAGE_KEYS.MEDICINES, next).catch(() => {});
      } catch {}

      storageService.deleteMedication(id);

      notifyStoreChange();
    } catch (e) {
      console.error('deleteMedicine error:', e);
    }
  };

  const deleteMedicines = (ids: string[]) => {
    if (!ids || ids.length === 0) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MEDICINES);
      const currentMeds: MedicineItem[] = raw ? JSON.parse(raw) : medicines;
      const next = currentMeds.filter((m) => !ids.includes(m.id));
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      setMedicinesState(next);
      try {
        syncService.pushStorageItem(STORAGE_KEYS.MEDICINES, next).catch(() => {});
      } catch {}

      ids.forEach((id) => storageService.deleteMedication(id));

      notifyStoreChange();
    } catch (e) {
      console.error('deleteMedicines error:', e);
    }
  };

  const addHospitalSchedule = (item: Omit<HospitalSchedule, 'id'>) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HOSPITALS);
      const currentHosps: HospitalSchedule[] = raw ? JSON.parse(raw) : [];
      const newItem: HospitalSchedule = {
        ...item,
        id: `hosp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      };
      const next = [newItem, ...currentHosps];
      localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(next));
      setHospitalsState(next);
      try {
        syncService.pushStorageItem(STORAGE_KEYS.HOSPITALS, next).catch(() => {});
      } catch {}

      // [중앙 스토리지 및 캘린더 파이프라인 자동 연동]
      storageService.saveHospital(newItem, (newItem as any).seniorId);
      calendarService.addHospitalSchedule((newItem as any).seniorId, newItem);

      notifyStoreChange();
    } catch (e) {
      console.error('addHospitalSchedule error:', e);
    }
  };

  const addHospitalSchedules = (items: Array<Omit<HospitalSchedule, 'id'>>) => {
    if (!items || items.length === 0) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HOSPITALS);
      const currentHosps: HospitalSchedule[] = raw ? JSON.parse(raw) : [];
      const newItems: HospitalSchedule[] = items.map((item, idx) => ({
        ...item,
        id: `hosp_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      }));
      const next = [...newItems, ...currentHosps];
      localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(next));
      setHospitalsState(next);
      try {
        syncService.pushStorageItem(STORAGE_KEYS.HOSPITALS, next).catch(() => {});
      } catch {}

      newItems.forEach((newItem) => {
        storageService.saveHospital(newItem, (newItem as any).seniorId);
        calendarService.addHospitalSchedule((newItem as any).seniorId, newItem);
      });

      notifyStoreChange();
    } catch (e) {
      console.error('addHospitalSchedules error:', e);
    }
  };

  const updateHospitalSchedule = (id: string, updates: Partial<HospitalSchedule>) => {
    setHospitalsState((prev) => {
      const next = prev.map((h) => (h.id === id ? { ...h, ...updates } : h));
      localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  const deleteHospitalSchedule = (id: string) => {
    setHospitalsState((prev) => {
      const next = prev.filter((h) => h.id !== id);
      localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(next));
      return next;
    });
    try {
      const rawClinic = localStorage.getItem('clinic_appointments');
      if (rawClinic) {
        const list = JSON.parse(rawClinic);
        const filtered = list.filter((c: any) => c.id !== id);
        localStorage.setItem('clinic_appointments', JSON.stringify(filtered));
      }
    } catch {}
    notifyStoreChange();
  };

  const selectMedicine = (id: string | null) => {
    if (id) {
      localStorage.setItem(STORAGE_KEYS.SELECTED_MED, id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.SELECTED_MED);
    }
    setSelectedMedicineIdState(id);
    notifyStoreChange();
  };

  const selectHospital = (id: string | null) => {
    if (id) {
      localStorage.setItem(STORAGE_KEYS.SELECTED_HOSP, id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.SELECTED_HOSP);
    }
    setSelectedHospitalIdState(id);
    notifyStoreChange();
  };

  const updateSettings = (newSettings: Partial<AppSettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...newSettings };
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  const updateSeniorProfile = (profile: Partial<SeniorStatus>) => {
    let calculatedAge = profile.age;
    if (profile.birthDate && calculatedAge === undefined) {
      calculatedAge = calculateAgeFromBirthDate(profile.birthDate);
    }

    setSeniorState((prev) => {
      const next = {
        ...prev,
        ...profile,
        ...(calculatedAge !== undefined ? { age: calculatedAge } : {}),
      };
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(next));
      registerSeniorToPool(next);
      return next;
    });

    setSeniorsState((prev) => {
      const updatedList = prev.map((s) => {
        if (s.id === senior.id) {
          return {
            ...s,
            ...profile,
            ...(calculatedAge !== undefined ? { age: calculatedAge } : {}),
          };
        }
        return s;
      });
      localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(updatedList));
      return updatedList;
    });

    notifyStoreChange();
  };

  const addSenior = (newSenior: Partial<SeniorStatus>): boolean => {
    if (seniors.length >= 10) {
      return false;
    }
    const birthDate = newSenior.birthDate || '1950-10-25';
    const age = newSenior.age ?? calculateAgeFromBirthDate(birthDate);
    const item: SeniorStatus = {
      id: `senior_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: newSenior.name || '어르신',
      age,
      batteryLevel: newSenior.batteryLevel ?? 80,
      isCharging: false,
      lastActiveTime: '방금 전 활동',
      pairCode: newSenior.pairCode || String(Math.floor(100000 + Math.random() * 900000)),
      emergencyPhone: newSenior.emergencyPhone || newSenior.phone || '010-0000-0000',
      guardianName: senior.guardianName || '',
      birthDate,
      calendarType: newSenior.calendarType || 'LUNAR',
      phone: newSenior.phone || '010-0000-0000',
      guardianList: senior.guardianList || [],
    };
    const nextList = [...seniors, item].slice(0, 10);
    setSeniorsState(nextList);
    localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(nextList));
    notifyStoreChange();
    return true;
  };

  const connectSeniorByPairCode = (
    pairCode: string,
    customName?: string
  ): { success: boolean; message: string; senior?: SeniorStatus } => {
    const cleanCode = pairCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      return { success: false, message: '어르신 전용 초대코드 6자리를 정확히 입력해 주세요.' };
    }

    if (seniors.length >= 10) {
      return { success: false, message: '어르신은 최대 10명까지만 연동 가능합니다.' };
    }

    // 현재 로그인된 자녀 이름/전화번호 파악
    let currentGuardianName = '';
    let currentGuardianPhone = '';
    try {
      const sess = localStorage.getItem('dajeong_auth_session');
      if (sess) {
        const parsed = JSON.parse(sess);
        if (parsed.role === 'GUARDIAN') {
          currentGuardianName = parsed.name || '';
          currentGuardianPhone = parsed.phone || '';
        }
      }
      if (!currentGuardianName) {
        const u = localStorage.getItem('user_info');
        if (u) {
          const parsed = JSON.parse(u);
          if (parsed.role === 'GUARDIAN') {
            currentGuardianName = parsed.name || '';
            currentGuardianPhone = parsed.phone || '';
          }
        }
      }
    } catch {}

    // 더미 시니어 필터링
    const cleanExisting = seniors.filter(
      (s) =>
        s &&
        s.id !== 'senior_01' &&
        s.id !== 'senior_02' &&
        s.name !== '조할배' &&
        s.name !== '어르신' &&
        s.pairCode
    );

    // 이미 연동 목록에 존재하는 어르신인 경우: 활성 시니어로 즉시 전환 및 상태 동기화
    const existingIndex = cleanExisting.findIndex((s) => s.pairCode === cleanCode);
    if (existingIndex >= 0) {
      const existing = cleanExisting[existingIndex];
      const updated: SeniorStatus = {
        ...existing,
        ...(customName?.trim() ? { name: customName.trim() } : {}),
        ...(currentGuardianName && (!existing.guardianName || existing.guardianName === '보호자')
          ? { guardianName: currentGuardianName }
          : {}),
      };
      const nextList = [...cleanExisting];
      nextList[existingIndex] = updated;
      setSeniorsState(nextList);
      setSeniorState(updated);
      localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(nextList));
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(updated));
      localStorage.setItem('dajeongi_active_senior_id', updated.id);
      registerSeniorToPool(updated);
      notifyStoreChange();
      return {
        success: true,
        message: `${updated.name}님과 연동되었습니다! 🧡`,
        senior: updated,
      };
    }

    let target = findSeniorByPairCode(cleanCode);
    if (!target) {
      const birthDate = '1950-10-25';
      target = {
        id: `senior_${Date.now()}_${cleanCode}`,
        name: customName?.trim() || '어르신',
        age: calculateKoreanAge(birthDate),
        batteryLevel: 80,
        isCharging: false,
        lastActiveTime: '방금 전 활동',
        pairCode: cleanCode,
        emergencyPhone: '010-0000-0000',
        guardianName: currentGuardianName || senior?.guardianName || '',
        birthDate,
        calendarType: 'LUNAR',
        phone: '010-0000-0000',
        guardianList: currentGuardianName
          ? [{ id: `g_${Date.now()}`, name: currentGuardianName, relation: '자녀', phone: currentGuardianPhone || '010-0000-0000' }]
          : [],
      };
      registerSeniorToPool(target);
    } else {
      let shouldUpdate = false;
      let updatedTarget = { ...target };
      if (customName?.trim()) {
        updatedTarget.name = customName.trim();
        shouldUpdate = true;
      }
      if (currentGuardianName && (!updatedTarget.guardianName || updatedTarget.guardianName === '보호자')) {
        updatedTarget.guardianName = currentGuardianName;
        shouldUpdate = true;
      }
      if (shouldUpdate) {
        target = updatedTarget;
        registerSeniorToPool(target);
      }
    }

    // 자녀 계정에 pairCode 양방향 매핑 영구 저장
    try {
      const uRaw = localStorage.getItem('user_info');
      if (uRaw) {
        const u = JSON.parse(uRaw);
        if (u.role === 'GUARDIAN' && u.pairCode !== cleanCode) {
          u.pairCode = cleanCode;
          localStorage.setItem('user_info', JSON.stringify(u));
          saveRegisteredUser(u);
        }
      }
      const sRaw = localStorage.getItem('dajeong_auth_session');
      if (sRaw) {
        const s = JSON.parse(sRaw);
        if (s.role === 'GUARDIAN' && s.pairCode !== cleanCode) {
          s.pairCode = cleanCode;
          localStorage.setItem('dajeong_auth_session', JSON.stringify(s));
        }
      }
    } catch {}

    const nextList = [
      ...cleanExisting.filter((s) => s.id !== target.id && s.pairCode !== cleanCode),
      target,
    ].slice(0, 10);
    setSeniorsState(nextList);
    setSeniorState(target);
    localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(nextList));
    localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(target));
    localStorage.setItem('dajeongi_active_senior_id', target.id);
    notifyStoreChange();

    return {
      success: true,
      message: `${target.name}님이 성공적으로 연동되었습니다! 🧡`,
      senior: target,
    };
  };

  const setSeniorsList = (newList: SeniorStatus[]) => {
    const capped = newList.slice(0, 10);
    setSeniorsState(capped);
    localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(capped));
    if (capped.length > 0) {
      if (!capped.some((s) => s.id === senior?.id)) {
        setSeniorState(capped[0]);
        localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(capped[0]));
      }
    }
    notifyStoreChange();
  };

  const clearAllSeniors = () => {
    setSeniorsState([]);
    localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify([]));
    notifyStoreChange();
  };

  const removeSenior = (seniorId: string) => {
    const nextList = seniors.filter((s) => s.id !== seniorId && s.pairCode !== seniorId);
    setSeniorsState(nextList);
    localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(nextList));
    if (senior && (senior.id === seniorId || senior.pairCode === seniorId)) {
      const nextSenior = nextList[0] || null;
      if (nextSenior) {
        setSeniorState(nextSenior);
        localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(nextSenior));
        localStorage.setItem('dajeongi_active_senior_id', nextSenior.id);
      } else {
        localStorage.removeItem(STORAGE_KEYS.SENIOR);
        localStorage.removeItem('dajeongi_active_senior_id');
        setSeniorState({
          id: '',
          name: '',
          age: 0,
          batteryLevel: 0,
          isCharging: false,
          lastActiveTime: '',
          pairCode: '',
          emergencyPhone: '',
          guardianName: '',
          birthDate: '',
          calendarType: 'LUNAR',
          phone: '',
          guardianList: [],
        });
      }
    }
    notifyStoreChange();
  };

  const resetToDefault = () => {
    localStorage.setItem(STORAGE_KEYS.VERSION, DATA_VERSION);
    localStorage.setItem(STORAGE_KEYS.ROLE, 'SENIOR');
    localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(DEFAULT_SENIOR));
    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(INITIAL_MEDICINES));
    localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(INITIAL_HOSPITALS));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
    localStorage.removeItem(STORAGE_KEYS.SELECTED_MED);
    localStorage.removeItem(STORAGE_KEYS.SELECTED_HOSP);
    setRoleState('SENIOR');
    setSeniorsState([]);
    setSeniorState(DEFAULT_SENIOR);
    setMedicinesState(INITIAL_MEDICINES);
    setHospitalsState(INITIAL_HOSPITALS);
    setSettingsState(INITIAL_SETTINGS);
    setSelectedMedicineIdState(null);
    setSelectedHospitalIdState(null);
    notifyStoreChange();
  };

  const currentSeniorMedicines = (() => {
    if (senior?.id) {
      const fromStorage = storageService.getMedications(senior.id);
      if (fromStorage && fromStorage.length > 0) {
        return fromStorage;
      }
    }
    return medicines.filter((m) => isMedicineForSenior(m, senior?.id));
  })();

  const currentSeniorHospitals = (() => {
    if (senior?.id) {
      const fromStorage = storageService.getHospitals(senior.id);
      if (fromStorage && fromStorage.length > 0) {
        return fromStorage;
      }
    }
    return hospitals.filter((h: any) => isHospitalForSenior(h, senior?.id));
  })();

  return {
    role,
    setRole,
    seniors,
    senior,
    switchSenior,
    medicines: currentSeniorMedicines,
    allMedicines: medicines,
    pastMedications: INITIAL_PAST_MEDICATIONS.filter((p) => p.seniorId === senior.id),
    hospitals: currentSeniorHospitals,
    allHospitals: hospitals,
    settings,
    selectedMedicineId,
    selectedHospitalId,
    weeklyReport: INITIAL_WEEKLY_REPORT,
    toggleMedicineTaken,
    addMedicine,
    addMedicines,
    updateMedicine,
    deleteMedicine,
    deleteMedicines,
    addHospitalSchedule,
    addHospitalSchedules,
    updateHospitalSchedule,
    deleteHospitalSchedule,
    selectMedicine,
    selectHospital,
    updateSettings,
    updateSeniorProfile,
    addSenior,
    removeSenior,
    connectSeniorByPairCode,
    setSeniorsList,
    clearAllSeniors,
    resetToDefault,
  };
}
