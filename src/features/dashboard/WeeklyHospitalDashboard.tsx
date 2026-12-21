import React from 'react';
import { HospitalSchedule } from '../../types';
import { analyzeHospitalDashboard } from './dashboardUtils';

interface WeeklyHospitalDashboardProps {
  hospitals: HospitalSchedule[];
  onOpenRegister: () => void;
  onOpenHospitalDetail?: (id: string) => void;
  isSeniorView?: boolean;
}

/**
 * [개발자 A 전담 영역] 시니어 홈 - 병원 일정 대시보드
 * - '병원 일정' 타이틀 (시니어 친화적 대형 폰트)
 * - 월~토 주간 캘린더 (글씨 크기 +5px 상향, 오늘 연한 빨강 음영, 🍀 네잎클로버)
 * - 상태별 텍스트 박스 (글씨 크기 +5px 상향: 1~2개 / 3개 이상 / 이번주 없음 / 전체 없음)
 * - 대형 '+ 병원 등록하기' 버튼 (버튼 글씨 크기 +3px 상향)
 */
function getDDayBadge(targetDateStr: string, today = new Date()): { label: string; isToday: boolean } {
  try {
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diffTime = target.getTime() - todayZero.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return { label: 'D-Day', isToday: true };
    if (diffDays > 0) return { label: `D-${diffDays}`, isToday: false };
    return { label: '방문 완료', isToday: false };
  } catch {
    return { label: 'D-Day', isToday: false };
  }
}

