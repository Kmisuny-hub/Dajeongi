import {
  MedicineItem,
  HospitalSchedule,
  SeniorStatus,
  CalendarType,
  UserRole,
  MedicineTimeSlot,
} from '../types';

// ============================================================================
// [다정이 중앙 스토리지 서비스 (Central Storage Service)]
// - 4대 스토리지 키 규격:
//   1. dajeongi_users: 회원/시니어/보호자 정보 테이블
//   2. dajeongi_medications: 복약 일정 및 처방약 정보 테이블
//   3. dajeongi_hospitals: 병원 예약 및 방문 일정 정보 테이블
//   4. dajeongi_logs: 복약 체크/알람/시스템 활동 로그 테이블
// ============================================================================

export const STORAGE_KEYS = {
  USERS: 'dajeongi_users',
  MEDICATIONS: 'dajeongi_medications',
  HOSPITALS: 'dajeongi_hospitals',
  LOGS: 'dajeongi_logs',
  ACTIVE_SENIOR_ID: 'dajeongi_active_senior_id',
  CURRENT_USER_ID: 'dajeongi_user_id',
  USER_ROLE: 'dajeongi_user_role',
} as const;

export interface DajeongiUser {
  id: string;
  name: string;
  phone: string;
  birthDate: string;
  calendarType: CalendarType;
  role: UserRole;
  pairCode?: string;
  guardianName?: string;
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
    // 타 탭 및 컴포넌트 실시간 동기화용 커스텀 이벤트
    window.dispatchEvent(new CustomEvent('dajeongi_storage_updated', { detail: { key } }));
    window.dispatchEvent(new Event('dajeongi_store_update'));
  } catch (err) {
    console.error(`[storageService] Failed to save key: ${key}`, err);
  }
}

// ============================================================================
// 1. Users CRUD (dajeongi_users)
// ============================================================================

