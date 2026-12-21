import React from 'react';
import { MedicineItem, MedicineTimeSlot, TrafficLightStatus } from '../../types';
import { TIME_SLOTS, calculateSlotTrafficLight } from './dashboardUtils';
import { Circle, Triangle, X } from 'lucide-react';

export interface SeniorDashboardInfo {
  name: string;
  age?: number;
  batteryLevel: number;
  isCharging?: boolean;
  lastActiveTime?: string;
  lastCheckedTime?: string;
}

interface TodayMedicineDashboardProps {
  medicines: MedicineItem[];
  onOpenRegister: () => void;
  onOpenDetail?: (id: string) => void;
  onSlotClick?: (slot: MedicineTimeSlot) => void;
  onToggleTaken?: (id: string) => void;
  isSeniorView?: boolean;
  seniorInfo?: SeniorDashboardInfo;
}

/**
 * [개발자 A 전담 영역] 시니어 / 보호자 홈 - 오늘 먹을 약 대시보드
 * - '오늘 먹을 약' 타이틀 (시니어 친화적 대형 폰트)
 * - 보호자 모드: 단일 박스 상단에 시니어 정보(이름, 나이, 베터리, 활동 상태) 통합 표시 (PPT 슬라이드 7)
 * - 4개 슬롯(아침, 점심, 저녁, 자기 전) 복약 신호등 시스템 (글씨 크기 +5px 상향)
 * - 대형 '+ 약 등록하기' 버튼 (버튼 글씨 크기 +3px 상향)
 */
export const TodayMedicineDashboard: React.FC<TodayMedicineDashboardProps> = ({
  medicines,
  onOpenRegister,
  onSlotClick,
  seniorInfo,
}) => {
  // 슬롯별 신호등 상태 계산
  const slotStatusMap = new Map<MedicineTimeSlot, TrafficLightStatus>();
  TIME_SLOTS.forEach(({ slot }) => {
    slotStatusMap.set(slot, calculateSlotTrafficLight(slot, medicines));
  });

  // 신호등 원 렌더러 (기획 정책 및 최신 와이어프레임 스펙 반영)
  const renderTrafficCircle = (status: TrafficLightStatus) => {
    switch (status) {
      case 'GREEN': // 모든 약을 복용 완료: 초록색 동그라미 안에 하얀색 동그라미(O) 표시
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center bg-[#10b981] text-white shadow-xs">
            <Circle className="w-8 h-8 sm:w-9 sm:h-9 stroke-[3.5] stroke-white fill-none" />
          </div>
        );

      case 'ORANGE': // 여러 개 중 일부만 복용 완료: 주황색 동그라미 안에 하얀색 세모 표시
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center bg-[#f97316] text-white shadow-xs">
            <Triangle className="w-8 h-8 sm:w-9 sm:h-9 stroke-[3.5] stroke-white fill-none" />
          </div>
        );

      case 'RED': // 복용 시간 1시간 초과 미복용: 빨간색 동그라미 안에 하얀색 엑스(X) 표시
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center bg-[#ef4444] text-white shadow-xs select-none">
            <X className="w-9 h-9 sm:w-10 sm:h-10 stroke-[3.5]" />
          </div>
        );

      case 'GRAY': // 등록한 약이 있을 때 (아직 미도래/미복용): 흰색 원 바탕에 진회색 테두리, 진회색 볼드 '예정' 표시
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center border-2 border-slate-500 bg-white shadow-xs select-none">
            <span className="text-[17px] sm:text-[19px] font-black text-slate-600">
              예정
            </span>
          </div>
        );

      case 'EMPTY': // 등록한 약이 없을 때: 연한 회색 동그라미 안에 연한 회색 '없음'
      default:
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center border-2 border-slate-200 bg-slate-50/90">
            <span className="text-[17px] sm:text-[19px] font-bold text-slate-300 select-none">
              없음
            </span>
          </div>
        );
    }
  };

  return (
    <div className="space-y-3">
      {/* 1. 타이틀: '오늘 먹을 약' (+5px 적용: 25~29px) */}
      <h3 className="text-[25px] sm:text-[29px] font-black text-slate-900 tracking-tight">
        오늘 먹을 약
      </h3>

      {/* 2. 신호등 시각화 대시보드 박스 (보호자 모드 시 시니어 프로필 통합) */}
      <div className="bg-white border-2 border-slate-300 rounded-3xl p-5 shadow-xs space-y-4">
        {seniorInfo && (
          <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
            <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-3xl shadow-xs select-none flex-shrink-0">
              {seniorInfo.name.includes('할배') || seniorInfo.name.includes('할아버지') || seniorInfo.name.includes('부')
                ? '👴'
                : '👵'}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <h4 className="text-[22px] sm:text-[24px] font-black text-slate-900 leading-tight">
                  {seniorInfo.name}
                </h4>
                {seniorInfo.age && (
                  <span className="text-[16px] font-bold text-slate-500">
                    ({seniorInfo.age}세)
                  </span>
                )}
                {seniorInfo.batteryLevel < 20 && (
                  <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-700 animate-pulse">
                    배터리 부족
                  </span>
                )}
              </div>
              {/* TO BE: 배터리 85%     마지막 활동 : 20분전 (번개 아이콘 삭제 적용) */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-1.5 text-[16px] sm:text-[18px] font-black">
                <div className="flex items-center gap-1">
                  <span className="text-slate-600 font-bold">배터리</span>
                  <span
                    className={`${
                      seniorInfo.batteryLevel < 20
                        ? 'text-rose-600 font-black'
                        : 'text-slate-900 font-black'
                    }`}
                  >
                    {seniorInfo.batteryLevel}%
                  </span>
                </div>
                <div className="text-slate-800 font-black">
                  마지막 활동 :{' '}
                  <span className="text-slate-900 font-black">
                    {(() => {
                      let t =
                        seniorInfo.lastCheckedTime ||
                        seniorInfo.lastActiveTime ||
                        '20분전';
                      t = t
                        .replace(/마지막\s*(확인|활동)\s*:?\s*/g, '')
                        .replace(/확인/g, '')
                        .replace(/활동/g, '')
                        .replace(/\s+전/g, '전')
                        .trim();
                      if (!t) t = '20분전';
                      return t;
                    })()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-4 gap-2 text-center">
          {TIME_SLOTS.map(({ slot, label }) => {
            const status = slotStatusMap.get(slot) || 'EMPTY';
            const isSlotEmpty = status === 'EMPTY';

            return (
              <button
                key={slot}
                type="button"
                onClick={() => onSlotClick?.(slot)}
                className="flex flex-col items-center cursor-pointer active:scale-95 transition focus:outline-none"
                title={`${label} 약 상세 정보 보기`}
              >
                {renderTrafficCircle(status)}
                {/* 슬롯 라벨: 등록 약 없음(EMPTY)은 연한 회색, 그 외는 검정색 */}
                <span
                  className={`text-[19px] font-black mt-2.5 leading-snug transition-colors ${
                    isSlotEmpty ? 'text-slate-300' : 'text-slate-900'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. 대형 '+ 약 등록하기' 버튼 (입체감, 생동감 있는 에메랄드 색감, 선명한 흰색 굵은 글씨) */}
      <button
        onClick={onOpenRegister}
        className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-lg shadow-emerald-600/25 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
      >
        <span>+ 약 등록하기</span>
      </button>
    </div>
  );
};
