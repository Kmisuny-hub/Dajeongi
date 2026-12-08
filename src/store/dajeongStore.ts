import { useState, useEffect } from 'react';
import {
  MedicineItem,
  HospitalSchedule,
  SeniorStatus,
  UserRole,
  WeeklyComplianceReport,
  AppSettings,
} from '../types';

const STORAGE_KEYS = {
  ROLE: 'dajeong_user_role',
  SENIOR: 'dajeong_senior_status',
  MEDICINES: 'dajeong_medicines',
  HOSPITALS: 'dajeong_hospital_schedules',
  SETTINGS: 'dajeong_app_settings',
  SELECTED_MED: 'dajeong_selected_med_id',
  SELECTED_HOSP: 'dajeong_selected_hosp_id',
};

const INITIAL_SENIOR: SeniorStatus = {
  id: 'senior_01',
  name: '박길순 어르신',
  age: 72,
  batteryLevel: 88,
  isCharging: false,
  lastActiveTime: '방금 전',
  pairCode: '782914',
  emergencyPhone: '010-8765-4321',
  guardianName: '김민수 (아들)',
  guardianList: [
    { id: 'g_1', name: '김민수', relation: '아들', phone: '010-8765-4321' },
    { id: 'g_2', name: '김다정', relation: '딸', phone: '010-2345-6789' },
  ],
};

const INITIAL_MEDICINES: MedicineItem[] = [
  {
    id: 'med_01',
    name: '아침 혈압약 & 위장약',
    hospitalName: '서울아산병원 순환기내과',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: true,
    takenAt: '08:32',
    pills: ['노란색 원형 알약 1정 (혈압)', '흰색 타원형 1정 (위장보호)'],
    precautions: '식후 30분, 따뜻한 물과 함께 복용. 혈압이 낮아질 수 있으니 갑자기 일어나지 마세요.',
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&q=80',
    registeredBy: 'SENIOR',
    createdAt: '2026-12-08T08:00:00Z',
    history: [
      { date: '12/08', time: '08:32', isTaken: true },
      { date: '12/07', time: '08:29', isTaken: true },
      { date: '12/06', time: '08:45', isTaken: true },
      { date: '12/05', time: '08:30', isTaken: true },
      { date: '12/04', time: '08:31', isTaken: true },
    ],
  },
  {
    id: 'med_02',
    name: '점심 관절염 & 영양제',
    hospitalName: '다정정형외과의원',
    timeSlot: 'LUNCH',
    scheduledTime: '12:30',
    isTaken: false,
    pills: ['갈색 캡슐 1정 (소염진통)', '비타민D 복합정 1정'],
    precautions: '식사 도중 또는 식사 직후 복용 (빈속 복용 시 속쓰림 주의)',
    imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=400&q=80',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [
      { date: '12/07', time: '12:40', isTaken: true },
      { date: '12/06', time: '12:35', isTaken: true },
      { date: '12/05', time: '12:30', isTaken: true },
    ],
  },
  {
    id: 'med_03',
    name: '저녁 혈당약',
    hospitalName: '한국내과의원',
    timeSlot: 'DINNER',
    scheduledTime: '18:30',
    isTaken: false,
    pills: ['작은 흰색 원형 1정 (다이아벡스 500mg)'],
    precautions: '저녁 식사 시작 직전 또는 식후 즉시 복용 (저혈당 증세 주의)',
    imageUrl: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=400&q=80',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
    history: [
      { date: '12/07', time: '18:35', isTaken: true },
      { date: '12/06', time: '18:40', isTaken: true },
    ],
  },
];

const INITIAL_HOSPITALS: HospitalSchedule[] = [
  {
    id: 'hosp_01',
    hospitalName: '서울대학교병원 본원',
    department: '순환기내과',
    doctorName: '이진우 교수',
    date: '2026-12-15',
    time: '10:30',
    dDay: 7,
    fastingRequired: true,
    fastingNote: '★주의★ 당일 아침 채혈 및 심전도 검사 예정! 전날 밤 10시 이후 물 포함 절대 금식',
    location: '대한외래 지하 2층 순환기내과 진료실 3번',
    memo: '진료 전 혈압 2회 측정 후 수치 기록지 제출, 이전 복용 약 처방전 지참',
    guideImageUrl: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=400&q=80',
    registeredBy: 'SENIOR',
  },
  {
    id: 'hosp_02',
    hospitalName: '다정안과의원',
    department: '안과 (백내장 정기 경과 관찰)',
    doctorName: '박서연 원장',
    date: '2026-12-22',
    time: '14:00',
    dDay: 14,
    fastingRequired: false,
    location: '다정메디컬빌딩 4층',
    memo: '안약 처방전 수령 및 안압 검사 예정. 당일 운전 삼가',
    registeredBy: 'GUARDIAN',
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

export function useDajeongStore() {
  const [role, setRoleState] = useState<UserRole>(() => {
    return (localStorage.getItem(STORAGE_KEYS.ROLE) as UserRole) || 'SENIOR';
  });

  const [senior, setSeniorState] = useState<SeniorStatus>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SENIOR);
    return saved ? JSON.parse(saved) : INITIAL_SENIOR;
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

  const toggleMedicineTaken = (id: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;

    setMedicinesState((prev) => {
      const next = prev.map((med) => {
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
      return next;
    });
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
    localStorage.setItem(STORAGE_KEYS.ROLE, 'SENIOR');
    localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(INITIAL_SENIOR));
    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(INITIAL_MEDICINES));
    localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(INITIAL_HOSPITALS));
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
    localStorage.removeItem(STORAGE_KEYS.SELECTED_MED);
    localStorage.removeItem(STORAGE_KEYS.SELECTED_HOSP);
    setRoleState('SENIOR');
    setSeniorState(INITIAL_SENIOR);
    setMedicinesState(INITIAL_MEDICINES);
    setHospitalsState(INITIAL_HOSPITALS);
    setSettingsState(INITIAL_SETTINGS);
    setSelectedMedicineIdState(null);
    setSelectedHospitalIdState(null);
    notifyStoreChange();
  };

  return {
    role,
    setRole,
    senior,
    medicines,
    hospitals,
    settings,
    selectedMedicineId,
    selectedHospitalId,
    weeklyReport: INITIAL_WEEKLY_REPORT,
    toggleMedicineTaken,
    addMedicine,
    addHospitalSchedule,
    selectMedicine,
    selectHospital,
    updateSettings,
    updateSeniorProfile,
    resetToDefault,
  };
}