export const storageService = {
  // 전체 유저 조회
  getUsers(): DajeongiUser[] {
    return getStoredItem<DajeongiUser[]>(STORAGE_KEYS.USERS, []);
  },

  // ID로 유저 조회
  getUserById(id: string): DajeongiUser | undefined {
    const users = this.getUsers();
    return users.find((u) => u.id === id);
  },

  // 유저 등록/수정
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

  // 유저 삭제
  deleteUser(id: string): void {
    const users = this.getUsers().filter((u) => u.id !== id);
    setStoredItem(STORAGE_KEYS.USERS, users);
  },

  // 시니어 목록만 조회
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
        guardianName: u.guardianName || '김자녀',
        birthDate: u.birthDate,
        calendarType: u.calendarType,
        phone: u.phone,
      }));
  },

  // ============================================================================
  // 2. Medications CRUD (dajeongi_medications)
  // ============================================================================

  // 특정 시니어(또는 전체)의 약 목록 조회 (회원 ID 필터링 강제)
  getMedications(seniorId?: string | null): MedicineItem[] {
    const all = getStoredItem<MedicineItem[]>(STORAGE_KEYS.MEDICATIONS, []);
    if (!seniorId) return all;
    return all.filter((item) => item.seniorId === seniorId);
  },

  getMedicationById(id: string): MedicineItem | undefined {
    const all = getStoredItem<MedicineItem[]>(STORAGE_KEYS.MEDICATIONS, []);
    return all.find((item) => item.id === id);
  },

  saveMedication(med: MedicineItem): void {
    const all = getStoredItem<MedicineItem[]>(STORAGE_KEYS.MEDICATIONS, []);
    const idx = all.findIndex((m) => m.id === med.id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...med };
    } else {
      all.unshift(med);
    }
    setStoredItem(STORAGE_KEYS.MEDICATIONS, all);

    // 복약 등록 로그 자동 기록
    this.addLog({
      seniorId: med.seniorId || 'unknown',
      category: 'MEDICINE',
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      message: `${med.name} (${getTimeSlotLabel(med.timeSlot)}) 등록/수정`,
    });
  },

  deleteMedication(id: string): void {
    const all = getStoredItem<MedicineItem[]>(STORAGE_KEYS.MEDICATIONS, []);
    const target = all.find((m) => m.id === id);
    const filtered = all.filter((m) => m.id !== id);
    setStoredItem(STORAGE_KEYS.MEDICATIONS, filtered);

    if (target) {
      this.addLog({
        seniorId: target.seniorId || 'unknown',
        category: 'MEDICINE',
        action: 'DELETE',
        message: `${target.name} 삭제`,
      });
    }
  },

  // 복약 여부 토글 / 체크 기록
  recordMedicationTaken(
    id: string,
    isTaken: boolean,
    takenAtTime?: string
  ): void {
    const all = getStoredItem<MedicineItem[]>(STORAGE_KEYS.MEDICATIONS, []);
    const idx = all.findIndex((m) => m.id === id);
    if (idx >= 0) {
      const med = all[idx];
      const now = new Date();
      const timeStr =
        takenAtTime ||
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dateStr = now.toISOString().split('T')[0];

      med.isTaken = isTaken;
      med.takenAt = isTaken ? timeStr : undefined;

      // history 배열 누적
      if (!med.history) med.history = [];
      const histIdx = med.history.findIndex((h) => h.date === dateStr);
      if (histIdx >= 0) {
        med.history[histIdx] = { date: dateStr, time: timeStr, isTaken };
      } else {
        med.history.push({ date: dateStr, time: timeStr, isTaken });
      }

      setStoredItem(STORAGE_KEYS.MEDICATIONS, all);

      this.addLog({
        seniorId: med.seniorId || 'unknown',
        category: 'MEDICINE',
        action: isTaken ? 'TAKEN' : 'UNTAKEN',
        message: `${med.name} 복약 ${isTaken ? '완료' : '취소'} (${timeStr})`,
      });
    }
  },

  // ============================================================================
  // 3. Hospitals CRUD (dajeongi_hospitals)
  // ============================================================================

  // 특정 시니어(또는 전체)의 병원 일정 목록 조회
  getHospitals(seniorId?: string | null): HospitalSchedule[] {
    const all = getStoredItem<HospitalSchedule[]>(STORAGE_KEYS.HOSPITALS, []);
    if (!seniorId) return all;
    return all.filter((item: any) => !item.seniorId || item.seniorId === seniorId);
  },

  getHospitalById(id: string): HospitalSchedule | undefined {
    const all = getStoredItem<HospitalSchedule[]>(STORAGE_KEYS.HOSPITALS, []);
    return all.find((item) => item.id === id);
  },

  saveHospital(hospital: HospitalSchedule & { seniorId?: string }): void {
    const all = getStoredItem<(HospitalSchedule & { seniorId?: string })[]>(
      STORAGE_KEYS.HOSPITALS,
      []
    );
    const idx = all.findIndex((h) => h.id === hospital.id);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...hospital };
    } else {
      all.unshift(hospital);
    }
    setStoredItem(STORAGE_KEYS.HOSPITALS, all);

    this.addLog({
      seniorId: hospital.seniorId || 'unknown',
      category: 'HOSPITAL',
      action: idx >= 0 ? 'UPDATE' : 'CREATE',
      message: `${hospital.hospitalName} ${hospital.department} 일정 등록/수정`,
    });
  },

  deleteHospital(id: string): void {
    const all = getStoredItem<(HospitalSchedule & { seniorId?: string })[]>(
      STORAGE_KEYS.HOSPITALS,
      []
    );
    const target = all.find((h) => h.id === id);
    const filtered = all.filter((h) => h.id !== id);
    setStoredItem(STORAGE_KEYS.HOSPITALS, filtered);

    if (target) {
      this.addLog({
        seniorId: target.seniorId || 'unknown',
        category: 'HOSPITAL',
        action: 'DELETE',
        message: `${target.hospitalName} 일정 삭제`,
      });
    }
  },

  // ============================================================================
  // 4. Logs CRUD (dajeongi_logs)
  // ============================================================================

  getLogs(seniorId?: string | null): DajeongiLog[] {
    const all = getStoredItem<DajeongiLog[]>(STORAGE_KEYS.LOGS, []);
    if (!seniorId) return all;
    return all.filter((log) => log.seniorId === seniorId);
  },

  addLog(log: Omit<DajeongiLog, 'id' | 'timestamp'>): void {
    const all = getStoredItem<DajeongiLog[]>(STORAGE_KEYS.LOGS, []);
    const newLog: DajeongiLog = {
      ...log,
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    };
    all.unshift(newLog);
    // 최대 200건 보관
    if (all.length > 200) all.length = 200;
    setStoredItem(STORAGE_KEYS.LOGS, all);
  },

  // ============================================================================
  // 5. 시연용 데모 데이터 주입 (injectDemoData) / 완전 초기화 (clearAllData)
  // ============================================================================

  injectDemoData(): void {
    console.log('[storageService] Injecting demo data for presentation...');

    const demoUsers: DajeongiUser[] = [
      {
        id: 'senior-01',
        name: '일할매',
        phone: '010-8765-4321',
        birthDate: '1954-01-01',
        calendarType: 'SOLAR',
        role: 'SENIOR',
        pairCode: '782914',
        guardianName: '김민수 (아들)',
        guardianPhone: '010-9999-8888',
        emergencyPhone: '010-8765-4321',
        batteryLevel: 92,
        isCharging: true,
        lastActiveTime: '방금 전',
        createdAt: '2026-12-01T09:00:00Z',
      },
      {
        id: 'senior-02',
        name: '이할배',
        phone: '010-5555-4444',
        birthDate: '1950-08-15',
        calendarType: 'LUNAR',
        role: 'SENIOR',
        pairCode: '314159',
        guardianName: '김민수 (아들)',
        guardianPhone: '010-9999-8888',
        emergencyPhone: '010-5555-4444',
        batteryLevel: 65,
        isCharging: false,
        lastActiveTime: '15분 전',
        createdAt: '2026-12-05T10:00:00Z',
      },
      {
        id: 'guardian-01',
        name: '김민수',
        phone: '010-9999-8888',
        birthDate: '1982-03-24',
        calendarType: 'SOLAR',
        role: 'GUARDIAN',
        createdAt: '2026-12-01T08:30:00Z',
      },
    ];

    const demoMeds: MedicineItem[] = [
      {
        id: 'med_senior01_01',
        seniorId: 'senior-01',
        name: '혈압약 (노바스크정 외 1종)',
        hospitalName: '서울아산병원 순환기내과',
        timeSlot: 'MORNING',
        scheduledTime: '08:30',
        isTaken: true,
        takenAt: '08:32',
        pills: ['노란색 원형 알약 1정 (노바스크)', '흰색 타원형 알약 1정 (디오반)'],
        dosageText: '아침 식후 30분, 1포 복용',
        precautions: '매일 같은 시간에 미온수와 함께 복용하세요.',
        registeredBy: 'GUARDIAN',
        createdAt: '2026-12-10T08:00:00Z',
        history: [
          { date: '2026-12-15', time: '08:30', isTaken: true },
          { date: '2026-12-16', time: '08:35', isTaken: true },
          { date: '2026-12-17', time: '08:28', isTaken: true },
          { date: '2026-12-18', time: '08:40', isTaken: true },
          { date: '2026-12-19', time: '08:32', isTaken: true },
          { date: '2026-12-20', time: '08:30', isTaken: true },
          { date: '2026-12-21', time: '08:32', isTaken: true },
        ],
      },
      {
        id: 'med_senior01_02',
        seniorId: 'senior-01',
        name: '관절염약 (쎄레브렉스정)',
        hospitalName: '강남세브란스 정형외과',
        timeSlot: 'LUNCH',
        scheduledTime: '12:30',
        isTaken: false,
        pills: ['노란색 캡슐 1정'],
        dosageText: '점심 식후 즉시 1캡슐',
        precautions: '위장장애 예방을 위해 식사 직후 복용하세요.',
        registeredBy: 'SENIOR',
        createdAt: '2026-12-11T12:00:00Z',
        history: [
          { date: '2026-12-19', time: '12:45', isTaken: true },
          { date: '2026-12-20', time: '12:30', isTaken: true },
        ],
      },
      {
        id: 'med_senior01_03',
        seniorId: 'senior-01',
        name: '당뇨약 및 위장보호제',
        hospitalName: '서울내과의원',
        timeSlot: 'DINNER',
        scheduledTime: '18:30',
        isTaken: false,
        pills: ['흰색 원형 알약 2정'],
        dosageText: '저녁 식후 30분',
        precautions: '식사를 거르지 마시고 복용해 주세요.',
        registeredBy: 'GUARDIAN',
        createdAt: '2026-12-12T18:00:00Z',
      },
      {
        id: 'med_senior02_01',
        seniorId: 'senior-02',
        name: '전립선 비대증 치료제',
        hospitalName: '삼성서울병원 비뇨의학과',
        timeSlot: 'BEDTIME',
        scheduledTime: '21:30',
        isTaken: false,
        pills: ['갈색 원형 알약 1정'],
        dosageText: '취침 전 1정 복용',
        precautions: '어지럼증이 발생할 수 있으니 누운 상태에서 복용하세요.',
        registeredBy: 'GUARDIAN',
        createdAt: '2026-12-12T21:00:00Z',
      },
    ];

    const demoHospitals: (HospitalSchedule & { seniorId: string })[] = [
      {
        id: 'hosp_senior01_01',
        seniorId: 'senior-01',
        hospitalName: '서울아산병원',
        department: '순환기내과',
        doctorName: '정우성 교수',
        date: '2026-12-28',
        time: '오전 10:00',
        dDay: 7,
        fastingRequired: true,
        fastingNote: '오전 8시부터 물 포함 절대 금식 (혈액검사 예정)',
        memo: '진료 전 본관 2층 채혈실 먼저 방문하기',
        location: '본관 2층 심혈관센터 3번 진료실',
        registeredBy: 'GUARDIAN',
      },
      {
        id: 'hosp_senior01_02',
        seniorId: 'senior-01',
        hospitalName: '강남세브란스병원',
        department: '정형외과',
        doctorName: '김정훈 교수',
        date: '2027-01-05',
        time: '오후 02:30',
        dDay: 15,
        fastingRequired: false,
        memo: '무릎 X-ray 촬영 후 진료실 대기',
        location: '별관 1층 관절센터',
        registeredBy: 'SENIOR',
      },
      {
        id: 'hosp_senior02_01',
        seniorId: 'senior-02',
        hospitalName: '삼성서울병원',
        department: '비뇨의학과',
        doctorName: '이동현 교수',
        date: '2026-12-24',
        time: '오전 11:30',
        dDay: 3,
        fastingRequired: false,
        memo: '처방전 3개월치 재발급 상담',
        location: '본관 3층 비뇨의학센터',
        registeredBy: 'GUARDIAN',
      },
    ];

    const demoLogs: DajeongiLog[] = [
      {
        id: 'log_01',
        seniorId: 'senior-01',
        category: 'MEDICINE',
        action: 'TAKEN',
        message: '혈압약 (노바스크정 외 1종) 아침 복약 완료',
        timestamp: '2026-12-21T08:32:00Z',
      },
      {
        id: 'log_02',
        seniorId: 'senior-01',
        category: 'HOSPITAL',
        action: 'CREATE',
        message: '서울아산병원 순환기내과 진료 일정 등록됨 (D-7)',
        timestamp: '2026-12-20T14:10:00Z',
      },
    ];

    setStoredItem(STORAGE_KEYS.USERS, demoUsers);
    setStoredItem(STORAGE_KEYS.MEDICATIONS, demoMeds);
    setStoredItem(STORAGE_KEYS.HOSPITALS, demoHospitals);
    setStoredItem(STORAGE_KEYS.LOGS, demoLogs);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SENIOR_ID, 'senior-01');
  },

  // 전체 데이터 깨끗이 비우기 (신규 가입자 테스트용)
  clearAllData(): void {
    console.log('[storageService] Clearing all demo data (Empty State)...');
    setStoredItem(STORAGE_KEYS.USERS, []);
    setStoredItem(STORAGE_KEYS.MEDICATIONS, []);
    setStoredItem(STORAGE_KEYS.HOSPITALS, []);
    setStoredItem(STORAGE_KEYS.LOGS, []);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SENIOR_ID);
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
