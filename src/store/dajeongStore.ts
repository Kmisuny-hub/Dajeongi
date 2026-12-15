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

export const DATA_VERSION = 'v261210_scenario_v5';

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


export const INITIAL_SENIORS: SeniorStatus[] = [
  {
    id: 'senior_01',
    name: '박할매',
    age: 76,
    batteryLevel: 70,
    isCharging: false,
    lastActiveTime: '3시간 전 마지막 활동',
    pairCode: '782914',
    emergencyPhone: '010-8765-4321',
    guardianName: '김자녀',
    guardianList: [
      { id: 'g_1', name: '김자녀', relation: '딸', phone: '010-8765-4321' },
      { id: 'g_2', name: '김다정', relation: '아들', phone: '010-2345-6789' },
    ],
  },
  {
    id: 'senior_02',
    name: '조할배',
    age: 79,
    batteryLevel: 85,
    isCharging: true,
    lastActiveTime: '20분 전 활동',
    pairCode: '439201',
    emergencyPhone: '010-9988-7766',
    guardianName: '김자녀',
    guardianList: [
      { id: 'g_1', name: '김자녀', relation: '딸', phone: '010-8765-4321' },
    ],
  },
];

export const INITIAL_MEDICINES: MedicineItem[] = [
  // ---------------------------------------------------------------------------------------------------
  // 1. 박할매: 아침, 점심, 저녁, 자기 전 등록 (아침 복용 완료 / 점심 3개 중 2개만 복용 / 저녁·자기전 아직 미도래)
  // [PPT 슬라이드 2-3 명세 및 첨부 약 실물 사진 반영]
  // ---------------------------------------------------------------------------------------------------
  {
    id: 'med_01',
    seniorId: 'senior_01',
    name: '소론도정 외 5개',
    hospitalName: '한국병원 방사선과',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: true,
    takenAt: '08:32',
    pills: ['소론도정 1정', '위보호제 1정', '진해거담제 1포'],
    dosageText: '1포 (소론도정 외 3개)',
    photoItems: [
      {
        imageUrl: '/images/medicines/morning_pills.png',
        dosageText: '1포 (소론도정 외 3개)',
      },
      {
        imageUrl: '/images/medicines/syrup_pouch.png',
        dosageText: '1포 (시네츄라시럽)',
      },
    ],
    precautions: '아침 식전 30분, 충분한 물과 함께 복용하세요.',
    imageUrl: '/images/medicines/morning_pills.png',
    registeredBy: 'SENIOR',
    createdAt: '2026-12-08T08:00:00Z',
    history: [
      { date: '12/09', time: '08:32', isTaken: true },
      { date: '12/08', time: '08:30', isTaken: true },
      { date: '12/07', time: '08:29', isTaken: true },
    ],
  },
  {
    id: 'med_02',
    seniorId: 'senior_01',
    name: '혈압약 & 고지혈증약',
    hospitalName: '한국병원 내과',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: true,
    takenAt: '08:32',
    pills: ['주황색 타원형 1정 (아모디핀)', '분홍색 원형 1정 (리피토)'],
    dosageText: '2정 (혈압약 및 고지혈증약)',
    imageUrl: '/images/medicines/morning_pills.png',
    precautions: '식후 즉시 복용, 어지러움이 생길 수 있으니 천천히 일어나세요.',
    registeredBy: 'SENIOR',
    createdAt: '2026-12-08T08:00:00Z',
    history: [
      { date: '12/09', time: '08:32', isTaken: true },
      { date: '12/08', time: '08:31', isTaken: true },
    ],
  },
  {
    id: 'med_03_1',
    seniorId: 'senior_01',
    name: '관절 소염진통제 외 2개',
    hospitalName: '다정정형외과의원',
    timeSlot: 'LUNCH',
    scheduledTime: '12:30',
    isTaken: true, // 점심 3개 중 1번째 복용
    takenAt: '12:40',
    pills: ['갈색 캡슐 1정 (소염진통)'],
    dosageText: '1포 (소염진통 외 1개)',
    imageUrl: '/images/medicines/morning_pills.png',
    precautions: '식사 도중 또는 식사 직후 복용 (빈속 복용 시 속쓰림 주의)',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [{ date: '12/09', time: '12:40', isTaken: true }],
  },
  {
    id: 'med_03_2',
    seniorId: 'senior_01',
    name: '시네츄라시럽',
    hospitalName: '다정정형외과의원',
    timeSlot: 'LUNCH',
    scheduledTime: '12:30',
    isTaken: true, // 점심 3개 중 2번째 복용
    takenAt: '12:40',
    pills: ['시네츄라시럽 15mL'],
    dosageText: '1포 (시네츄라시럽 15mL)',
    imageUrl: '/images/medicines/syrup_pouch.png',
    precautions: '식후 충분한 물과 함께 복용',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [{ date: '12/09', time: '12:40', isTaken: true }],
  },
  {
    id: 'med_03_3',
    seniorId: 'senior_01',
    name: '위장보호제',
    hospitalName: '다정정형외과의원',
    timeSlot: 'LUNCH',
    scheduledTime: '12:30',
    isTaken: false, // 점심 3개 중 3번째 미복용 -> 일부 복용(주황 세모)
    pills: ['흰색 원형 1정'],
    dosageText: '1정 (위장보호제)',
    imageUrl: '/images/medicines/morning_pills.png',
    precautions: '식후 복용',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [],
  },
  {
    id: 'med_04',
    seniorId: 'senior_01',
    name: '저녁 당뇨 혈당조절약 외 1개',
    hospitalName: '한국내과의원',
    timeSlot: 'DINNER',
    scheduledTime: '20:00',
    isTaken: false,
    isOverdue: false, // 저녁은 아직 도래하지 않음 -> 진한 회색 동그라미
    pills: ['작은 흰색 원형 1정 (다이아벡스 500mg)'],
    dosageText: '1포 (다이아벡스 외 1개)',
    imageUrl: '/images/medicines/morning_pills.png',
    precautions: '저녁 식사 시작 직전 또는 식후 즉시 복용 (저혈당 증세 주의)',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [],
  },
  {
    id: 'med_05',
    seniorId: 'senior_01',
    name: '수면 유도 및 진정제',
    hospitalName: '온누리신경과의원',
    timeSlot: 'BEDTIME',
    scheduledTime: '22:00',
    isTaken: false,
    isOverdue: false, // 자기 전 아직 도래하지 않음 -> 진한 회색 동그라미
    pills: ['파란색 타원형 1정'],
    dosageText: '1정 (진정제)',
    imageUrl: '/images/medicines/morning_pills.png',
    precautions: '취침 30분 전 복용',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [],
  },

  // ---------------------------------------------------------------------------------------------------
  // 2. 조할배: 아침, 저녁 등록 (아침 1시간 초과 아직 미복용 / 저녁 아직 미도래 / 점심, 자기 전 없음)
  // ---------------------------------------------------------------------------------------------------
  {
    id: 'med_06',
    seniorId: 'senior_02',
    name: '혈압약 & 전립선 치료제',
    hospitalName: '대한병원 비뇨기과',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: false,
    isOverdue: true, // 아침 약을 아직도 복용하지 않았다 (1시간 초과 지연) -> 빨간색 느낌표
    pills: ['하늘색 원형 1정 (하루날디)', '흰색 타원형 1정 (노바스크)'],
    precautions: '아침 식후 복용, 충분한 물과 함께 섭취하세요.',
    imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=400&q=80',
    registeredBy: 'SENIOR',
    createdAt: '2026-12-08T08:00:00Z',
    history: [],
  },
  {
    id: 'med_07',
    seniorId: 'senior_02',
    name: '위장약 & 소화효소제',
    hospitalName: '한국병원 내과',
    timeSlot: 'DINNER',
    scheduledTime: '20:00',
    isTaken: false,
    isOverdue: false, // 저녁은 아직 도래하지 않음 -> 진한 회색 동그라미
    pills: ['원형 황색 1정 (스토가)'],
    precautions: '저녁 식사 후 복용',
    imageUrl: '',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [],
  },
];

