import React, { useState, useEffect, useMemo } from 'react';
import { useDajeongStore, isMedicineForSenior, isHospitalForSenior } from '../../store/dajeongStore';
import { useActiveSenior } from '../../context/ActiveSeniorContext';
import { storageService } from '../../services/storageService';
import { TodayMedicineDashboard } from './TodayMedicineDashboard';
import { WeeklyHospitalDashboard } from './WeeklyHospitalDashboard';
import { calculateSlotTrafficLight } from './dashboardUtils';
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
 * - 상단: 보호자 안심 멘트 ("👦 아침 약을 잘 챙겨 드셨어요 ^^")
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
  const { senior, medicines, allMedicines, hospitals } = useDajeongStore();
  const { activeSeniorId, targetSeniorId } = useActiveSenior();

  const effectiveSeniorId = targetSeniorId || activeSeniorId || senior?.id || 'senior_01';
  const sourceMedicines = allMedicines && allMedicines.length > 0 ? allMedicines : medicines;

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
    const fromStorage = storageService.getMedications(effectiveSeniorId);
    if (fromStorage && fromStorage.length > 0) {
      return fromStorage;
    }
    return sourceMedicines.filter((m) => isMedicineForSenior(m, effectiveSeniorId));
  }, [sourceMedicines, effectiveSeniorId, storageUpdateTrigger]);

  const seniorDisplayHospitals = useMemo(() => {
    const fromStorage = storageService.getHospitals(effectiveSeniorId);
    const defaultFromStorage = storageService.getHospitals();
    const storeHospitals = hospitals || [];

    const mergedMap = new Map<string, any>();

    storeHospitals.forEach((h: any) => {
      if (h && h.id && (!h.seniorId || isHospitalForSenior(h, effectiveSeniorId))) {
        mergedMap.set(h.id, h);
      }
    });

    try {
      const raw = localStorage.getItem('clinic_appointments');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((a: any) => {
            if (a && a.id) {
              mergedMap.set(a.id, {
                id: a.id,
                seniorId: effectiveSeniorId,
                hospitalName: a.hospitalName || a.hospital_name || '병원',
                department: a.departmentName || a.department || '일반진료',
                date: a.date,
                time: a.time || '',
                dDay: 0,
                fastingRequired: false,
                memo: Array.isArray(a.memo) ? a.memo.join(' ') : (a.memo || a.title || '진료 및 검사'),
                registeredBy: 'SENIOR' as const,
              });
            }
          });
        }
      }
    } catch {}

    defaultFromStorage.forEach((h) => {
      if (h && h.id) {
        mergedMap.set(h.id, h);
      }
    });

    fromStorage.forEach((h) => {
      if (h && h.id) {
        mergedMap.set(h.id, h);
      }
    });

    return Array.from(mergedMap.values());
  }, [hospitals, effectiveSeniorId, storageUpdateTrigger]);

  const morningStatus = calculateSlotTrafficLight('MORNING', seniorDisplayMedicines);
  const totalMeds = seniorDisplayMedicines.length;
  const takenMeds = seniorDisplayMedicines.filter((m) => m.isTaken).length;
  const allMedsTaken = totalMeds > 0 && takenMeds === totalMeds;

  // 상단 보호자/어르신 안심 멘트 결정
  const bannerMessage = useMemo(() => {
    if (totalMeds === 0) {
      return '오늘 예정된 복약 일정이 없어요 😊';
    }
    if (allMedsTaken) {
      return '오늘 약을 모두 챙겨드셨어요! 👏';
    }
    if (morningStatus === 'RED') {
      return '아침 약을 아직 드시지 않았어요!';
    }
    if (takenMeds > 0) {
      return '약 복용을 잘 진행하고 계세요 ^^';
    }
    return '오늘 약을 잘 챙겨드세요 ^^';
  }, [totalMeds, allMedsTaken, morningStatus, takenMeds]);

  return (
    <div className="p-4 sm:p-5 space-y-6 animate-fade-in pb-12">
      {/* 1. 상단 보호자 안심 메시지 배너 (와이어프레임 스펙 - 글씨 크기 +5px 상향) */}
      <section className="flex items-center gap-2.5 px-1 pt-1">
        <span className="text-3xl select-none" role="img" aria-label="보호자">
          {allMedsTaken ? '🎉' : '👦'}
        </span>
        <p className="text-[21px] sm:text-[23px] font-black text-slate-800 tracking-tight leading-snug">
          {bannerMessage}
        </p>
      </section>

      {/* 2. 오늘 먹을 약 대시보드 (신호등 4슬롯 + '+ 약 등록하기') */}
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
