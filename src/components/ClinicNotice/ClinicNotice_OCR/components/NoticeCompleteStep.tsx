/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeCompleteStep.tsx
 * 6. 병원 일정 등록 완료 화면 (3번째 약 복용 완료 화면 UI 완벽 융합)
 * =================================================================
 */

import React, { useEffect } from 'react';
import { ClinicAppointment } from '../types';
import { formatTimeKorean } from '../validationUtils';
import confetti from 'canvas-confetti';

interface NoticeCompleteStepProps {
  appointments: ClinicAppointment[] | any[];
  onFinish?: () => void;
  onComplete?: (items: any[]) => void;
  onGoCalendar?: () => void;
  onRegisterMore?: () => void;
}

export const NoticeCompleteStep: React.FC<NoticeCompleteStepProps> = ({
  appointments,
  onFinish,
  onComplete,
  onGoCalendar,
}) => {
  useEffect(() => {
    // 성공 축하 컨페티 효과
    try {
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch (err) {
      // ignore
    }
  }, []);

  const handleFinish = () => {
    if (onGoCalendar) {
      onGoCalendar();
    } else if (onComplete) {
      onComplete(appointments);
    } else if (onFinish) {
      onFinish();
    }
  };

  const firstAppt = appointments[0] || {};
  const hospitalName =
    firstAppt.hospital_name || firstAppt.hospitalName || '병원';
  const departmentName =
    firstAppt.department || firstAppt.departmentName || '진료과';

  // 일정 요약 텍스트
  let scheduleSummary = '';
  if (appointments.length === 1) {
    scheduleSummary = `${firstAppt.date || ''} ${
      firstAppt.time ? `(${formatTimeKorean(firstAppt.time)})` : ''
    }`.trim();
  } else if (appointments.length > 1) {
    scheduleSummary = `${firstAppt.date || ''} 외 ${appointments.length - 1}건`;
  } else {
    scheduleSummary = '등록 완료';
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#F8FAFC] text-[#1F2638] font-sans">
      <div className="p-6 flex flex-col items-center justify-center gap-6 flex-1 max-w-[420px] mx-auto w-full my-auto">
        {/* 성공 체크 원형 아이콘 (3번째 사진 스타일) */}
        <div className="w-24 h-24 rounded-full bg-[#D1F0DB] flex items-center justify-center shadow-xs">
          <svg
            className="w-12 h-12 text-[#1E7E34]"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            strokeWidth={3}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        {/* 타이틀 및 서브텍스트 */}
        <div className="text-center flex flex-col gap-2">
          <h2 className="text-[28px] font-extrabold text-[#1F2638] tracking-tight">
            병원 일정 등록 완료!
          </h2>
          <p className="text-[16px] text-[#475569] font-medium leading-relaxed px-2">
            등록하신 병원 방문 일정이 어르신의 병원 일정에 성공적으로 추가되었습니다.
          </p>
        </div>

        {/* 요약 정보 카드 (3번째 사진 레이아웃과 100% 일치) */}
        <div className="w-full bg-white border border-[#E2E8F0] rounded-[24px] p-6 flex flex-col gap-4 shadow-sm">
          <div className="flex justify-between items-center text-[16px]">
            <span className="font-bold text-[#64748B]">등록된 병원</span>
            <span className="font-extrabold text-[#1F2638] text-right">{hospitalName}</span>
          </div>

          <div className="flex justify-between items-center text-[16px]">
            <span className="font-bold text-[#64748B]">진료과</span>
            <span className="font-extrabold text-[#1F2638] text-right">{departmentName}</span>
          </div>

          <div className="flex justify-between items-center text-[16px]">
            <span className="font-bold text-[#64748B]">예약 일정</span>
            <span className="font-extrabold text-[#1F2638] text-right">{scheduleSummary}</span>
          </div>
        </div>

        {/* 주황색 병원 일정 상세 정보 확인하기 단일 버튼 */}
        <div className="w-full mt-2">
          <button
            type="button"
            onClick={handleFinish}
            className="w-full min-h-[64px] rounded-[20px] bg-[#E86E25] text-white font-extrabold text-[20px] shadow-md active:bg-[#D45E17] active:scale-[0.99] transition-all flex items-center justify-center"
          >
            병원 일정 상세 정보 확인하기
          </button>
        </div>
      </div>
    </div>
  );
};
