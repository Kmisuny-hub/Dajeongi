/**
 * =================================================================
 * [ClinicNotice_OCR] SeniorTimePickerModal.tsx
 * 시니어 맞춤형 시간 선택 모달 (오전/오후 + 시:분 네이티브 숫자 키패드 입력)
 * =================================================================
 */

import React, { useState, useEffect, useRef } from 'react';

interface SeniorTimePickerModalProps {
  initialTime: string | null; // "14:30" 또는 null
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (time24: string) => void;
}

export const SeniorTimePickerModal: React.FC<SeniorTimePickerModalProps> = ({
  initialTime,
  isOpen,
  onClose,
  onConfirm,
}) => {
  // 1. 초기값 파싱
  const parseInitialTime = (timeStr: string | null) => {
    if (!timeStr) {
      return { isPm: false, hourStr: '9', minuteStr: '00' };
    }
    const parts = timeStr.split(':');
    if (parts.length >= 2) {
      let h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) || 0;
      const isPm = h >= 12;
      let displayH = h % 12;
      if (displayH === 0) displayH = 12;
      return {
        isPm,
        hourStr: String(displayH),
        minuteStr: String(m).padStart(2, '0'),
      };
    }
    return { isPm: false, hourStr: '9', minuteStr: '00' };
  };

  const [isPm, setIsPm] = useState<boolean>(false);
  const [hourStr, setHourStr] = useState<string>('9');
  const [minuteStr, setMinuteStr] = useState<string>('00');
  const [activeField, setActiveField] = useState<'hour' | 'minute'>('hour');

  const hourInputRef = useRef<HTMLInputElement>(null);
  const minuteInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const parsed = parseInitialTime(initialTime);
      setIsPm(parsed.isPm);
      setHourStr(parsed.hourStr);
      setMinuteStr(parsed.minuteStr);
      setActiveField('hour');
      setTimeout(() => {
        hourInputRef.current?.focus();
        hourInputRef.current?.select();
      }, 100);
    }
  }, [isOpen, initialTime]);

  if (!isOpen) return null;

  // 시간 입력 핸들러
  const handleHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    if (raw === '') {
      setHourStr('');
      return;
    }
    const num = parseInt(raw, 10);
    if (num > 12) {
      setHourStr('12');
    } else {
      setHourStr(raw.slice(-2));
    }

    // 2자리가 입력되면 분으로 자동 포커스
    if (raw.length >= 2) {
      minuteInputRef.current?.focus();
      minuteInputRef.current?.select();
      setActiveField('minute');
    }
  };

  // 분 입력 핸들러
  const handleMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    if (raw === '') {
      setMinuteStr('');
      return;
    }
    const num = parseInt(raw, 10);
    if (num > 59) {
      setMinuteStr('59');
    } else {
      setMinuteStr(raw.slice(-2));
    }
  };

  // 포커스 벗어날 때 기본값 보정
  const handleHourBlur = () => {
    let num = parseInt(hourStr, 10);
    if (isNaN(num) || num < 1) num = 12;
    if (num > 12) num = 12;
    setHourStr(String(num));
  };

  const handleMinuteBlur = () => {
    let num = parseInt(minuteStr, 10);
    if (isNaN(num) || num < 0) num = 0;
    if (num > 59) num = 59;
    setMinuteStr(String(num).padStart(2, '0'));
  };

  // 최종 확인
  const handleConfirm = () => {
    let h = parseInt(hourStr, 10);
    if (isNaN(h) || h < 1) h = 12;
    if (h > 12) h = 12;

    let m = parseInt(minuteStr, 10);
    if (isNaN(m) || m < 0) m = 0;
    if (m > 59) m = 59;

    let finalHour24 = h % 12;
    if (isPm) {
      finalHour24 += 12;
    }
    const h24Str = String(finalHour24).padStart(2, '0');
    const mStr = String(m).padStart(2, '0');
    onConfirm(`${h24Str}:${mStr}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-[28px] max-w-[360px] w-full p-6 shadow-2xl flex flex-col gap-5 text-[#1F2638]">
        {/* 모달 타이틀 */}
        <div className="text-[20px] font-extrabold text-[#1F2638]">
          진료/예약 시간 선택
        </div>

        {/* 상단 시/분 선택 대형 입력 박스 */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {/* 오전 / 오후 스위치 (보라색 강조) */}
          <div className="flex flex-col border-[2px] border-[#CBD5E1] rounded-[18px] overflow-hidden bg-white shadow-xs">
            <button
              type="button"
              onClick={() => setIsPm(false)}
              className={`px-3.5 py-2.5 text-[18px] font-extrabold transition-colors ${
                !isPm
                  ? 'bg-[#8E24AA] text-white'
                  : 'bg-white text-[#64748B] active:bg-gray-100'
              }`}
            >
              오전
            </button>
            <div className="h-[1.5px] bg-[#CBD5E1]" />
            <button
              type="button"
              onClick={() => setIsPm(true)}
              className={`px-3.5 py-2.5 text-[18px] font-extrabold transition-colors ${
                isPm
                  ? 'bg-[#8E24AA] text-white'
                  : 'bg-white text-[#64748B] active:bg-gray-100'
              }`}
            >
              오후
            </button>
          </div>

          {/* 시간 (Hour) 입력 박스 (모바일 네이티브 숫자 키보드 자동 호출) */}
          <div className="flex-1 flex flex-col items-center">
            <input
              ref={hourInputRef}
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              value={hourStr}
              onChange={handleHourChange}
              onFocus={() => setActiveField('hour')}
              onBlur={handleHourBlur}
              className={`w-full min-h-[82px] rounded-[20px] text-center text-[40px] font-extrabold outline-none transition-all ${
                activeField === 'hour'
                  ? 'bg-[#D6EDE9] border-[2.5px] border-[#0D7A68] text-[#0A5D4F] shadow-sm'
                  : 'bg-[#F8FAFC] border-2 border-[#E2E8F0] text-[#334155]'
              }`}
            />
            <span className="text-[14px] font-extrabold text-[#64748B] mt-1.5">시간</span>
          </div>

          {/* 구분자 콜론 */}
          <div className="text-[34px] font-extrabold text-[#1F2638] pb-5">:</div>

          {/* 분 (Minute) 입력 박스 (모바일 네이티브 숫자 키보드 자동 호출) */}
          <div className="flex-1 flex flex-col items-center">
            <input
              ref={minuteInputRef}
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              value={minuteStr}
              onChange={handleMinuteChange}
              onFocus={() => setActiveField('minute')}
              onBlur={handleMinuteBlur}
              className={`w-full min-h-[82px] rounded-[20px] text-center text-[40px] font-extrabold outline-none transition-all ${
                activeField === 'minute'
                  ? 'bg-[#D6EDE9] border-[2.5px] border-[#0D7A68] text-[#0A5D4F] shadow-sm'
                  : 'bg-[#F8FAFC] border-2 border-[#E2E8F0] text-[#334155]'
              }`}
            />
            <span className="text-[14px] font-extrabold text-[#64748B] mt-1.5">분</span>
          </div>
        </div>

        {/* 하단 취소 / 확인 액션 버튼 (시계 아이콘 및 선택 요약) */}
        <div className="flex justify-between items-center pt-3 border-t border-[#E2E8F0]">
          <div className="text-[15px] font-bold text-[#64748B]">
            선택: <span className="text-[#0D7A68] font-extrabold">{isPm ? '오후' : '오전'} {hourStr || '0'}시 {minuteStr || '00'}분</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-[14px] text-[18px] font-extrabold text-[#0D7A68] active:bg-gray-100"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-5 py-2.5 rounded-[14px] bg-[#0D7A68] text-white text-[18px] font-extrabold shadow-sm active:bg-[#0A5D4F]"
            >
              확인
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
