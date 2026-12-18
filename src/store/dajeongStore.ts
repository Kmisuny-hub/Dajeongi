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

export const DATA_VERSION = 'v261215_clean_v3';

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
      localStorage.setItem(STORAGE_KEYS.SENIORS_LIST, JSON.stringify(INITIAL_SENIORS));
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(INITIAL_SENIORS[0]));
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
      notifyStoreChange();
    } catch (e) {
      console.error('addMedicines error:', e);
    }
  };

  const updateMedicine = (id: string, updates: Partial<MedicineItem>) => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MEDICINES);
      const currentMeds: MedicineItem[] = raw ? JSON.parse(raw) : medicines;
      const next = currentMeds.map((m) => (m.id === id ? { ...m, ...updates } : m));
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      setMedicinesState(next);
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
    resetToDefault,
  };
}
