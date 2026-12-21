import React, { useState, useEffect } from 'react';

export const MedAnalyzingScreen: React.FC = () => {
  const [activeMsgIndex, setActiveMsgIndex] = useState<number>(0);

  // 문구 2개를 6초마다 번갈아 페이드 전환
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveMsgIndex((prev) => (prev === 0 ? 1 : 0));
    }, 6000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-center items-center overflow-hidden font-['Pretendard','Noto_Sans_KR',sans-serif] select-none"
      style={{ backgroundColor: '#FBEFE2' }}
    >
      <style>{`
        @keyframes med-dot {
          0%, 100% { transform: translateY(0); opacity: .35; }
          40% { transform: translateY(-8px); opacity: 1; }
        }
        @keyframes med-sweep {
          0%, 100% { transform: translate(-60px, 0) rotate(-6deg); }
          50% { transform: translate(50px, 6px) rotate(5deg); }
        }
        @keyframes med-sway {
          0%, 100% { transform: translateX(-5px) rotate(-2deg); }
          50% { transform: translateX(5px) rotate(2deg); }
        }
        .med-dot-1 { animation: med-dot 1.2s ease-in-out infinite; }
        .med-dot-2 { animation: med-dot 1.2s ease-in-out infinite 0.2s; }
        .med-dot-3 { animation: med-dot 1.2s ease-in-out infinite 0.4s; }
        .med-sweep-anim { animation: med-sweep 4s ease-in-out infinite; }
        .med-sway-anim { animation: med-sway 4s ease-in-out infinite; }

        @media (prefers-reduced-motion: reduce) {
          .med-dot-1, .med-dot-2, .med-dot-3, .med-sweep-anim, .med-sway-anim {
            animation: none !important;
          }
        }
      `}</style>

      {/* 390x844 기준 레이아웃 래퍼 */}
      <div className="w-full h-full max-w-[430px] mx-auto relative overflow-hidden">
        {/* 1. 말풍선 (z-index: 10) */}
        <div
          className="absolute left-6 right-6 top-[150px] bg-white rounded-[28px] pt-7 pb-[30px] px-5 flex flex-col items-center gap-[18px] z-10"
          style={{ boxShadow: '0 8px 24px rgba(160, 100, 40, 0.12)' }}
        >
          {/* 메시지 텍스트 2개 (6초마다 페이드 전환) */}
          <div className="relative w-full h-[44px]" aria-live="polite">
            <p
              className={`absolute inset-0 m-0 text-center text-[28px] leading-[44px] font-[900] text-[#1B2333] transition-opacity duration-600 ease-in-out ${
                activeMsgIndex === 0 ? 'opacity-100' : 'opacity-0'
              }`}
            >
              약 정보를 읽고 있어요
            </p>
            <p
              className={`absolute inset-0 m-0 text-center text-[28px] leading-[44px] font-[900] text-[#1B2333] transition-opacity duration-600 ease-in-out ${
                activeMsgIndex === 1 ? 'opacity-100' : 'opacity-0'
              }`}
            >
              끄지 말고 기다려주세요
            </p>
          </div>

          {/* 3개 주황색 점 애니메이션 */}
          <div className="flex gap-[10px]" aria-hidden="true">
            <div className="w-[14px] h-[14px] rounded-full bg-[#D4692F] med-dot-1" />
            <div className="w-[14px] h-[14px] rounded-full bg-[#D4692F] med-dot-2" />
            <div className="w-[14px] h-[14px] rounded-full bg-[#D4692F] med-dot-3" />
          </div>

          {/* 말풍선 꼬리 */}
          <svg
            className="absolute -bottom-[20px] left-1/2 -translate-x-1/2"
            width="36"
            height="22"
            viewBox="0 0 36 22"
            aria-hidden="true"
          >
            <path d="M0 0 H36 L18 22 Z" fill="#FFFFFF" />
          </svg>
        </div>

        {/* 2. 다정이 캐릭터 (종이 '뒤'에 배치되어 상체만 노출됨: z-index: 20) */}
        <div className="absolute left-1/2 -translate-x-1/2 top-[360px] w-[200px] pointer-events-none z-20 flex justify-center">
          <img
            src="/images/characters/dajeong_curious.png"
            alt="돋보기를 들고 약 봉투를 들여다보는 다정이"
            className="w-[200px] h-auto med-sway-anim"
          />
        </div>

        {/* 3. 처방전 / 약봉투 종이 (다정이 '앞'에 배치되어 다정이의 가슴/이름표 아래를 가림: z-index: 30) */}
        <div
          className="absolute left-1/2 -translate-x-1/2 top-[580px] w-[calc(100%-44px)] max-w-[346px] h-[300px] bg-white border-2 border-[#EBD9C3] rounded-[18px] p-[24px_26px] -rotate-3 flex flex-col gap-[14px] pointer-events-none z-30"
          aria-hidden="true"
        >
          <div className="flex items-center gap-[10px]">
            <div className="w-[22px] h-[22px] rounded-[6px] bg-[#D4692F]" />
            <div className="w-[120px] h-[11px] rounded-[6px] bg-[#4A5263]" />
          </div>
          <div className="h-[10px] rounded-[5px] bg-[#E3E6EC] w-full" />
          <div className="h-[16px] rounded-[5px] bg-[#FBE6A6] w-[72%]" />
          <div className="h-[10px] rounded-[5px] bg-[#E3E6EC] w-[90%]" />
          <div className="h-[10px] rounded-[5px] bg-[#E3E6EC] w-[60%]" />
        </div>

        {/* 4. 돋보기 (종이 '위'에서 좌우로 스캔 모션: z-index: 40) */}
        <div
          className="absolute left-1/2 -translate-x-1/2 top-[556px] w-[160px] h-[120px] pointer-events-none z-40 flex justify-center"
          aria-hidden="true"
        >
          <div className="med-sweep-anim w-[160px] h-[120px]">
            <svg width="160" height="120" viewBox="0 0 160 120">
              <line
                x1="72"
                y1="54"
                x2="120"
                y2="20"
                stroke="#B4602B"
                strokeWidth="13"
                strokeLinecap="round"
              />
              <circle
                cx="46"
                cy="78"
                r="34"
                fill="rgba(255,255,255,0.4)"
                stroke="#6E4322"
                strokeWidth="8"
              />
              <path
                d="M28 66 A20 20 0 0 1 40 56"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <circle
                cx="124"
                cy="18"
                r="14"
                fill="#F9D3B1"
                stroke="#3B2A1E"
                strokeWidth="3"
              />
              <path
                d="M116 14 Q121 11 126 13 M115 20 Q120 17 125 19"
                fill="none"
                stroke="#3B2A1E"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