export const INITIAL_PAST_MEDICATIONS: PastMedicationRecord[] = [
  // 1. 박할매 (senior_01) - PPT 슬라이드 5 명세 반영
  {
    id: 'past_01',
    seniorId: 'senior_01',
    hospitalName: '현성의원',
    startDate: '2026/12/01',
    endDate: '2026/12/03',
    medicines: [
      '페니라민정',
      '알레스틴정',
      '베아놀점안액0.1%',
      '알러쿨점안액0.1%',
    ],
  },
  {
    id: 'past_02',
    seniorId: 'senior_01',
    hospitalName: '대한병원 이비인후과',
    startDate: '2026/11/18',
    endDate: '2026/11/24',
    medicines: [
      '뮤코펙트정',
      '코대원포르테시럽',
      '세파클러캡슐250mg',
    ],
  },
  {
    id: 'past_03',
    seniorId: 'senior_01',
    hospitalName: '한국병원 정형외과',
    startDate: '2026/10/05',
    endDate: '2026/10/12',
    medicines: [
      '록소닌정',
      '에페리손정',
      '레바미피드정',
    ],
  },

  // 2. 조할배 (senior_02)
  {
    id: 'past_04',
    seniorId: 'senior_02',
    hospitalName: '서울비뇨기과의원',
    startDate: '2026/12/02',
    endDate: '2026/12/05',
    medicines: [
      '하루날디정0.2mg',
      '유로시트라씨산',
    ],
  },
  {
    id: 'past_05',
    seniorId: 'senior_02',
    hospitalName: '한국병원 내과',
    startDate: '2026/11/10',
    endDate: '2026/11/17',
    medicines: [
      '가스모틴정5mg',
      '스토가정10mg',
    ],
  },
];

