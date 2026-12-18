/**
 * =================================================================
 * [ClinicNotice_OCR] SeniorTimePickerModal.tsx
 * 예약 시간 설정 팝업 모달 (약 등록의 시간 설정 팝업과 동일한 UI)
 * =================================================================
 */

import React, { useState, useEffect } from 'react';
import { X, Clock } from 'lucide-react';

interface SeniorTimePickerModalProps {
  initialTime: string | null; // "14:30", "10:10" 또는 null / ""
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
  const [isPm, setIsPm] = useState<boolean>(false);
  const [hourInputStr, setHourInputStr] = useState<string>('09');
  const [minuteInputStr, setMinuteInputStr] = useState<string>('00');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      if (initialTime && /^\d{1,2}:\d{2}$/.test(initialTime.trim())) {
        const [hRaw, mRaw] = initialTime.trim().split(':');
        const h = parseInt(hRaw, 10);
        const m = parseInt(mRaw, 10);
        setIsPm(h >= 12);
        let displayH = h % 12;
        if (displayH === 0) displayH = 12;
        setHourInputStr(String(displayH).padStart(2, '0'));
        setMinuteInputStr(String(m).padStart(2, '0'));
      } else {
        // 기본 09:00 오전
        setIsPm(false);
        setHourInputStr('09');
        setMinuteInputStr('00');
      }
    }
  }, [isOpen, initialTime]);

  if (!isOpen) return null;

  // 유효성 검사
  const validateInputs = (hStr: string, mStr: string): boolean => {
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);

    if (isNaN(h) || h < 1 || h > 12) {
      setErrorMessage('시간은 1부터 12 사이로 입력해 주세요.');
      return false;
    }
    if (isNaN(m) || m < 0 || m > 59) {
      setErrorMessage('분은 0부터 59 사이로 입력해 주세요.');
      return false;
    }

    setErrorMessage(null);
    return true;
  };

  const handleHourChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setHourInputStr(clean);
    if (clean.length > 0) {
      validateInputs(clean, minuteInputStr);
    }
  };

  const handleMinuteChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setMinuteInputStr(clean);
    if (clean.length > 0) {
      validateInputs(hourInputStr, clean);
    }
  };

  const handleHourBlur = () => {
    let num = parseInt(hourInputStr, 10);
    if (isNaN(num) || num < 1) num = 1;
    if (num > 12) num = 12;
    const formatted = String(num).padStart(2, '0');
    setHourInputStr(formatted);
    validateInputs(formatted, minuteInputStr);
  };

  const handleMinuteBlur = () => {
    let num = parseInt(minuteInputStr, 10);
    if (isNaN(num) || num < 0) num = 0;
    if (num > 59) num = 59;
    const formatted = String(num).padStart(2, '0');
    setMinuteInputStr(formatted);
    validateInputs(hourInputStr, formatted);
  };

  const isValid = (() => {
    const h = parseInt(hourInputStr, 10);
    const m = parseInt(minuteInputStr, 10);
    return !isNaN(h) && h >= 1 && h <= 12 && !isNaN(m) && m >= 0 && m <= 59;
  })();

  const handleConfirm = () => {
    if (!validateInputs(hourInputStr, minuteInputStr)) return;

    let h = parseInt(hourInputStr, 10);
    let m = parseInt(minuteInputStr, 10);
    if (isNaN(h)) h = 9;
    if (isNaN(m)) m = 0;

    let finalHour24 = h % 12;
    if (isPm) {
      finalHour24 += 12;
    }

    const h24Str = String(finalHour24).padStart(2, '0');
    const mStr = String(m).padStart(2, '0');
    onConfirm(`${h24Str}:${mStr}`);
    onClose();
  };

  const handleClearTime = () => {
    onConfirm('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in font-sans"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-[340px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 상단 헤더: 제목 + 닫기 버튼 */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-sky-500" />
            <span>예약 시간 설정</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 중단 시계 섹션: [오전/오후] [시간] : [분] */}
        <div className="flex items-start justify-center gap-2.5 pt-1">
          {/* 오전 / 오후 수직 분할 토글 */}
          <div className="w-[76px] h-[96px] rounded-2xl border-2 border-sky-400 bg-white flex flex-col overflow-hidden shrink-0 shadow-2xs">
            <button
              type="button"
              onClick={() => setIsPm(false)}
              className={`flex-1 flex items-center justify-center text-[18px] font-black transition cursor-pointer ${
                !isPm ? 'bg-sky-100 text-sky-900 font-black' : 'bg-white text-slate-500 hover:bg-slate-50'
              }`}
            >
              오전
            </button>
            <div className="w-full h-[2px] bg-sky-400" />
            <button
              type="button"
              onClick={() => setIsPm(true)}
              className={`flex-1 flex items-center justify-center text-[18px] font-black transition cursor-pointer ${
                isPm ? 'bg-sky-100 text-sky-900 font-black' : 'bg-white text-slate-500 hover:bg-slate-50'
              }`}
            >
              오후
            </button>
          </div>

          {/* 시간 입력 박스 + 라벨 */}
          <div className="flex flex-col items-center">
            <div className="w-[96px] h-[96px] rounded-2xl border-2 border-sky-400 bg-white flex items-center justify-center shadow-2xs">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={2}
                value={hourInputStr}
                onChange={(e) => handleHourChange(e.target.value)}
                onBlur={handleHourBlur}
                className="w-full h-full text-center text-[44px] font-black text-slate-900 focus:outline-hidden bg-transparent"
              />
            </div>
            <span className="text-[14px] font-bold text-slate-500 mt-1.5">시간</span>
          </div>

          {/* 콜론 구분 기호 */}
          <div className="h-[96px] flex items-center justify-center text-[32px] font-black text-slate-800 pb-1 px-0.5">
            :
          </div>

          {/* 분 입력 박스 + 라벨 */}
          <div className="flex flex-col items-center">
            <div className="w-[96px] h-[96px] rounded-2xl border-2 border-sky-400 bg-white flex items-center justify-center shadow-2xs">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={2}
                value={minuteInputStr}
                onChange={(e) => handleMinuteChange(e.target.value)}
                onBlur={handleMinuteBlur}
                className="w-full h-full text-center text-[44px] font-black text-slate-900 focus:outline-hidden bg-transparent"
              />
            </div>
            <span className="text-[14px] font-bold text-slate-500 mt-1.5">분</span>
          </div>
        </div>

        {/* 에러 메시지 알림 */}
        {errorMessage && (
          <p className="text-center text-[13px] font-bold text-[#E5484D] animate-fade-in">
            {errorMessage}
          </p>
        )}

        {/* 하단 취소 / 확인 액션 버튼 */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[17px] transition active:scale-95 cursor-pointer"
          >
            취소
          </button>
          <button
            type="button"
            disabled={!isValid}
            onClick={handleConfirm}
            className={`py-3 rounded-xl font-black text-[17px] transition active:scale-95 cursor-pointer shadow-xs ${
              isValid
                ? 'bg-sky-500 hover:bg-sky-600 text-white'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            확인
          </button>
        </div>

        {/* 시간 지우기 링크 */}
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={handleClearTime}
            className="text-[14px] font-bold text-slate-400 hover:text-slate-600 underline cursor-pointer"
          >
            시간 지우기
          </button>
        </div>
      </div>
    </div>
  );
};
