import React, { useState, useEffect, useMemo } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { useActiveSenior } from '../../context/ActiveSeniorContext';
import { storageService, getEffectiveSeniorId } from '../../services/storageService';
import { TodayMedicineDashboard } from './TodayMedicineDashboard';
import { WeeklyHospitalDashboard } from './WeeklyHospitalDashboard';
import { SafeReportCard } from '../../components/SafeReport';

import { MedicineTimeSlot } from '../../types';

interface SeniorDashboardProps {
  onOpenMedicineDetail?: (id: string) => void;
  onOpenHospitalDetail?: (id: string) => void;
  onOpenRegisterMedicine: () => void;
  onOpenRegisterHospital: () => void;
  onOpenMedicineSlotDetail?: (slot: MedicineTimeSlot) => void;
}

/**
 * [개발자 A 전담 영역] 시니어 홈 대시보드 화면
 * - 약 대시보드: '오늘 먹을 약' 신호등 4슬롯 + 대형 '+ 약 등록하기'
 * - 병원 대시보드: '병원 일정' 캘린더(월~토, 오늘 연한 빨강 음영, 🍀) + 일정 텍스트 + 대형 '+ 병원 등록하기'
 * - (와이어프레임 명세에 따라 상세 카드 및 불필요한 기능 제거 완료)
 */
export const SeniorDashboard: React.FC<SeniorDashboardProps> = ({
  onOpenMedicineDetail: _onOpenMedicineDetail,
  onOpenHospitalDetail,
  onOpenRegisterMedicine,
  onOpenRegisterHospital,
  onOpenMedicineSlotDetail,
}) => {
  const { senior } = useDajeongStore();
  const { activeSeniorId, targetSeniorId } = useActiveSenior();

  const effectiveSeniorId =
    senior?.id ||
    targetSeniorId ||
    activeSeniorId ||
    getEffectiveSeniorId() ||
    '';

  // 실시간 스토리지 변경 이벤트 구독
  const [storageUpdateTrigger, setStorageUpdateTrigger] = useState(0);
  useEffect(() => {
    const handleUpdate = () => setStorageUpdateTrigger((prev) => prev + 1);
    window.addEventListener('dajeongi_store_update', handleUpdate);
    window.addEventListener('dajeongi_storage_updated', handleUpdate);
    return () => {
      window.removeEventListener('dajeongi_store_update', handleUpdate);
      window.removeEventListener('dajeongi_storage_updated', handleUpdate);
    };
  }, []);

  const seniorDisplayMedicines = useMemo(() => {
    if (!effectiveSeniorId) return [];
    const todayStr = new Date().toISOString().split('T')[0];
    return storageService
      .getMedications(effectiveSeniorId)
      .filter((m) => {
        if (!m.endDate) return true;
        const normEnd = m.endDate.replace(/\//g, '-').trim();
        return normEnd >= todayStr;
      });
  }, [effectiveSeniorId, storageUpdateTrigger]);

  const seniorDisplayHospitals = useMemo(() => {
    if (!effectiveSeniorId) return [];
    return storageService.getHospitals(effectiveSeniorId);
  }, [effectiveSeniorId, storageUpdateTrigger]);

  return (
    <div className="p-4 sm:p-5 space-y-6 animate-fade-in pb-12">
      {/* 1. 오늘 먹을 약 대시보드 (신호등 4슬롯 + '+ 약 등록하기') */}
      <section>
        <TodayMedicineDashboard
          medicines={seniorDisplayMedicines}
          onOpenRegister={onOpenRegisterMedicine}
          onSlotClick={onOpenMedicineSlotDetail}
        />
      </section>

      {/* 3. 병원 일정 대시보드 (주간 캘린더 + 텍스트 + '+ 병원 등록하기') */}
      <section>
        <WeeklyHospitalDashboard
          hospitals={seniorDisplayHospitals}
          onOpenRegister={onOpenRegisterHospital}
          onOpenHospitalDetail={onOpenHospitalDetail}
          isSeniorView={true}
        />
      </section>

      {/* 4. 안심리포트 대시보드 (복약 캘린더 히트맵) */}
      <section>
        <SafeReportCard />
      </section>
    </div>
  );
};