export const WeeklyHospitalDashboard: React.FC<WeeklyHospitalDashboardProps> = ({
  hospitals,
  onOpenRegister,
  onOpenHospitalDetail,
}) => {
  // 기준 날짜: 실시간 현재 날짜 반영 (매일 현재 날짜가 캘린더에 자동 적용됨)
  const baseDate = new Date();
  const analysis = analyzeHospitalDashboard(hospitals, baseDate);
  const { stateType, weekDays, upcomingWeeklySchedules } = analysis;
  const todayStr = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}`;

  return (
    <div className="space-y-3">
      {/* 1. 타이틀: '병원 일정' (+5px 적용: 25~29px) */}
      <h3 className="text-[25px] sm:text-[29px] font-black text-slate-900 tracking-tight">
        병원 일정
      </h3>

      {/* 2. 주간 캘린더 (월~토) - 클릭 시 병원 상세 정보로 이동 */}
      <div
        onClick={() => onOpenHospitalDetail?.('hospital_detail')}
        className="bg-white border-2 border-slate-300 rounded-3xl overflow-hidden shadow-xs cursor-pointer hover:border-slate-400 active:scale-99 transition"
        title="병원 상세 정보 보기"
      >
        {/* 요일 헤더 (일 월 화 수 목 금 토 - 7열) */}
        <div className="grid grid-cols-7 bg-slate-900 text-white text-center text-[16px] sm:text-[18px] font-black py-2.5 border-b border-slate-300">
          <div className="text-rose-300">일</div>
          <div>월</div>
          <div>화</div>
          <div>수</div>
          <div>목</div>
          <div>금</div>
          <div className="text-sky-300">토</div>
        </div>

        {/* 날짜 및 네잎클로버 행 */}
        <div className="grid grid-cols-7 divide-x divide-slate-200 text-center">
          {weekDays.map((day, idx) => {
            const hasSchedule = day.hasSchedule;
            const isToday = day.isToday;
            const isPast = day.isPast;
            const isSunday = idx === 0;
            const isSaturday = idx === 6;

            let bgClass = 'bg-white';
            if (isToday) {
              bgClass = 'bg-red-200/70';
            } else if (isPast && hasSchedule) {
              bgClass = 'bg-slate-200/80';
            }

            return (
              <div
                key={day.fullDate}
                className={`py-3 min-h-[78px] flex flex-col items-center justify-between ${bgClass}`}
              >
                {/* 날짜 숫자 (기본 일: 빨강, 토: 파랑, 월~금: 검정 유지) */}
                <span
                  className={`text-[18px] sm:text-[20px] font-black leading-none ${
                    isSunday
                      ? 'text-rose-600'
                      : isSaturday
                      ? 'text-sky-700'
                      : 'text-slate-900'
                  }`}
                >
                  {day.dayNumber}
                </span>

                {/* 네잎클로버 표식 🍀 */}
                <div className="h-8 flex items-center justify-center">
                  {hasSchedule ? (
                    isPast ? (
                      <span className="text-xl opacity-40 grayscale" title="지난 일정">
                        🍀
                      </span>
                    ) : (
                      <span className="text-2xl animate-bounce-short" title="병원 진료 일정">
                        🍀
                      </span>
                    )
                  ) : (
                    <span className="text-xs text-transparent">·</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. 등록된 일정에 따른 텍스트 안내 박스 (PPT 슬라이드 4~6 스펙 반영 - 클릭 시 병원 상세로 이동) */}
      <div
        onClick={() => onOpenHospitalDetail?.('hospital_detail')}
        className="bg-slate-100/90 border border-slate-200 rounded-3xl p-5 sm:p-6 text-slate-800 shadow-xs cursor-pointer hover:bg-slate-200/60 transition active:scale-99"
        title="병원 상세 정보 보기"
      >
        {/* [상태 A] 이번 주 남은 예정 일정이 있는 경우 (오늘 포함) */}
        {stateType === 'HAS_WEEKLY_SCHEDULE' && (
          <div>
            {upcomingWeeklySchedules.length <= 2 ? (
              // 1~2개인 경우: PPT 슬라이드 5의 1번 레이아웃 (중앙 정렬 3줄 구조)
              <div className="text-center space-y-3">
                {upcomingWeeklySchedules.map((s, idx) => {
                  const isToday = s.date === todayStr;
                  const targetWd = weekDays.find((w) => w.fullDate === s.date);
                  const dayLabel = isToday ? '오늘' : `${targetWd?.dayName || ''}요일`;
                  const dDay = getDDayBadge(s.date, baseDate);

                  return (
                    <div
                      key={s.id}
                      className={idx > 0 ? 'pt-3 border-t border-slate-200/80' : ''}
                    >
                      <div className="flex items-center justify-center gap-2 mb-1">
                        <span
                          className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                            dDay.isToday
                              ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-300'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {dDay.label}
                        </span>
                        <span className="text-[17px] font-bold text-slate-600">
                          {dayLabel}
                        </span>
                      </div>
                      <p className="text-[21px] sm:text-[23px] font-black text-slate-950 my-1 leading-snug">
                        “{s.time} {s.hospitalName} {s.department}”
                      </p>
                      <p className="text-[18px] sm:text-[20px] font-normal text-slate-800 leading-snug">
                        일정이 있어요
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              // 3개 이상인 경우: PPT 슬라이드 5의 2번 레이아웃 (오늘 이후 남은 요일별 정렬 리스트)
              <div className="text-left space-y-4">
                {weekDays
                  .filter((wd) => wd.fullDate >= todayStr && wd.schedules.length > 0)
                  .map((wd) => (
                    <div key={wd.fullDate} className="space-y-1.5">
                      {/* 요일 타이틀 */}
                      <span className="text-[20px] sm:text-[22px] font-black text-slate-900 block tracking-tight">
                        {wd.isToday ? `오늘 (${wd.dayName}요일)` : `${wd.dayName}요일`}
                      </span>
                      {/* 세부 일정 불릿 목록 */}
                      <ul className="space-y-1 pl-2">
                        {wd.schedules.map((s) => (
                          <li
                            key={s.id}
                            className="flex items-start gap-2 text-[19px] sm:text-[21px] font-bold text-slate-700 leading-snug"
                          >
                            <span className="text-slate-400 font-normal select-none">•</span>
                            <span>
                              {s.time} {s.hospitalName} {s.department}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* [상태 B] 이번 주 일정은 끝났는데 이번 주가 아직 지나지 않았을 경우 (PPT 슬라이드 3 레이아웃) */}
        {stateType === 'WEEKLY_SCHEDULE_COMPLETED' && (
          <div className="text-center space-y-1 py-1">
            <p className="text-[20px] sm:text-[22px] font-normal text-slate-800 leading-snug">
              이번주 일정을 모두 마쳤어요👏🏻
            </p>
            {analysis.closestFutureSchedule && (() => {
              const s = analysis.closestFutureSchedule;
              const [y, m, d] = s.date.split('-');
              const schedDate = new Date(Number(y), Number(m) - 1, Number(d));
              const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
              const dayOfWeek = dayNames[schedDate.getDay()];
              const dDay = getDDayBadge(s.date, baseDate);
              return (
                <div className="pt-2">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                      {dDay.label}
                    </span>
                    <span className="text-[17px] font-bold text-slate-600">
                      {Number(m)}/{Number(d)} ({dayOfWeek})
                    </span>
                  </div>
                  <p className="text-[21px] sm:text-[23px] font-black text-slate-950 my-1 leading-snug">
                    “{s.time} {s.hospitalName} {s.department}”
                  </p>
                  <p className="text-[18px] sm:text-[20px] font-normal text-slate-800 leading-snug">
                    일정이 있어요
                  </p>
                </div>
              );
            })()}
          </div>
        )}

        {/* [상태 C] 이번 주는 남은 일정이 없고 캘린더도 빈 칸이나 미래에 일정이 있음 (PPT 슬라이드 이번주 일정 없음 레이아웃) */}
        {stateType === 'NO_WEEKLY_SCHEDULE_HAS_FUTURE' && (
          <div className="text-center space-y-1 py-1">
            <p className="text-[20px] sm:text-[22px] font-normal text-slate-800 leading-snug">
              이번주는 일정이 없어요😊
            </p>
            {analysis.closestFutureSchedule && (() => {
              const s = analysis.closestFutureSchedule;
              const [y, m, d] = s.date.split('-');
              const schedDate = new Date(Number(y), Number(m) - 1, Number(d));
              const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
              const dayOfWeek = dayNames[schedDate.getDay()];
              const dDay = getDDayBadge(s.date, baseDate);
              return (
                <div className="pt-2">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                      {dDay.label}
                    </span>
                    <span className="text-[17px] font-bold text-slate-600">
                      {Number(m)}/{Number(d)} ({dayOfWeek})
                    </span>
                  </div>
                  <p className="text-[21px] sm:text-[23px] font-black text-slate-950 my-1 leading-snug">
                    “{s.time} {s.hospitalName} {s.department}”
                  </p>
                  <p className="text-[18px] sm:text-[20px] font-normal text-slate-800 leading-snug">
                    일정이 있어요
                  </p>
                </div>
              );
            })()}
          </div>
        )}

        {/* [상태 C] 등록된 일정이 전혀 없음 (PPT 슬라이드 4 레이아웃) */}
        {stateType === 'NO_SCHEDULE_AT_ALL' && (
          <div className="text-center py-2">
            <p className="text-[20px] sm:text-[22px] font-normal text-slate-600">
              아직 등록된 일정이 없어요
            </p>
          </div>
        )}
      </div>

      {/* 4. 대형 '+ 병원 등록하기' 버튼 (입체감, 생동감 있는 에메랄드 색감, 선명한 흰색 굵은 글씨) */}
      <button
        onClick={onOpenRegister}
        className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-lg shadow-emerald-600/25 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
      >
        <span>+ 병원 등록하기</span>
      </button>
    </div>
  );
};