export const INITIAL_HOSPITALS: HospitalSchedule[] = [
  {
    id: 'hosp_01',
    hospitalName: '한국병원',
    department: '정형외과',
    doctorName: '박원장',
    date: '2026-12-09', // 오늘 수요일
    time: '09:00',
    dDay: 0,
    fastingRequired: false,
    location: '본관 1층 정형외과 외래',
    memo: '무릎 엑스레이 촬영 및 물리치료',
    guideImageUrl: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=400&q=80',
    registeredBy: 'SENIOR',
  },
  {
    id: 'hosp_02',
    hospitalName: '대한병원',
    department: '이비인후과',
    doctorName: '최과장',
    date: '2026-12-09', // 오늘 수요일
    time: '14:20',
    dDay: 0,
    fastingRequired: false,
    location: '신관 3층 이비인후과 진료실 2',
    memo: '귀 내시경 및 청력 재검사',
    registeredBy: 'GUARDIAN',
  },
  {
    id: 'hosp_03',
    hospitalName: '한국병원',
    department: '내과',
    doctorName: '이진우 과장',
    date: '2026-12-10', // 목요일
    time: '16:00',
    dDay: 1,
    fastingRequired: false,
    location: '본관 2층 내과 1진료실',
    memo: '혈압약 30일분 재처방 및 혈압 체크',
    registeredBy: 'GUARDIAN',
  },
  {
    id: 'hosp_04',
    hospitalName: '대한병원',
    department: '비뇨기과',
    doctorName: '정재훈 교수',
    date: '2026-12-22', // 화요일
    time: '10:40',
    dDay: 13,
    fastingRequired: true,
    fastingNote: '★주의★ 당일 아침 채혈 검사 예정! 전날 밤 10시 이후 물 포함 절대 금식',
    location: '암센터 2층 비뇨의학과',
    memo: '내원 2시간 전 소변 금지, 조금 일찍 도착하기, 더 센 약 달라고 하기',
    registeredBy: 'SENIOR',
  },
  {
    id: 'hosp_05',
    hospitalName: '한국병원',
    department: '방사선과',
    doctorName: '강교수',
    date: '2027-01-14', // 목요일
    time: '15:20',
    dDay: 36,
    fastingRequired: false,
    location: '지하 1층 방사선종양학과',
    memo: '금식하기',
    registeredBy: 'GUARDIAN',
  },
  {
    id: 'hosp_past_01',
    hospitalName: '서울아산병원',
    department: '순환기내과',
    doctorName: '김석진 교수',
    date: '2026-12-01',
    time: '10:00',
    dDay: -8,
    fastingRequired: true,
    fastingNote: '심초음파 및 혈액검사 완료',
    location: '동관 2층 심혈관센터',
    memo: '정기 심초음파 검사 완료. 처방약 90일 수령 완료',
    registeredBy: 'SENIOR',
  },
];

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

// 클라이언트 브라우저 로컬 캐시 불일치 자동 방지: 최신 시나리오 버전과 다르면 로컬스토리지 강제 초기화
function ensureStorageVersion() {
  if (typeof window === 'undefined') return;
  try {
    const savedVersion = localStorage.getItem(STORAGE_KEYS.VERSION);
    if (savedVersion !== DATA_VERSION) {
      localStorage.setItem(STORAGE_KEYS.VERSION, DATA_VERSION);
      localStorage.setItem(STORAGE_KEYS.ROLE, 'SENIOR');
      localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(INITIAL_SENIORS));
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(INITIAL_SENIORS[0]));
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(INITIAL_MEDICINES));
      localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(INITIAL_HOSPITALS));
    }
  } catch (e) {
    console.error('Storage version sync error:', e);
  }
}

ensureStorageVersion();

