import React from 'react';
import { MedicineItem, MedicineTimeSlot, TrafficLightStatus } from '../../types';
import { TIME_SLOTS, calculateSlotTrafficLight } from './dashboardUtils';
import { Check, Triangle, CheckCircle2, Clock } from 'lucide-react';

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
  onOpenDetail,
  onSlotClick,
  onToggleTaken,
  isSeniorView,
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
      case 'GREEN': // 모든 약을 복용 완료: 초록색 동그라미 안에 하얀색 체크 표시
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center bg-[#10b981] text-white shadow-xs">
            <Check className="w-9 h-9 sm:w-10 sm:h-10 stroke-[3.5]" />
          </div>
        );

      case 'ORANGE': // 여러 개 중 일부만 복용 완료: 주황색 동그라미 안에 하얀색 세모 표시
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center bg-[#f97316] text-white shadow-xs">
            <Triangle className="w-8 h-8 sm:w-9 sm:h-9 stroke-[3.5] stroke-white fill-none" />
          </div>
        );

      case 'RED': // 복용 시간 1시간 초과 미복용: 빨간색 동그라미 안에 하얀색 느낌표 표시
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center bg-[#ef4444] text-white shadow-xs select-none">
            <span className="text-[34px] sm:text-[38px] font-black leading-none pb-0.5">
              !
            </span>
          </div>
        );

      case 'GRAY': // 등록한 약이 있을 때 (아직 미도래/미복용): 진한 회색 동그라미
        return (
          <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full mx-auto flex items-center justify-center border-2 border-slate-600 bg-white shadow-xs" />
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

        {/* 2-1. 오늘 먹을 약 실시간 카드 목록 (등록 즉시 렌더링) */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          {medicines.length > 0 ? (
            medicines.map((med) => {
              const slotLabel =
                med.timeSlot === 'MORNING'
                  ? '아침'
                  : med.timeSlot === 'LUNCH'
                  ? '점심'
                  : med.timeSlot === 'DINNER'
                  ? '저녁'
                  : '취침 전';

              return (
                <div
                  key={med.id}
                  onClick={() => {
                    if (onOpenDetail) onOpenDetail(med.id);
                    else if (onSlotClick) onSlotClick(med.timeSlot);
                  }}
                  className="p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200 transition cursor-pointer flex items-center justify-between gap-3 active:scale-98"
                  title="약 상세 보기"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                        {slotLabel} {med.scheduledTime && `· ${med.scheduledTime}`}
                      </span>
                      {med.hospitalName && (
                        <span className="text-xs font-bold text-slate-500 truncate">
                          {med.hospitalName}
                        </span>
                      )}
                    </div>
                    <h4 className="text-[18px] sm:text-[19px] font-black text-slate-900 truncate">
                      {med.name}
                    </h4>
                  </div>

                  <div className="flex-shrink-0 flex items-center gap-1.5">
                    {med.isTaken ? (
                      <>
                        <span className="flex items-center gap-1 text-[13px] font-black text-emerald-700 bg-emerald-100/80 px-2.5 py-1 rounded-xl border border-emerald-300">
                          <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                          <span>복약 완료</span>
                        </span>
                        {onToggleTaken && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleTaken(med.id);
                            }}
                            className="text-[11px] font-bold text-slate-500 hover:text-rose-600 bg-white hover:bg-rose-50 px-2 py-1 rounded-lg border border-slate-200 hover:border-rose-300 transition active:scale-95 cursor-pointer"
                            title="복약 상태를 이전 대기 상태로 되돌립니다"
                          >
                            되돌릴래요
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="flex items-center gap-1 text-[13px] font-bold text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-xl border border-amber-300">
                        <Clock className="w-4 h-4 stroke-[2.5]" />
                        <span>미복용</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-4 text-center text-slate-500 font-bold text-[16px]">
              <p>오늘 등록된 약이 없어요 😊</p>
              <p className="text-xs text-slate-400 font-normal mt-0.5">
                새로운 약을 등록하면 여기에 나타나요
              </p>
            </div>
          )}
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
