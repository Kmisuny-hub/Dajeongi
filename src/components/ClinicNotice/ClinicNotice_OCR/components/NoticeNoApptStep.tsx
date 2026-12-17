/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeNoApptStep.tsx
 * 5. 예약 일정이 없는 안내문 화면
 * =================================================================
 */

import React from 'react';

interface NoticeNoApptStepProps {
  onManualInput: () => void;
  onRetake: () => void;
  onBack?: () => void;
}

export const NoticeNoApptStep: React.FC<NoticeNoApptStepProps> = ({
  onManualInput,
  onRetake,
  onBack,
}) => {
  return (
    <div className="flex flex-col min-h-screen bg-[#F5F7FA] text-[#1F2638] font-sans pb-10">
      {/* 상단 네비게이션 */}
      <div className="h-16 border-b border-[#E3E8EF] bg-white flex items-center px-4 sticky top-0 z-10">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 min-h-[44px] text-[18px] font-bold text-[#475569] active:opacity-70"
          >
            ← 홈으로
          </button>
        )}
        <div className="flex-1 text-center text-[20px] font-extrabold pr-12">
          병원 일정 등록
        </div>
      </div>

      <div className="p-6 flex flex-col items-center justify-center gap-6 flex-1 max-w-[400px] mx-auto w-full text-center">
        <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-8 flex flex-col gap-3 w-full shadow-sm">
          <div className="text-4xl">📋</div>
          <div className="text-[24px] font-extrabold leading-snug">
            다음 예약이 없는<br />
            안내문이에요
          </div>
          <div className="text-[18px] text-[#334155] leading-relaxed">
            글자로 일정을<br />
            직접 입력하시겠어요?
          </div>
        </div>

        <div className="flex flex-col gap-3 w-full">
          <button
            type="button"
            onClick={onManualInput}
            className="min-h-[68px] rounded-[18px] bg-[#BF5512] text-white text-[20px] font-extrabold shadow-md active:bg-[#9C430B] active:scale-[0.99] transition-transform"
          >
            글자로 직접 입력하기
          </button>

          <button
            type="button"
            onClick={onRetake}
            className="min-h-[60px] rounded-[18px] bg-white border-2 border-[#CBD5E1] text-[#475569] text-[18px] font-bold active:bg-gray-50"
          >
            다른 안내문 사진 찍기
          </button>
        </div>

        <div className="text-[15px] font-medium text-[#64748B]">
          누르면 &apos;직접 선택하기&apos; 등록 화면으로 가요
        </div>
      </div>
    </div>
  );
};