export function useDajeongStore() {
  const [role, setRoleState] = useState<UserRole>(() => {
    return (localStorage.getItem(STORAGE_KEYS.ROLE) as UserRole) || 'SENIOR';
  });

  const [seniors, setSeniorsState] = useState<SeniorStatus[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SENIORS_LIST);
    return saved ? JSON.parse(saved) : INITIAL_SENIORS;
  });

  const [senior, setSeniorState] = useState<SeniorStatus>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SENIOR);
    return saved ? JSON.parse(saved) : INITIAL_SENIORS[0];
  });

  const [medicines, setMedicinesState] = useState<MedicineItem[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.MEDICINES);
    return saved ? JSON.parse(saved) : INITIAL_MEDICINES;
  });

  const [hospitals, setHospitalsState] = useState<HospitalSchedule[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.HOSPITALS);
    return saved ? JSON.parse(saved) : INITIAL_HOSPITALS;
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
    setRoleState(newRole);
    notifyStoreChange();
  };

  const switchSenior = (seniorId: string) => {
    const target = seniors.find((s) => s.id === seniorId);
    if (target) {
      setSeniorState(target);
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(target));
      notifyStoreChange();
    }
  };

  const toggleMedicineTaken = (id: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;

    // 동기적으로 최신 상태 계산 및 로컬스토리지 즉시 반영 (1회 클릭 즉시 전환 보장)
    const next = medicines.map((med) => {
      if (med.id === id) {
        const isTaken = !med.isTaken;
        const updatedHistory = isTaken
          ? [{ date: dateStr, time: timeStr, isTaken: true }, ...(med.history || [])]
          : (med.history || []);
        return {
          ...med,
          isTaken,
          takenAt: isTaken ? timeStr : undefined,
          history: updatedHistory,
        };
      }
      return med;
    });

    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
    setMedicinesState(next);
    notifyStoreChange();
  };

  const addMedicine = (item: Omit<MedicineItem, 'id' | 'createdAt'>) => {
    const newItem: MedicineItem = {
      ...item,
      id: `med_${Date.now()}`,
      createdAt: new Date().toISOString(),
      history: [],
    };
    setMedicinesState((prev) => {
      const next = [newItem, ...prev];
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  const updateMedicine = (id: string, updates: Partial<MedicineItem>) => {
    setMedicinesState((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, ...updates } : m));
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  const deleteMedicine = (id: string) => {
    setMedicinesState((prev) => {
      const next = prev.filter((m) => m.id !== id);
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  const addHospitalSchedule = (item: Omit<HospitalSchedule, 'id'>) => {
    const newItem: HospitalSchedule = {
      ...item,
      id: `hosp_${Date.now()}`,
    };
    setHospitalsState((prev) => {
      const next = [newItem, ...prev];
      localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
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
    setSeniorState((prev) => {
      const next = { ...prev, ...profile };
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  const resetToDefault = () => {
    localStorage.setItem(STORAGE_KEYS.VERSION, DATA_VERSION);
    localStorage.setItem(STORAGE_KEYS.ROLE, 'SENIOR');
    localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(INITIAL_SENIORS));
    localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(INITIAL_SENIORS[0]));
    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(INITIAL_MEDICINES));
    localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(INITIAL_HOSPITALS));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
    localStorage.removeItem(STORAGE_KEYS.SELECTED_MED);
    localStorage.removeItem(STORAGE_KEYS.SELECTED_HOSP);
    setRoleState('SENIOR');
    setSeniorsState(INITIAL_SENIORS);
    setSeniorState(INITIAL_SENIORS[0]);
    setMedicinesState(INITIAL_MEDICINES);
    setHospitalsState(INITIAL_HOSPITALS);
    setSettingsState(INITIAL_SETTINGS);
    setSelectedMedicineIdState(null);
    setSelectedHospitalIdState(null);
    notifyStoreChange();
  };

  const currentSeniorMedicines = medicines.filter(
    (m) => !m.seniorId || m.seniorId === senior.id
  );

  return {
    role,
    setRole,
    seniors,
    senior,
    switchSenior,
    medicines: currentSeniorMedicines,
    allMedicines: medicines,
    pastMedications: INITIAL_PAST_MEDICATIONS.filter((p) => p.seniorId === senior.id),
    hospitals,
    settings,
    selectedMedicineId,
    selectedHospitalId,
    weeklyReport: INITIAL_WEEKLY_REPORT,
    toggleMedicineTaken,
    addMedicine,
    updateMedicine,
    deleteMedicine,
    addHospitalSchedule,
    updateHospitalSchedule,
    deleteHospitalSchedule,
    selectMedicine,
    selectHospital,
    updateSettings,
    updateSeniorProfile,
    resetToDefault,
  };
}
