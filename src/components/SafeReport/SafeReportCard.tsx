import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { MedicineItem } from '../../types';
import { MedicationHeatmap } from './MedicationHeatmap';
import { getMockMedicinesForSenior } from './mockHistory';

export interface SafeReportCardProps {
  useMock?: boolean;
  seniorId?: string;
  customMedicines?: MedicineItem[];
}

/**
 * [안심리포트] 시니어 / 자녀 홈 대시보드 하단 공통 안심리포트 카드
 * - 시니어 모드 & 자녀 모드 공용 컴포넌트
 * - 이달의 복약 성취도 + 7열 신호등 히트맵
 */
export const SafeReportCard: React.FC<SafeReportCardProps> = ({
  useMock = false,
  seniorId: customSeniorId,
  customMedicines,
}) => {
  const { senior, medicines: storeSeniorMedicines, allMedicines } = useDajeongStore();

  const activeSenior = senior;
  const activeSeniorId = customSeniorId || activeSenior?.id;

  // 약 목록 결정 (목데이터 우선 > customMedicines > activeSeniorId 기준 필터링)
  let targetMedicines: MedicineItem[] = [];

  if (useMock) {
    targetMedicines = getMockMedicinesForSenior(activeSeniorId);
  } else if (customMedicines) {
    targetMedicines = customMedicines;
  } else if (activeSeniorId) {
    targetMedicines = (allMedicines || storeSeniorMedicines || []).filter(
      (m) => !m.seniorId || m.seniorId === activeSeniorId
    );
  } else {
    targetMedicines = storeSeniorMedicines || [];
  }

  // 연결된 시니어가 없는 경우 안내 화면
  if (!activeSenior && !activeSeniorId && !useMock) {
    return (
      <div className="bg-white border-2 border-slate-300 rounded-3xl p-5 shadow-xs space-y-3">
        <div className="space-y-0.5">
          <h3 className="text-[25px] font-black text-slate-900 tracking-tight">
            안심리포트
          </h3>
          <p className="text-[14px] sm:text-[15px] font-bold text-slate-500">
            이번 달 약 복용 기록
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center">
          <p className="text-[17px] font-bold text-slate-500">
            연결된 어르신이 없어요 👵👴
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-slate-300 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
      {/* 1. 카드 헤더: 안심리포트 타이틀 및 서브텍스트 */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[25px] font-black text-slate-900 tracking-tight">
            안심리포트
          </h3>
          {useMock && (
            <span className="text-xs font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
              목데이터 모드
            </span>
          )}
        </div>
        <p className="text-[14px] sm:text-[15px] font-bold text-slate-500">
          이번 달 약 복용 기록
        </p>
      </div>

      {/* 2. 확정된 안심리포트 히트맵 및 성취도 카드 렌더링 */}
      <MedicationHeatmap
        medicines={targetMedicines}
        seniorId={activeSeniorId}
      />
    </div>
  );
};

export default SafeReportCard;
