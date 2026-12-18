import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { TodayMedicineDashboard } from './TodayMedicineDashboard';
import { WeeklyHospitalDashboard } from './WeeklyHospitalDashboard';
import { SafeReportCard } from '../../components/SafeReport';
import { UserPlus } from 'lucide-react';

import { MedicineTimeSlot } from '../../types';

interface GuardianDashboardProps {
  onOpenMedicineDetail?: (id: string) => void;
  onOpenHospitalDetail?: (id: string) => void;
  onOpenRegisterMedicine: () => void;
  onOpenRegisterHospital: () => void;
  onOpenPairing?: () => void;
  onOpenMedicineSlotDetail?: (slot: MedicineTimeSlot) => void;
}

/**
 * [개발자 A 전담 영역] 보호자 홈 대시보드 화면
 * 1. 1:N 시니어 연동 탭: [박할매] [조할배] [+ 초대하기]
 * 2. 약 대시보드: 시니어 정보(이름, 나이, 베터리, 활동 상태) + '오늘 먹을 약' 신호등 4슬롯 + 대형 '+ 약 등록하기'
 * 3. 병원 대시보드: 시니어 화면과 100% 동일한 '병원 일정' 캘린더 및 안내 박스 + 대형 '+ 병원 등록하기'
 * - (PPT 슬라이드 7 및 지시사항에 따라 불필요한 배너/멘트/상세카드/주간리포트 제거 완료)
 */
export const GuardianDashboard: React.FC<GuardianDashboardProps> = ({
  onOpenMedicineDetail,
  onOpenHospitalDetail,
  onOpenRegisterMedicine,
  onOpenRegisterHospital,
  onOpenPairing,
  onOpenMedicineSlotDetail,
}) => {
  const {
    senior,
    seniors,
    switchSenior,
    medicines,
    hospitals,
  } = useDajeongStore();

  const handleInvite = () => {
    if (onOpenPairing) {
      onOpenPairing();
    } else {
      alert('준비 중인 기능입니다.');
    }
  };

  return (
    <div className="p-4 sm:p-5 space-y-6 animate-fade-in pb-12">
      {/* 1. 상단 다중 시니어 관리 탭 (PPT 슬라이드 7: [박할매] [조할배] [+ 초대하기]) */}
      <section>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {seniors.map((s) => {
            const isSelected = s.id === senior.id;
            return (
              <button
                key={s.id}
                onClick={() => switchSenior(s.id)}
                className={`px-4 py-2 rounded-2xl text-xs font-black flex items-center gap-1.5 transition active:scale-95 flex-shrink-0 ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>{s.name}</span>
                <span className="text-[10px] opacity-75 font-normal">({s.age}세)</span>
              </button>
            );
          })}

          <button
            onClick={handleInvite}
            className="px-3 py-2 rounded-2xl text-xs font-bold text-blue-600 bg-blue-50 border border-blue-200 hover:bg-blue-100 flex items-center gap-1 flex-shrink-0 active:scale-95 transition"
            title="새 부모님 계정 연동 초대코드"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ 초대하기</span>
          </button>
        </div>
      </section>

      {/* 2. 오늘 먹을 약 대시보드 (시니어 프로필 + 신호등 4슬롯 + 대형 '+ 약 등록하기') */}
      <section>
        <TodayMedicineDashboard
          medicines={medicines}
          onOpenRegister={onOpenRegisterMedicine}
          onOpenDetail={onOpenMedicineDetail}
          onSlotClick={onOpenMedicineSlotDetail}
          seniorInfo={{
            name: senior.name,
            age: senior.age,
            batteryLevel: senior.batteryLevel,
            lastActiveTime: senior.lastActiveTime,
          }}
        />
      </section>

      {/* 3. 병원 일정 대시보드 (시니어 화면과 100% 동일) */}
      <section>
        <WeeklyHospitalDashboard
          hospitals={hospitals}
          onOpenRegister={onOpenRegisterHospital}
          onOpenHospitalDetail={onOpenHospitalDetail}
          isSeniorView={false}
        />
      </section>

      {/* 4. 안심리포트 대시보드 (복약 캘린더 히트맵) */}
      <section>
        <SafeReportCard useMock />
      </section>
    </div>
  );
};
