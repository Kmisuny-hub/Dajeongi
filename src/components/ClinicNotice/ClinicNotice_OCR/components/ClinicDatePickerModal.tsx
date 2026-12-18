/**
 * =================================================================
 * [ClinicNotice_OCR] ClinicDatePickerModal.tsx
 * 시니어 맞춤형 날짜 선택 바텀시트 모달 (정책서 5-1 준수)
 * =================================================================
 */

import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, X, Calendar as CalendarIcon } from 'lucide-react';

interface ClinicDatePickerModalProps {
  isOpen: boolean;
  title?: string;
  initialDate?: string | null; // "YYYY-MM-DD" 또는 null
  onClose: () => void;
  onConfirm: (dateStr: string) => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function formatKoreanDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map((v) => parseInt(v, 10));
  if (!y || !m || !d) return dateStr;
  const dateObj = new Date(y, m - 1, d);
  const dayName = WEEKDAYS[dateObj.getDay()];
  return `${y}년 ${m}월 ${d}일 (${dayName})`;
}

export const ClinicDatePickerModal: React.FC<ClinicDatePickerModalProps> = ({
  isOpen,
  title = '날짜 선택',
  initialDate,
  onClose,
  onConfirm,
}) => {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;

  const [selectedDate, setSelectedDate] = useState<string>(initialDate || todayStr);
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth()); // 0 ~ 11

  useEffect(() => {
    if (isOpen) {
      if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
        setSelectedDate(initialDate);
        const [y, m] = initialDate.split('-').map((v) => parseInt(v, 10));
        setViewYear(y);
        setViewMonth(m - 1);
      } else {
        setSelectedDate(todayStr);
        setViewYear(today.getFullYear());
        setViewMonth(today.getMonth());
      }
    }
  }, [isOpen, initialDate]);

  if (!isOpen) return null;

  // 이전 달 이동
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  // 다음 달 이동
  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // 빠른 선택 버튼들
  const handleQuickSelect = (offsetDays: number) => {
    const target = new Date();
    target.setDate(target.getDate() + offsetDays);
    const y = target.getFullYear();
    const m = target.getMonth() + 1;
    const d = target.getDate();
    const str = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    setSelectedDate(str);
    setViewYear(y);
    setViewMonth(target.getMonth());
  };

  // 달력 날짜 행렬 생성
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const calendarDays: Array<{ dateStr: string; dayNum: number; dayOfWeek: number } | null> = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayOfWeek = (firstDayOfWeek + d - 1) % 7;
    calendarDays.push({ dateStr: dStr, dayNum: d, dayOfWeek });
  }

  const handleConfirm = () => {
    if (selectedDate) {
      onConfirm(selectedDate);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in font-sans">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl animate-slide-up flex flex-col max-h-[92vh] overflow-y-auto no-scrollbar text-[#1F2638]">
        {/* 모달 헤더 */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <h3 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-sky-500" />
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 상단 빠른 날짜 버튼 ([오늘], [내일], [다음 주]) */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleQuickSelect(0)}
            className="py-2.5 px-2 rounded-xl text-center font-bold text-[16px] bg-slate-100 hover:bg-slate-200 text-slate-800 transition active:scale-98"
          >
            오늘
          </button>
          <button
            type="button"
            onClick={() => handleQuickSelect(1)}
            className="py-2.5 px-2 rounded-xl text-center font-bold text-[16px] bg-slate-100 hover:bg-slate-200 text-slate-800 transition active:scale-98"
          >
            내일
          </button>
          <button
            type="button"
            onClick={() => handleQuickSelect(7)}
            className="py-2.5 px-2 rounded-xl text-center font-bold text-[16px] bg-slate-100 hover:bg-slate-200 text-slate-800 transition active:scale-98"
          >
            다음 주
          </button>
        </div>

        {/* 달력 헤더 (연/월 네비게이션) */}
        <div className="bg-[#1F2638] text-white py-2.5 px-4 rounded-2xl flex items-center justify-between">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-1.5 rounded-lg hover:bg-slate-700 transition active:scale-95 text-white"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
          </button>
          <span className="text-[19px] font-black">
            {viewYear}년 {viewMonth + 1}월
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-1.5 rounded-lg hover:bg-slate-700 transition active:scale-95 text-white"
          >
            <ChevronRight className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>

        {/* 요일 헤더 */}
        <div className="grid grid-cols-7 text-center font-bold text-[15px] pt-1 pb-1">
          <span className="text-red-500 font-extrabold">일</span>
          <span className="text-slate-700">월</span>
          <span className="text-slate-700">화</span>
          <span className="text-slate-700">수</span>
          <span className="text-slate-700">목</span>
          <span className="text-slate-700">금</span>
          <span className="text-blue-500 font-extrabold">토</span>
        </div>

        {/* 날짜 그리드 */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((item, idx) => {
            if (!item) {
              return <div key={`empty_${idx}`} className="min-h-[42px]" />;
            }

            const isSelected = selectedDate === item.dateStr;
            const isToday = item.dateStr === todayStr;

            return (
              <button
                key={item.dateStr}
                type="button"
                onClick={() => setSelectedDate(item.dateStr)}
                className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center font-bold text-[17px] transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#FBF3B4] border-[2.5px] border-[#1F2638] text-[#1F2638] font-extrabold shadow-xs scale-105'
                    : isToday
                    ? 'bg-orange-50 border border-orange-300 text-orange-900 font-extrabold'
                    : item.dayOfWeek === 0
                    ? 'text-red-500 hover:bg-slate-100'
                    : item.dayOfWeek === 6
                    ? 'text-blue-500 hover:bg-slate-100'
                    : 'text-slate-800 hover:bg-slate-100'
                }`}
              >
                <span>{item.dayNum}</span>
              </button>
            );
          })}
        </div>

        {/* 고른 날짜 안내 */}
        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-3 text-center">
          <span className="text-[14px] font-bold text-slate-500 mr-2">선택한 날짜:</span>
          <span className="text-[18px] font-extrabold text-[#1F2638]">
            {formatKoreanDate(selectedDate) || '날짜를 골라주세요'}
          </span>
        </div>

        {/* 하단 확인 버튼 */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedDate}
            className="w-full min-h-[58px] sm:min-h-[64px] rounded-[20px] bg-gradient-to-r from-[#E86E25] to-[#EB782E] text-white font-extrabold text-[20px] shadow-md active:scale-[0.99] transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer"
          >
            이 날짜로 정하기
          </button>
        </div>
      </div>
    </div>
  );
};
