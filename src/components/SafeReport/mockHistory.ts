import { MedicineItem } from '../../types';

/**
 * 화면 UI 테스트 및 개발 검증용 목데이터 (useMock = true 일 때만 사용)
 * - 박할매(senior_01)와 조할배(senior_02)에게 각각 다른 패턴의 12월 1일~17일 복약 이력을 제공합니다.
 * - FULL(100%), HIGH(50% 이상), LOW(0% 초과 50% 미만), NONE(0%) 단계가 고르게 섞여 있습니다.
 * - 전역 스토어나 localStorage에 절대 기록되거나 섞이지 않습니다.
 */

export const MOCK_MEDICINES_SENIOR_01: MedicineItem[] = [
  {
    id: 'med_1732060800000_mock1', // 2026-11-20 등록
    seniorId: 'senior_01',
    name: '아침 혈압약',
    hospitalName: '서울아산병원',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: true,
    pills: ['노란색 원형 알약 1정'],
    precautions: '식후 30분',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-20T08:30:00.000Z',
    history: [
      { date: '12/01', time: '08:32', isTaken: true },
      { date: '12/02', time: '08:30', isTaken: true },
      { date: '12/03', time: '08:45', isTaken: true },
      { date: '12/04', time: '08:30', isTaken: true },
      // 12/05 미복용
      { date: '12/06', time: '08:28', isTaken: true },
      { date: '12/07', time: '08:35', isTaken: true },
      { date: '12/08', time: '08:30', isTaken: true },
      { date: '12/09', time: '08:31', isTaken: true },
      { date: '12/10', time: '08:40', isTaken: true },
      { date: '12/11', time: '08:30', isTaken: true },
      { date: '12/12', time: '08:29', isTaken: true },
      { date: '12/13', time: '08:33', isTaken: true },
      { date: '12/14', time: '08:30', isTaken: true },
      { date: '12/15', time: '08:30', isTaken: true },
      // 12/16 미복용
      { date: '12/17', time: '08:30', isTaken: true },
    ],
  },
  {
    id: 'med_1732060800000_mock2',
    seniorId: 'senior_01',
    name: '아침 위장약',
    hospitalName: '서울아산병원',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: true,
    pills: ['흰색 타원형 1정'],
    precautions: '식후 30분',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-20T08:30:00.000Z',
    history: [
      { date: '12/01', time: '08:32', isTaken: true },
      { date: '12/02', time: '08:30', isTaken: true },
      { date: '12/03', time: '08:45', isTaken: true },
      { date: '12/04', time: '08:30', isTaken: true },
      // 12/05 미복용
      { date: '12/06', time: '08:28', isTaken: true },
      // 12/07 미복용
      { date: '12/08', time: '08:30', isTaken: true },
      { date: '12/09', time: '08:31', isTaken: true },
      // 12/10 미복용
      { date: '12/11', time: '08:30', isTaken: true },
      { date: '12/12', time: '08:29', isTaken: true },
      // 12/13 미복용
      { date: '12/14', time: '08:30', isTaken: true },
      { date: '12/15', time: '08:30', isTaken: true },
      // 12/16 미복용
      { date: '12/17', time: '08:30', isTaken: true },
    ],
  },
  {
    id: 'med_1732060800000_mock3',
    seniorId: 'senior_01',
    name: '점심 관절약',
    hospitalName: '연세마디의원',
    timeSlot: 'LUNCH',
    scheduledTime: '12:30',
    isTaken: true,
    pills: ['분홍색 캡슐 1캡슐'],
    precautions: '식후 30분',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-20T08:30:00.000Z',
    history: [
      { date: '12/01', time: '12:35', isTaken: true },
      { date: '12/02', time: '12:30', isTaken: true },
      { date: '12/03', time: '12:40', isTaken: true },
      { date: '12/04', time: '12:30', isTaken: true },
      // 12/05 미복용
      { date: '12/06', time: '12:28', isTaken: true },
      // 12/07 미복용
      { date: '12/08', time: '12:30', isTaken: true },
      { date: '12/09', time: '12:31', isTaken: true },
      // 12/10 미복용
      { date: '12/11', time: '12:30', isTaken: true },
      { date: '12/12', time: '12:29', isTaken: true },
      // 12/13 미복용
      { date: '12/14', time: '12:30', isTaken: true },
      { date: '12/15', time: '12:30', isTaken: true },
      // 12/16 미복용
      { date: '12/17', time: '12:30', isTaken: true },
    ],
  },
  {
    id: 'med_1732060800000_mock4',
    seniorId: 'senior_01',
    name: '저녁 혈압약',
    hospitalName: '서울아산병원',
    timeSlot: 'DINNER',
    scheduledTime: '18:30',
    isTaken: true,
    pills: ['노란색 원형 알약 1정'],
    precautions: '식후 30분',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-20T08:30:00.000Z',
    history: [
      { date: '12/01', time: '18:35', isTaken: true },
      { date: '12/02', time: '18:30', isTaken: true },
      // 12/03 미복용
      { date: '12/04', time: '18:30', isTaken: true },
      // 12/05 미복용
      { date: '12/06', time: '18:28', isTaken: true },
      // 12/07 미복용
      { date: '12/08', time: '18:30', isTaken: true },
      { date: '12/09', time: '18:31', isTaken: true },
      { date: '12/10', time: '18:40', isTaken: true },
      { date: '12/11', time: '18:30', isTaken: true },
      { date: '12/12', time: '18:29', isTaken: true },
      // 12/13 미복용
      { date: '12/14', time: '18:30', isTaken: true },
      { date: '12/15', time: '18:30', isTaken: true },
      // 12/16 미복용
      { date: '12/17', time: '18:30', isTaken: true },
    ],
  },
];

