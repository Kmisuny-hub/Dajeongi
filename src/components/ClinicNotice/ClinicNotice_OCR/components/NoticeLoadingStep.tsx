/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeLoadingStep.tsx
 * 3. 기다리는 화면 (시니어 맞춤 안심 멘트 및 스피너)
 * =================================================================
 */

import React from 'react';

export const NoticeLoadingStep: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#F5F7FA] text-[#1F2638] font-sans p-6 text-center">
      <div className="max-w-[390px] w-full flex flex-col items-center gap-6 py-6">
        {/* 스피너 및 별빛 배지 */}
        <div className="relative w-[120px] h-[120px] rounded-full bg-[#FCEBDB] flex items-center justify-center shadow-inner">
          <svg
            aria-hidden="true"
            className="w-14 h-14 animate-spin text-[#D9682B]"
            viewBox="0 0 56 56"
            fill="none"
          >
            <path
              d="M28 6a22 22 0 1 0 22 22"
              stroke="#D9682B"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute -right-1 -bottom-1 w-11 h-11 rounded-full bg-[#E9A23B] border-[3px] border-[#F5F7FA] text-white flex items-center justify-center text-xl font-bold shadow-sm">
            ✦
          </span>
        </div>

        {/* 메인 안심 타이틀 */}
        <div className="flex flex-col gap-2">
          <h2 className="text-[25px] font-extrabold leading-snug text-[#1F2638]">
            다정이가 안내문을<br />
            꼼꼼히 읽고 있어요
          </h2>
          <p className="text-[18px] text-[#334155] leading-relaxed">
            틀리지 않게 천천히 보고 있어서<br />
            시간이 조금 걸려요. 걱정 마세요!
          </p>
        </div>

        {/* 진행 상황 안내 박스 */}
        <div className="w-full bg-[#FDF5EC] border-2 border-[#F3D9B5] rounded-[22px] p-5 text-left flex flex-col gap-3 text-[17px] font-extrabold text-[#9A3412] shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-[#D9682B]">✓</span>
            <span>병원 이름과 진료과를 읽고 있어요</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#D9682B]">✓</span>
            <span>예약 날짜와 시간을 두 번 확인해요</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#D9682B]">✓</span>
            <span>챙겨야 할 주의사항을 찾고 있어요</span>
          </div>
        </div>

        {/* 안내 서브 텍스트 */}
        <div className="text-[16px] font-bold text-[#64748B] mt-2">
          이 화면을 끄지 말고 기다려 주세요
        </div>
      </div>
    </div>
  );
};
