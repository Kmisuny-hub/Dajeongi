/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeCompleteStep.tsx
 * 병원 등록 완료 화면 (B안 - 다정이 캐릭터 아바타 + 등록 요약 카드)
 * =================================================================
 */

import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import dajeongHappyImg from '../../../HospitalRegister/assets/dajeong_happy.png';

interface NoticeCompleteStepProps {
  appointments: any[];
  onFinish?: () => void;
  onComplete?: (items: any[]) => void;
  onGoCalendar?: () => void;
  onRegisterMore?: () => void;
}

/**
 * 날짜 문자열을 '7월 5일 (월)' 형식으로 변환
 */
function formatShortKoreanDate(dateStr?: string): string {
  if (!dateStr) return '7월 5일 (월)';
  try {
    const clean = dateStr.replace(/\./g, '-').replace(/\//g, '-');
    const parts = clean.split('-').map((v) => parseInt(v, 10));
    let y = new Date().getFullYear();
    let m = 7;
    let d = 5;

    if (parts.length === 3) {
      y = parts[0];
      m = parts[1];
      d = parts[2];
    } else if (parts.length === 2) {
      m = parts[0];
      d = parts[1];
    }

    const dateObj = new Date(y, m - 1, d);
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    const dayOfWeek = dayNames[dateObj.getDay()] || '';
    return `${m}월 ${d}일 (${dayOfWeek})`;
  } catch {
    return dateStr;
  }
}

export const NoticeCompleteStep: React.FC<NoticeCompleteStepProps> = ({
  appointments = [],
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
    } catch {
      // ignore
    }
  }, []);

  const handleConfirm = () => {
    if (onGoCalendar) {
      onGoCalendar();
    } else if (onComplete) {
      onComplete(appointments);
    } else if (onFinish) {
      onFinish();
    }
  };

  // 등록 데이터 추출 (예약 리스트 중 첫 번째/가장 빠른 항목 기준)
  const sortedAppts = [...appointments].sort((a, b) => {
    const dateA = a.date || a.visitDate || '';
    const dateB = b.date || b.visitDate || '';
    return dateA.localeCompare(dateB);
  });

  const firstAppt = sortedAppts[0] || {};
  const hospitalName =
    firstAppt.hospital_name || firstAppt.hospitalName || '분당서울대학교병원';
  const departmentName =
    firstAppt.department || firstAppt.departmentName || '진료과';

  // 날짜 포맷팅: 가장 빠른 날짜 표출 + '외 N개' (2개 이상인 경우)
  const rawDate = firstAppt.date || firstAppt.visitDate;
  const baseDateFormatted = formatShortKoreanDate(rawDate);
  const extraCount = sortedAppts.length - 1;
  const dateSummary =
    extraCount > 0
      ? `${baseDateFormatted} 외 ${extraCount}개`
      : baseDateFormatted;

  return (
    <div
      className="fixed inset-0 z-50 md:absolute flex flex-col justify-between items-center overflow-hidden font-['Pretendard','Noto_Sans_KR',sans-serif]"
      style={{ backgroundColor: '#F5F6FA' }}
    >
      <main className="w-full h-full max-w-[390px] mx-auto flex flex-col items-center px-[24px] pt-[76px] pb-[38px] box-border relative overflow-hidden">
        {/* 1. 아바타 영역 (원형 배경 + 웃는 다정이 + 우하단 체크 배지) */}
        <div className="relative w-[130px] h-[130px] flex-shrink-0">
          <div className="absolute inset-0 rounded-[65px] bg-[#DCEFE0] overflow-hidden">
            <img
              src={dajeongHappyImg}
              alt="웃고 있는 다정이"
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="absolute left-[20px] top-[16px] w-[92px] h-auto select-none"
            />
          </div>
          <div
            className="absolute -right-[4px] -bottom-[2px] w-[44px] h-[44px] box-border rounded-[22px] bg-[#2F8A4E] border-[4px] border-[#F5F6FA] flex items-center justify-center shadow-sm"
            aria-hidden="true"
          >
            <svg width="22" height="22" viewBox="0 0 24 24">
              <path
                d="M5 12.5l4.5 4.5L19 7.5"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* 2. 메인 헤더 타이틀 */}
        <h1 className="mt-[20px] mb-0 text-center text-[30px] leading-[40px] font-[900] tracking-tight text-[#1B2333]">
          병원 등록이<br />
          완료되었습니다!
        </h1>

        {/* 3. 등록 정보 요약 카드 */}
        <section className="mt-[24px] w-full box-border bg-white border border-[#E3E7EF] rounded-[26px] px-[22px] py-[16px] flex flex-col gap-[12px] shadow-sm">
          {/* 병원 이름 */}
          <div className="flex items-center gap-[16px]">
            <div
              className="w-[48px] h-[48px] flex-shrink-0 rounded-[14px] bg-[#FDEBDD] flex items-center justify-center"
              aria-hidden="true"
            >
              <svg width="26" height="26" viewBox="0 0 24 24">
                <path
                  d="M4 20V8l8-4 8 4v12z"
                  fill="none"
                  stroke="#C2591F"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M12 9v6M9 12h6"
                  stroke="#C2591F"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="text-[22px] leading-[32px] font-[700] text-[#1B2333] break-keep break-words flex-1">
              {hospitalName}
            </span>
          </div>

          {/* 진료과 */}
          <div className="flex items-center gap-[16px]">
            <div
              className="w-[48px] h-[48px] flex-shrink-0 rounded-[14px] bg-[#E4F2E8] flex items-center justify-center"
              aria-hidden="true"
            >
              <svg width="26" height="26" viewBox="0 0 24 24">
                <path
                  d="M6 3v6a4 4 0 0 0 8 0V3M10 13v3a4 4 0 0 0 8 0v-2"
                  fill="none"
                  stroke="#2F7D45"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle
                  cx="18"
                  cy="12"
                  r="2"
                  fill="none"
                  stroke="#2F7D45"
                  strokeWidth="2.2"
                />
              </svg>
            </div>
            <span className="text-[22px] leading-[32px] font-[700] text-[#1B2333] break-keep break-words flex-1">
              {departmentName}
            </span>
          </div>

          {/* 예약 일자 */}
          <div className="flex items-center gap-[16px]">
            <div
              className="w-[48px] h-[48px] flex-shrink-0 rounded-[14px] bg-[#FFF1C9] flex items-center justify-center"
              aria-hidden="true"
            >
              <svg width="26" height="26" viewBox="0 0 24 24">
                <rect
                  x="3.5"
                  y="5"
                  width="17"
                  height="15.5"
                  rx="3"
                  fill="none"
                  stroke="#8A5A12"
                  strokeWidth="2"
                />
                <path
                  d="M3.5 10h17M8 3v4M16 3v4"
                  stroke="#8A5A12"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="text-[22px] leading-[32px] font-[700] text-[#1B2333] break-keep flex-1">
              {dateSummary}
            </span>
          </div>
        </section>

        {/* 4. 확인 버튼 */}
        <button
          type="button"
          onClick={handleConfirm}
          className="mt-auto w-full h-[68px] border-0 rounded-[22px] bg-[#CF6529] hover:bg-[#B8541F] active:scale-[0.99] text-white font-['Pretendard','Noto_Sans_KR',sans-serif] text-[24px] font-[800] cursor-pointer shadow-md transition-all flex items-center justify-center"
        >
          확인
        </button>
      </main>
    </div>
  );
};