export const MOCK_MEDICINES_SENIOR_02: MedicineItem[] = [
  {
    id: 'med_1732060800000_mock5',
    seniorId: 'senior_02',
    name: '아침 당뇨약',
    hospitalName: '강남세브란스병원',
    timeSlot: 'MORNING',
    scheduledTime: '08:30',
    isTaken: true,
    pills: ['흰색 장방형 알약 1정'],
    precautions: '식사 직전',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-20T08:30:00.000Z',
    history: [
      { date: '12/01', time: '08:25', isTaken: true },
      { date: '12/02', time: '08:30', isTaken: true },
      { date: '12/03', time: '08:28', isTaken: true },
      { date: '12/04', time: '08:30', isTaken: true },
      { date: '12/05', time: '08:31', isTaken: true },
      { date: '12/06', time: '08:30', isTaken: true },
      { date: '12/07', time: '08:29', isTaken: true },
      // 12/08 미복용
      { date: '12/09', time: '08:30', isTaken: true },
      { date: '12/10', time: '08:30', isTaken: true },
      { date: '12/11', time: '08:28', isTaken: true },
      { date: '12/12', time: '08:30', isTaken: true },
      { date: '12/13', time: '08:30', isTaken: true },
      { date: '12/14', time: '08:30', isTaken: true },
      { date: '12/15', time: '08:35', isTaken: true },
      { date: '12/16', time: '08:30', isTaken: true },
      { date: '12/17', time: '08:30', isTaken: true },
    ],
  },
  {
    id: 'med_1732060800000_mock6',
    seniorId: 'senior_02',
    name: '저녁 당뇨약',
    hospitalName: '강남세브란스병원',
    timeSlot: 'DINNER',
    scheduledTime: '18:30',
    isTaken: true,
    pills: ['흰색 장방형 알약 1정'],
    precautions: '식사 직전',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-20T08:30:00.000Z',
    history: [
      { date: '12/01', time: '18:25', isTaken: true },
      { date: '12/02', time: '18:30', isTaken: true },
      { date: '12/03', time: '18:28', isTaken: true },
      { date: '12/04', time: '18:30', isTaken: true },
      { date: '12/05', time: '18:31', isTaken: true },
      // 12/06 미복용
      { date: '12/07', time: '18:29', isTaken: true },
      // 12/08 미복용
      { date: '12/09', time: '18:30', isTaken: true },
      { date: '12/10', time: '18:30', isTaken: true },
      { date: '12/11', time: '18:28', isTaken: true },
      { date: '12/12', time: '18:30', isTaken: true },
      { date: '12/13', time: '18:30', isTaken: true },
      { date: '12/14', time: '18:30', isTaken: true },
      // 12/15 미복용
      { date: '12/16', time: '18:30', isTaken: true },
      { date: '12/17', time: '18:30', isTaken: true },
    ],
  },
  {
    id: 'med_1732060800000_mock7',
    seniorId: 'senior_02',
    name: '자기 전 비타민',
    hospitalName: '온누리약국',
    timeSlot: 'BEDTIME',
    scheduledTime: '21:30',
    isTaken: false,
    pills: ['주황색 연질캡슐 1캡슐'],
    precautions: '물과 함께 복용',
    registeredBy: 'SENIOR',
    createdAt: '2026-11-20T08:30:00.000Z',
    history: [
      { date: '12/01', time: '21:35', isTaken: true },
      // 12/02 미복용
      { date: '12/03', time: '21:30', isTaken: true },
      { date: '12/04', time: '21:28', isTaken: true },
      { date: '12/05', time: '21:30', isTaken: true },
      // 12/06 미복용
      { date: '12/07', time: '21:30', isTaken: true },
      // 12/08 미복용
      { date: '12/09', time: '21:30', isTaken: true },
      { date: '12/10', time: '21:30', isTaken: true },
      { date: '12/11', time: '21:28', isTaken: true },
      // 12/12 미복용
      { date: '12/13', time: '21:30', isTaken: true },
      { date: '12/14', time: '21:30', isTaken: true },
      // 12/15 미복용
      { date: '12/16', time: '21:30', isTaken: true },
      // 12/17 아직 안 먹음 (false)
    ],
  },
];

/**
 * 시니어 ID에 맞는 목데이터 반환
 */
export function getMockMedicinesForSenior(seniorId?: string): MedicineItem[] {
  if (seniorId === 'senior_02') {
    return MOCK_MEDICINES_SENIOR_02;
  }
  return MOCK_MEDICINES_SENIOR_01;
}
