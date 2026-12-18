import React, { useState, useEffect } from 'react';
import { MedicineItem } from '../../types';
import {
  calculateMonthHeatmap,
  calculateDaysToNextLevel,
  DayHeatmapData,
  TIME_SLOT_DEFS,
} from './reportUtils';
import { ChevronLeft, ChevronRight, Check, Triangle } from 'lucide-react';

interface MedicationHeatmapProps {
  medicines: MedicineItem[];
  seniorId?: string;
  baseDate?: Date;
}

/**
 * [안심리포트] 한 달 약 복용 캘린더 히트맵 및 성취도 영역 (간결한 3줄 구성)
 * - 1줄: 멘트 (20px bold) / 성취도 퍼센트 (28px black #10b981)
 * - 2줄: 진행 막대 (10px, 바탕 #F1F5F9, 채움 #10b981)
 * - 3줄: 요약 문구 (15px) + 도달 가능 시 " · N일만 더!" (#10b981 bold)
 * - 구분선: border-slate-100 (위아래 여백 20px)
 * - 달력: 7열 신호등 히트맵 (초록 체크✓ / 주황 세모△ / 빨강 느낌표!)
 */
export const MedicationHeatmap: React.FC<MedicationHeatmapProps> = ({
  medicines,
  seniorId,
  baseDate = new Date(),
}) => {
  const currentRealYear = baseDate.getFullYear();
  const currentRealMonth = baseDate.getMonth() + 1;
  const currentRealDate = baseDate.getDate();

  // 현재 보고 있는 달력의 연도와 월 (시니어가 바뀌어도 보고 있던 달 유지)
  const [viewYear, setViewYear] = useState<number>(currentRealYear);
  const [viewMonth, setViewMonth] = useState<number>(currentRealMonth);

  // 클릭하여 상세 정보를 열어볼 날짜 ("YYYY-MM-DD" 또는 null)
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  // 시니어가 바뀌면 상세 패널 닫기
  useEffect(() => {
    setSelectedDateStr(null);
  }, [seniorId]);

  // 히트맵 데이터 계산 (순수 함수 호출)
  const summary = calculateMonthHeatmap(viewYear, viewMonth, medicines, baseDate);
  const { days, daysWithData, fullDays } = summary;

  // 이전 달 이동
  const handlePrevMonth = () => {
    setSelectedDateStr(null);
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  // 다음 달 이동 (미래 달로는 이동 불가)
  const isNextMonthFuture =
    viewYear > currentRealYear ||
    (viewYear === currentRealYear && viewMonth >= currentRealMonth);

  const handleNextMonth = () => {
    if (isNextMonthFuture) return;
    setSelectedDateStr(null);
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // 날짜 셀 클릭 핸들러 (토글)
  const handleDateClick = (day: DayHeatmapData) => {
    if (!day.isCurrentMonth) return;
    if (selectedDateStr === day.dateStr) {
      setSelectedDateStr(null);
    } else {
      setSelectedDateStr(day.dateStr);
    }
  };

  // 선택된 날짜의 데이터 찾기
  const selectedDayData = selectedDateStr
    ? days.find((d) => d.dateStr === selectedDateStr)
    : null;

  // =========================================================================
  // [1] 복약 성취도 및 멘트 / N일 계산
  // =========================================================================
  const isCurrentViewingMonth =
    viewYear === currentRealYear && viewMonth === currentRealMonth;
  const isPastMonth =
    viewYear < currentRealYear ||
    (viewYear === currentRealYear && viewMonth < currentRealMonth);

  // 성취도 퍼센트 (다 드신 날 ÷ 약 드실 날 × 100, 반올림)
  const achievementRate =
    daysWithData > 0 ? Math.round((fullDays / daysWithData) * 100) : 0;

  // 이번 달 남은 날 수 (오늘 이후 이번 달 말일까지의 일수)
  const lastDateOfViewMonth = new Date(viewYear, viewMonth, 0).getDate();
  const remainingDaysInMonth = isCurrentViewingMonth
    ? Math.max(0, lastDateOfViewMonth - currentRealDate)
    : 0;

  // 다음 목표 구간에 도달하기 위한 최소 일수 N 계산
  let nextTargetLevel = 0;
  if (achievementRate >= 60 && achievementRate < 90) {
    nextTargetLevel = 90;
  } else if (achievementRate >= 50 && achievementRate < 60) {
    nextTargetLevel = 60;
  } else if (achievementRate >= 20 && achievementRate < 50) {
    nextTargetLevel = 50;
  }

  const neededDays =
    nextTargetLevel > 0
      ? calculateDaysToNextLevel(fullDays, daysWithData, nextTargetLevel)
      : null;

  const canReachNextInMonth =
    isCurrentViewingMonth &&
    neededDays !== null &&
    neededDays <= remainingDaysInMonth;

  // 1줄: 멘트 (구간별 이모티콘)
  let headlineMessage = '';
  if (daysWithData === 0) {
    headlineMessage = isPastMonth
      ? '기록된 복약 일정이 없어요'
      : '약을 등록하면 기록이 쌓여요';
  } else if (achievementRate >= 90) {
    headlineMessage = isPastMonth ? '🔥 지난달 최고였어요!' : '🔥 이번 달 최고예요!';
  } else if (achievementRate >= 60) {
    headlineMessage = isPastMonth ? '🔥 지난달 참 잘하셨어요!' : '🔥 참 잘하고 계세요!';
  } else if (achievementRate >= 50) {
    headlineMessage = isPastMonth ? '👍 지난달 절반 넘게 챙기셨어요!' : '👍 절반 넘게 챙기셨어요!';
  } else if (achievementRate >= 20) {
    headlineMessage = isPastMonth ? '🌱 지난달도 노력하셨어요' : '🌱 좋은 시작이에요!';
  } else {
    headlineMessage = isPastMonth ? '💊 지난달 복약 기록이에요' : '💊 오늘부터 다시 시작해요';
  }

  // =========================================================================
  // [2] 히트맵 칸 스타일 (신호등 초록/주황/빨강 + 흰색 기호)
  // =========================================================================
  const getCellStyles = (day: DayHeatmapData) => {
    if (!day.isCurrentMonth) {
      return {
        bgClass: 'bg-transparent border-transparent cursor-default',
        textClass: 'text-transparent select-none',
        customStyle: {},
        iconType: null,
      };
    }

    const isSelected = selectedDateStr === day.dateStr;
    const ringClass = isSelected
      ? 'ring-2 ring-slate-800 ring-offset-1 scale-98 shadow-sm z-10'
      : 'hover:opacity-90';

    switch (day.level) {
      case 'FULL': // 다 챙겼어요: #10b981 + 흰색 체크
        return {
          bgClass: `${ringClass}`,
          textClass: 'font-bold text-white',
          customStyle: {
            backgroundColor: '#10b981',
            color: '#ffffff',
          },
          iconType: 'CHECK' as const,
        };

      case 'PARTIAL': // 조금 남았어요: #f97316 + 흰색 세모
        return {
          bgClass: `${ringClass}`,
          textClass: 'font-bold text-white',
          customStyle: {
            backgroundColor: '#f97316',
            color: '#ffffff',
          },
          iconType: 'TRIANGLE' as const,
        };

      case 'NONE': // 못 드신 날: 미래/약이 없던 날과 동일하게 흰 배경 + 연한 테두리 + 연한 회색 글자 (아이콘 없음)
      case 'NO_DATA': // 데이터 없음 또는 미래
      default:
        return {
          bgClass: `bg-white border border-[#E2E8F0] ${ringClass}`,
          textClass: 'font-bold',
          customStyle: {
            color: '#CBD5E1',
          },
          iconType: null,
        };
    }
  };

  return (
    <div className="select-none">
      {/* 1. 성취도 3줄 구성 (안쪽 박스 제거, 바깥 카드 위에 직접 배치, 한 뭉텅이로 보이도록 간격 조정) */}
      <div className="space-y-2 sm:space-y-2.5">
        {/* 1줄: 왼쪽 멘트 (20px bold text-slate-900) / 오른쪽 퍼센트 (28px font-black #10b981) */}
        <div className="flex items-center justify-between">
          <p className="text-[20px] font-bold text-slate-900 break-keep leading-tight">
            {headlineMessage}
          </p>
          {daysWithData > 0 && (
            <span className="text-[28px] font-black text-[#10b981] leading-none">
              {achievementRate}%
            </span>
          )}
        </div>

        {/* 2줄 & 3줄: 약 드실 날이 1일 이상 있을 때만 표시 */}
        {daysWithData > 0 && (
          <>
            {/* 2줄: 진행 막대 (높이 10px, rounded-full, 바탕 #F1F5F9, 채움 #10b981) */}
            <div className="w-full bg-[#F1F5F9] h-[10px] rounded-full overflow-hidden">
              <div
                className="bg-[#10b981] h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${achievementRate}%` }}
              />
            </div>

            {/* 3줄: 요약 문구 (15px text-slate-500) */}
            <p className="text-[15px] font-medium text-slate-500 break-keep">
              {isPastMonth
                ? `지난달 ${fullDays}일 챙겼어요`
                : `이번 달 ${fullDays}일째 챙기고 있어요`}
              {canReachNextInMonth && (
                <>
                  {' · '}
                  <span className="text-[#10b981] font-bold">
                    {neededDays}일만 더!
                  </span>
                </>
              )}
            </p>
          </>
        )}
      </div>

      {/* 구분선 (위아래 여백 20px) */}
      <div className="border-t border-slate-100 my-5" />

      {/* 2. 상단 월 이동 네비게이션: ◀ YYYY년 M월 ▶ */}
      <div className="flex items-center justify-between px-1 py-1">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-2 rounded-xl text-slate-700 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
          aria-label="이전 달 보기"
        >
          <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
        </button>

        <h4 className="text-[20px] sm:text-[22px] font-black text-slate-900 tracking-tight">
          {viewYear}년 {viewMonth}월
        </h4>

        <button
          type="button"
          onClick={handleNextMonth}
          disabled={isNextMonthFuture}
          className={`p-2 rounded-xl transition cursor-pointer ${
            isNextMonthFuture
              ? 'text-slate-200 cursor-not-allowed opacity-40'
              : 'text-slate-700 hover:bg-slate-100 active:scale-95'
          }`}
          aria-label="다음 달 보기"
        >
          <ChevronRight className="w-6 h-6 stroke-[2.5]" />
        </button>
      </div>

      {/* 3. 7열 달력 그리드 (일요일 시작) */}
      <div className="space-y-1.5 mt-2">
        {/* 요일 헤더 */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-[15px] sm:text-[16px] font-bold py-1">
          <div className="text-rose-500 font-black">일</div>
          <div className="text-slate-700">월</div>
          <div className="text-slate-700">화</div>
          <div className="text-slate-700">수</div>
          <div className="text-slate-700">목</div>
          <div className="text-slate-700">금</div>
          <div className="text-sky-600 font-black">토</div>
        </div>

        {/* 날짜 셀 그리드 (최소 44px 터치 영역, 간격 ~6px) */}
        <div className="grid grid-cols-7 gap-1.5">
          {days.map((day, idx) => {
            const { bgClass, textClass, customStyle, iconType } = getCellStyles(day);
            const isClickable = day.isCurrentMonth;

            return (
              <button
                key={`${day.dateStr}-${idx}`}
                type="button"
                disabled={!isClickable}
                onClick={() => handleDateClick(day)}
                style={customStyle}
                className={`relative w-full aspect-square min-h-[44px] min-w-[44px] rounded-xl flex flex-col items-center justify-center transition-all ${bgClass} ${
                  isClickable ? 'cursor-pointer active:scale-95' : 'cursor-default'
                }`}
                title={
                  day.isCurrentMonth
                    ? `${day.month}월 ${day.dayNumber}일 (상세보기 터치)`
                    : ''
                }
              >
                {day.isCurrentMonth && (
                  <>
                    <span className={`text-[15px] sm:text-[16px] leading-tight ${textClass}`}>
                      {day.dayNumber}
                    </span>

                    {/* 흰색 이모티콘 (체크 / 세모 / 느낌표) */}
                    {iconType === 'CHECK' && (
                      <div className="flex items-center justify-center -mt-0.5">
                        <Check className="w-3.5 h-3.5 stroke-[3.5] text-white" />
                      </div>
                    )}

                    {iconType === 'TRIANGLE' && (
                      <div className="flex items-center justify-center -mt-0.5">
                        <Triangle className="w-3 h-3 stroke-[3] stroke-white fill-none text-white" />
                      </div>
                    )}


                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. 하단 범례 ("다 먹었어요", "일부 먹었어요" 2개만 가운데 정렬) */}
      <div className="flex items-center justify-center gap-4 sm:gap-6 pt-3 text-xs sm:text-sm font-bold text-slate-600">
        <div className="flex items-center gap-1.5">
          <span
            className="w-4 h-4 rounded-md flex items-center justify-center text-white flex-shrink-0"
            style={{ backgroundColor: '#10b981' }}
          >
            <Check className="w-2.5 h-2.5 stroke-[3.5]" />
          </span>
          <span>다 먹었어요</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="w-4 h-4 rounded-md flex items-center justify-center text-white flex-shrink-0"
            style={{ backgroundColor: '#f97316' }}
          >
            <Triangle className="w-2.5 h-2.5 stroke-[3] stroke-white fill-none" />
          </span>
          <span>일부 먹었어요</span>
        </div>
      </div>

      {/* 5. 날짜 클릭 시 노출되는 시간대별 복약 상세 패널 */}
      {selectedDayData && (
        <div className="mt-4 bg-white border-2 border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h5 className="text-[18px] sm:text-[19px] font-black text-slate-900 tracking-tight">
              📅 {selectedDayData.month}월 {selectedDayData.dayNumber}일 복약 기록
            </h5>
            <button
              type="button"
              onClick={() => setSelectedDateStr(null)}
              className="text-xs font-bold text-slate-400 hover:text-slate-600 px-2 py-1 rounded-lg hover:bg-slate-100"
            >
              닫기
            </button>
          </div>

          {selectedDayData.isFuture ? (
            <p className="text-[16px] font-bold text-slate-400 text-center py-2">
              아직 다가오지 않은 날짜예요
            </p>
          ) : selectedDayData.totalScheduled === 0 ? (
            <p className="text-[16px] font-bold text-slate-400 text-center py-2">
              등록된 복약 일정이 없는 날이에요
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {TIME_SLOT_DEFS.map(({ slot, label }) => {
                const slotInfo = selectedDayData.slots[slot];
                const hasMeds = slotInfo.hasMeds;
                const isTaken = slotInfo.isTaken;

                return (
                  <div
                    key={slot}
                    className={`p-3 rounded-xl border flex flex-col justify-between ${
                      !hasMeds
                        ? 'bg-slate-50/70 border-slate-200/60'
                        : isTaken
                        ? 'bg-emerald-50/60 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[16px] font-black text-slate-900">
                        {label}
                      </span>
                      {hasMeds ? (
                        isTaken ? (
                          <span className="text-xs font-black text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                            <Check className="w-3 h-3 stroke-[3]" />
                            완료
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-full">
                            미복용
                          </span>
                        )
                      ) : (
                        <span className="text-xs font-medium text-slate-400">
                          약 없음
                        </span>
                      )}
                    </div>

                    {hasMeds && slotInfo.medicines.length > 0 && (
                      <div className="mt-1.5 space-y-0.5">
                        {slotInfo.medicines.map((m, mIdx) => (
                          <p
                            key={mIdx}
                            className={`text-xs truncate ${
                              m.isTaken ? 'font-bold text-slate-800' : 'text-slate-500'
                            }`}
                          >
                            · {m.name}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
