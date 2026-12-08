import { useState, useEffect } from 'react';
import { MedicineItem, HospitalSchedule, SeniorStatus, UserRole, WeeklyComplianceReport } from '../types';

const STORAGE_KEYS = {
  ROLE: 'dajeong_user_role',
  SENIOR: 'dajeong_senior_status',
  MEDICINES: 'dajeong_medicines',
  HOSPITALS: 'dajeong_hospital_schedules',
  ACTIVE_ALARM_ID: 'dajeong_active_alarm_id',
};

// 기본 초기 데이터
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
    precautions: '식후 30분, 따뜻한 물과 함께 복용',
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&q=80',
    registeredBy: 'SENIOR',
    createdAt: '2026-12-08T08:00:00Z',
  },
  {
    id: 'med_02',
    name: '점심 관절염 & 영양제',
    hospitalName: '다정정형외과의원',
    timeSlot: 'LUNCH',
    scheduledTime: '12:30',
    isTaken: false,
    pills: ['갈색 캡슐 1정 (소염진통)', '비타민D 복합정 1정'],
    precautions: '식사 도중 또는 식사 직후 복용 (위장장애 주의)',
    imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=300&q=80',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
  },
  {
    id: 'med_03',
    name: '저녁 혈당약',
    hospitalName: '한국내과의원',
    timeSlot: 'DINNER',
    scheduledTime: '18:30',
    isTaken: false,
    pills: ['작은 흰색 원형 1정 (다이아벡스)'],
    precautions: '저녁 식사 시작 직전 또는 식후 즉시 복용',
    imageUrl: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=300&q=80',
    registeredBy: 'GUARDIAN',
    createdAt: '2026-12-08T08:00:00Z',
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
    fastingNote: '★주의★ 당일 아침 채혈 검사 예정! 전날 밤 10시 이후 물 포함 절대 금식',
    memo: '본관 2층 심혈관센터, 진료 전 혈압 측정 필수',
    guideImageUrl: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=300&q=80',
    registeredBy: 'SENIOR',
  },
  {
    id: 'hosp_02',
    hospitalName: '다정안과의원',
    department: '안과 (백내장 경과 관찰)',
    doctorName: '박서연 원장',
    date: '2026-12-22',
    time: '14:00',
    dDay: 14,
    fastingRequired: false,
    memo: '안약 처방전 수령 및 시력 검사',
    registeredBy: 'GUARDIAN',
  },
];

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

// 브라우저 탭 간 동기화를 위한 이벤트 버스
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

  const [activeAlarmId, setActiveAlarmIdState] = useState<string | null>(() => {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_ALARM_ID) || null;
  });

  // 상태 동기화 구독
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

      const savedAlarm = localStorage.getItem(STORAGE_KEYS.ACTIVE_ALARM_ID);
      setActiveAlarmIdState(savedAlarm);
    };

    window.addEventListener(STORE_EVENT, handleStorage);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(STORE_EVENT, handleStorage);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // 역할 변경
  const setRole = (newRole: UserRole) => {
    localStorage.setItem(STORAGE_KEYS.ROLE, newRole);
    setRoleState(newRole);
    notifyStoreChange();
  };

  // 복약 완료 체크 / 토글
  const toggleMedicineTaken = (id: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    setMedicinesState((prev) => {
      const next = prev.map((med) => {
        if (med.id === id) {
          const isTaken = !med.isTaken;
          return {
            ...med,
            isTaken,
            takenAt: isTaken ? timeStr : undefined,
          };
        }
        return med;
      });
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      return next;
    });

    // 알람이 켜져있었다면 닫기
    if (activeAlarmId === id) {
      closeAlarm();
    }
    notifyStoreChange();
  };

  // 신규 약 추가
  const addMedicine = (item: Omit<MedicineItem, 'id' | 'createdAt'>) => {
    const newItem: MedicineItem = {
      ...item,
      id: `med_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setMedicinesState((prev) => {
      const next = [newItem, ...prev];
      localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  // 신규 병원 일정 추가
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

  // 복약 알람 모달 열기/닫기
  const triggerAlarm = (medicineId: string) => {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ALARM_ID, medicineId);
    setActiveAlarmIdState(medicineId);
    notifyStoreChange();
  };

  const closeAlarm = () => {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_ALARM_ID);
    setActiveAlarmIdState(null);
    notifyStoreChange();
  };

  // 부모님 배터리 상태 모의 업데이트
  const updateBattery = (level: number, isCharging: boolean) => {
    setSeniorState((prev) => {
      const next = { ...prev, batteryLevel: level, isCharging };
      localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(next));
      return next;
    });
    notifyStoreChange();
  };

  // 데이터 초기화 (테스트용)
  const resetToDefault = () => {
    localStorage.setItem(STORAGE_KEYS.ROLE, 'SENIOR');
    localStorage.setItem(STORAGE_KEYS.SENIOR, JSON.stringify(INITIAL_SENIOR));
    localStorage.setItem(STORAGE_KEYS.MEDICINES, JSON.stringify(INITIAL_MEDICINES));
    localStorage.setItem(STORAGE_KEYS.HOSPITALS, JSON.stringify(INITIAL_HOSPITALS));
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_ALARM_ID);
    setRoleState('SENIOR');
    setSeniorState(INITIAL_SENIOR);
    setMedicinesState(INITIAL_MEDICINES);
    setHospitalsState(INITIAL_HOSPITALS);
    setActiveAlarmIdState(null);
    notifyStoreChange();
  };

  return {
    role,
    setRole,
    senior,
    medicines,
    hospitals,
    activeAlarmId,
    weeklyReport: INITIAL_WEEKLY_REPORT,
    toggleMedicineTaken,
    addMedicine,
    addHospitalSchedule,
    triggerAlarm,
    closeAlarm,
    updateBattery,
    resetToDefault,
  };
}
