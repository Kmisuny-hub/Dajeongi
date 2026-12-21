import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, Clock } from 'lucide-react';
import { storageService, getEffectiveSeniorId } from '../services/storageService';
import { calendarService, CalendarDayData } from '../services/calendarService';
import { HospitalSchedule, MedicineItem } from '../types';

interface CalendarViewProps {
  onBack?: () => void;
  seniorId?: string;
  onOpenRegisterHospital?: () => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  onBack,
  seniorId: explicitSeniorId,
  onOpenRegisterHospital,
}) => {
  const currentSeniorId = getEffectiveSeniorId(explicitSeniorId);

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });

  const [updateTick, setUpdateTick] = useState<number>(0);

  // 실시간 스토리지 업데이트 감지
  useEffect(() => {
    const onUpdate = () => setUpdateTick((t) => t + 1);
    window.addEventListener('dajeongi_store_update', onUpdate);
    window.addEventListener('dajeongi_storage_updated', onUpdate);
    return () => {
      window.removeEventListener('dajeongi_store_update', onUpdate);
      window.removeEventListener('dajeongi_storage_updated', onUpdate);
    };
  }, []);

  // 병원 및 복약 데이터 스토리지에서 조회
  const hospitals = useMemo<HospitalSchedule[]>(() => {
    return storageService.getHospitals(currentSeniorId);
  }, [currentSeniorId, updateTick]);

  const medications = useMemo<MedicineItem[]>(() => {
    return storageService.getMedications(currentSeniorId);
  }, [currentSeniorId, updateTick]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  // 달력 날짜 매트릭스 계산
  const calendarGrid = useMemo(() => {
    const firstDayIndex = new Date(year, month - 1, 1).getDay();
    const lastDate = new Date(year, month, 0).getDate();

    const days: { dateStr: string; dayNumber: number; isCurrentMonth: boolean; isToday: boolean }[] = [];

    // 이전 달 빈칸
    const prevLastDate = new Date(year, month - 1, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dNum = prevLastDate - i;
      const prevM = month === 1 ? 12 : month - 1;
      const prevY = month === 1 ? year - 1 : year;
      const dStr = `${prevY}-${String(prevM).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
      days.push({ dateStr: dStr, dayNumber: dNum, isCurrentMonth: false, isToday: dStr === todayStr });
    }

    // 이번 달 날짜
    for (let d = 1; d <= lastDate; d++) {
      const dStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dateStr: dStr, dayNumber: d, isCurrentMonth: true, isToday: dStr === todayStr });
    }

    // 다음 달 채우기 (총 35 or 42)
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextM = month === 12 ? 1 : month + 1;
      const nextY = month === 12 ? year + 1 : year;
      const dStr = `${nextY}-${String(nextM).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({ dateStr: dStr, dayNumber: i, isCurrentMonth: false, isToday: dStr === todayStr });
    }

    return days;
  }, [year, month, todayStr]);

  // 날짜별 일정 맵
  const scheduleMap = useMemo(() => {
    const map = new Map<
      string,
      {
        hospitals: HospitalSchedule[];
        hasHospital: boolean;
        hasMeds: boolean;
        allMedsTaken: boolean;
        meds: MedicineItem[];
      }
    >();

    calendarGrid.forEach((day) => {
      const dayHospitals = hospitals.filter((h) => h.date === day.dateStr);

      // 복약 일정 점검
      const calendarDay: CalendarDayData | undefined = calendarService.getDaySchedule(currentSeniorId, day.dateStr);
      let hasMeds = false;
      let allMedsTaken = false;

      if (calendarDay && calendarDay.medications && calendarDay.medications.length > 0) {
        hasMeds = true;
        allMedsTaken = Boolean(calendarDay.isAllMedsTaken);
      } else if (day.dateStr === todayStr && medications.length > 0) {
        hasMeds = true;
        allMedsTaken = medications.every((m) => m.isTaken);
      }

      map.set(day.dateStr, {
        hospitals: dayHospitals,
        hasHospital: dayHospitals.length > 0,
        hasMeds,
        allMedsTaken,
        meds: medications,
      });
    });

    return map;
  }, [calendarGrid, hospitals, medications, currentSeniorId, todayStr]);

  // D-Day 계산
  const calcDDay = (targetDateStr: string) => {
    try {
      const [y, m, d] = targetDateStr.split('-').map(Number);
      const target = new Date(y, m - 1, d);
      const today = new Date();
      const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const diffDays = Math.round((target.getTime() - todayZero.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays === 0) return 'D-Day';
      if (diffDays > 0) return `D-${diffDays}`;
      return '방문 완료';
    } catch {
      return 'D-Day';
    }
  };

  // 선택된 날짜의 상세 일정
  const selectedDaySchedules = useMemo(() => {
    return hospitals.filter((h) => h.date === selectedDateStr);
  }, [hospitals, selectedDateStr]);

  const handlePrevMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  return (
    <div className="w-full max-w-md mx-auto min-h-screen bg-slate-50 flex flex-col p-4 space-y-4">
      {/* 1. 상단 헤더 */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">내 약 달력</h2>
        </div>

        {onOpenRegisterHospital && (
          <button
            type="button"
            onClick={onOpenRegisterHospital}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-sm shadow-sm transition active:scale-95 cursor-pointer"
          >
            + 병원 등록
          </button>
        )}
      </div>

      {/* 2. 월 선택 네비게이터 */}
      <div className="flex items-center justify-between bg-white border-2 border-slate-200 rounded-2xl px-4 py-3 shadow-xs">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer active:scale-95"
          title="이전 달"
        >
          <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
        </button>

        <h3 className="text-xl font-black text-slate-900 tracking-tight">
          {year}년 {month}월
        </h3>

        <button
          type="button"
          onClick={handleNextMonth}
          className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer active:scale-95"
          title="다음 달"
        >
          <ChevronRight className="w-6 h-6 stroke-[2.5]" />
        </button>
      </div>

      {/* 3. 캘린더 요일 헤더 및 날짜 그리드 */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-3 shadow-xs space-y-2">
        {/* 요일 헤더 */}
        <div className="grid grid-cols-7 text-center font-black text-sm py-1 border-b border-slate-100">
          <span className="text-rose-500">일</span>
          <span className="text-slate-700">월</span>
          <span className="text-slate-700">화</span>
          <span className="text-slate-700">수</span>
          <span className="text-slate-700">목</span>
          <span className="text-slate-700">금</span>
          <span className="text-sky-600">토</span>
        </div>

        {/* 날짜 셀 그리드 */}
        <div className="grid grid-cols-7 gap-1">
          {calendarGrid.map((day, idx) => {
            const isSelected = day.dateStr === selectedDateStr;
            const info = scheduleMap.get(day.dateStr);
            const hasHospital = Boolean(info?.hasHospital);
            const hasMeds = Boolean(info?.hasMeds);
            const allMedsTaken = Boolean(info?.allMedsTaken);
            const isSunday = idx % 7 === 0;
            const isSaturday = idx % 7 === 6;

            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => setSelectedDateStr(day.dateStr)}
                className={`min-h-[64px] p-1 rounded-2xl flex flex-col items-center justify-between border transition cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-amber-50 border-2 border-amber-400 shadow-sm'
                    : day.isToday
                    ? 'bg-rose-50/70 border-rose-300'
                    : 'bg-white border-slate-100 hover:bg-slate-50'
                }`}
              >
                {/* 날짜 숫자 */}
                <span
                  className={`text-sm font-black leading-none ${
                    !day.isCurrentMonth
                      ? 'text-slate-300'
                      : isSunday
                      ? 'text-rose-600'
                      : isSaturday
                      ? 'text-sky-600'
                      : 'text-slate-900'
                  }`}
                >
                  {day.dayNumber}
                </span>

                {/* 뱃지 영역: 🏥 병원 일정 뱃지 및 복약 점(Dot) */}
                <div className="flex flex-col items-center gap-0.5 w-full">
                  {hasHospital && (
                    <span
                      className="text-[10px] font-black px-1 rounded bg-sky-100 text-sky-800 border border-sky-300 leading-tight"
                      title="🏥 병원 예약 일정"
                    >
                      🏥
                    </span>
                  )}
                  {hasMeds && (
                    <span
                      className="text-[9px] font-black leading-none"
                      title={allMedsTaken ? '🟢 복약 완료' : '🟡 복약 대기'}
                    >
                      {allMedsTaken ? '🟢' : '🟡'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. 달력 날짜 터치 시 하단 시트: [병원명, 진료과, 예약 시간, 주의사항 메모] */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h4 className="text-lg font-black text-slate-900">
            {selectedDateStr} 일정
          </h4>
          <span className="text-xs font-bold text-slate-400">
            {selectedDateStr === todayStr ? '오늘' : ''}
          </span>
        </div>

        {selectedDaySchedules.length > 0 ? (
          <div className="space-y-3">
            {selectedDaySchedules.map((hosp) => {
              const dDayLabel = calcDDay(hosp.date);
              const isToday = hosp.date === todayStr;

              return (
                <div
                  key={hosp.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                        isToday
                          ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-300'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {dDayLabel}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      진료 시각 : {hosp.time}
                    </span>
                  </div>

                  <div>
                    <h5 className="text-lg font-black text-slate-900">
                      {hosp.hospitalName}
                    </h5>
                    <p className="text-sm font-bold text-slate-700">
                      진료과: {hosp.department} {hosp.doctorName && `(${hosp.doctorName})`}
                    </p>
                  </div>

                  {hosp.memo && hosp.memo.trim().length > 0 && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950">
                      <span className="font-black text-amber-800 mr-1">주의사항 메모:</span>
                      {hosp.memo}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-6 text-center text-slate-400 font-bold text-sm space-y-1">
            <p>선택하신 날짜에 병원 일정이 없어요.</p>
            <p className="text-xs text-slate-300">날짜를 눌러 상세 일정을 확인해 보세요 😊</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CalendarView;
