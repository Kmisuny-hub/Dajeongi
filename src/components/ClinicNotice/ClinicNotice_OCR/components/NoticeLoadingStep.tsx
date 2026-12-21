/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeLoadingStep.tsx
 * 분석 중 화면 (C안 - 다정이 캐릭터 + 말풍선 + 돋보기 애니메이션)
 * =================================================================
 */

import React, { useState, useEffect } from 'react';
import dajeongCuriousImg from '../../../HospitalRegister/assets/dajeong_curious.png';

export const NoticeLoadingStep: React.FC = () => {
  const [activeMsgIndex, setActiveMsgIndex] = useState<number>(0);

  // 말풍선 문구 2개 ("안내문을 읽고 있어요" / "끄지 말고 기다려주세요")가 6초마다 페이드로 번갈아 바뀜
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveMsgIndex((prev) => (prev === 0 ? 1 : 0));
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  // 모바일 화면(< 768px)에서만 상단 노치/상태바 및 하단 바 영역을 #FBEFE2로 일치시키기 위한 테마색 및 배경 동기화
  useEffect(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    if (!isMobile) return;

    const originalBodyBg = document.body.style.backgroundColor;
    const originalHtmlBg = document.documentElement.style.backgroundColor;
    let metaThemeColor = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    if (!metaThemeColor) {
      metaThemeColor = document.createElement('meta');
      metaThemeColor.setAttribute('name', 'theme-color');
      document.head.appendChild(metaThemeColor);
    }
    const originalThemeColor = metaThemeColor.getAttribute('content');

    document.documentElement.style.backgroundColor = '#FBEFE2';
    document.body.style.backgroundColor = '#FBEFE2';
    metaThemeColor.setAttribute('content', '#FBEFE2');

    return () => {
      document.documentElement.style.backgroundColor = originalHtmlBg;
      document.body.style.backgroundColor = originalBodyBg;
      if (metaThemeColor && originalThemeColor) {
        metaThemeColor.setAttribute('content', originalThemeColor);
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 md:absolute md:inset-0 z-50 w-full h-full min-h-[100dvh] md:min-h-0 bg-[#FBEFE2] text-[#1B2333] flex items-center justify-center font-['Pretendard','Noto_Sans_KR',sans-serif] overflow-hidden select-none"
      style={{
        backgroundColor: '#FBEFE2',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <main className="w-full max-w-[390px] h-[844px] min-h-[844px] bg-[#FBEFE2] text-[#1B2333] relative overflow-hidden flex flex-col justify-between mx-auto select-none">
        {/* 인라인 애니메이션 스타일 정의 */}
        <style>{`
          @keyframes dajeong-dot {
            0%, 100% { transform: translateY(0); opacity: 0.35; }
            40% { transform: translateY(-8px); opacity: 1; }
          }
          @keyframes dajeong-sweep {
            0%, 100% { transform: translate(-60px, 0) rotate(-6deg); }
            50% { transform: translate(50px, 6px) rotate(5deg); }
          }
          @keyframes dajeong-sway {
            0%, 100% { transform: translateX(-5px) rotate(-2deg); }
            50% { transform: translateX(5px) rotate(2deg); }
          }
          @media (prefers-reduced-motion: reduce) {
            .dajeong-anim-dot, .dajeong-anim-sweep, .dajeong-anim-sway {
              animation: none !important;
            }
          }
        `}</style>

        {/* 1. 말풍선 */}
        <div className="absolute left-[24px] right-[24px] top-[150px] bg-white rounded-[28px] px-[20px] pt-[28px] pb-[30px] shadow-[0_8px_24px_rgba(160,100,40,0.12)] flex flex-col items-center gap-[18px] z-30">
          <div className="relative w-full h-[44px]" aria-live="polite">
            <p
              className={`absolute inset-0 m-0 text-center text-[28px] leading-[44px] font-[900] tracking-tight transition-opacity duration-600 ${
                activeMsgIndex === 0 ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              안내문을 읽고 있어요
            </p>
            <p
              className={`absolute inset-0 m-0 text-center text-[28px] leading-[44px] font-[900] tracking-tight transition-opacity duration-600 ${
                activeMsgIndex === 1 ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              끄지 말고 기다려주세요
            </p>
          </div>

          {/* 튀는 점 3개 */}
          <div className="flex gap-[10px]" aria-hidden="true">
            <div
              className="w-[14px] h-[14px] rounded-[7px] bg-[#D4692F] dajeong-anim-dot"
              style={{ animation: 'dajeong-dot 1.2s ease-in-out infinite' }}
            />
            <div
              className="w-[14px] h-[14px] rounded-[7px] bg-[#D4692F] dajeong-anim-dot"
              style={{ animation: 'dajeong-dot 1.2s ease-in-out infinite 0.2s' }}
            />
            <div
              className="w-[14px] h-[14px] rounded-[7px] bg-[#D4692F] dajeong-anim-dot"
              style={{ animation: 'dajeong-dot 1.2s ease-in-out infinite 0.4s' }}
            />
          </div>

          {/* 말풍선 꼬리 */}
          <svg
            className="absolute -bottom-[20px] left-[160px]"
            width="36"
            height="22"
            viewBox="0 0 36 22"
            aria-hidden="true"
          >
            <path d="M0 0 H36 L18 22 Z" fill="#FFFFFF" />
          </svg>
        </div>

        {/* 2. 다정이 캐릭터 (종이 뒤로 배치) */}
        <img
          className="absolute left-[96px] top-[360px] w-[200px] h-auto z-0 dajeong-anim-sway"
          style={{ animation: 'dajeong-sway 4s ease-in-out infinite' }}
          src={dajeongCuriousImg}
          alt="돋보기를 들고 안내문을 들여다보는 다정이"
        />

        {/* 3. 안내문 종이 (다정이 앞, 돋보기 뒤) */}
        <div
          className="absolute left-[22px] top-[580px] w-[346px] h-[300px] box-border bg-white border-2 border-[#EBD9C3] rounded-[18px] px-[26px] py-[24px] rotate-[-3deg] flex flex-col gap-[14px] z-10"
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

        {/* 4. 돋보기 (종이 앞 z-20) */}
        <div
          className="absolute left-[118px] top-[556px] w-[160px] h-[120px] z-20 pointer-events-none dajeong-anim-sweep"
          style={{ animation: 'dajeong-sweep 4s ease-in-out infinite' }}
          aria-hidden="true"
        >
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
            <circle cx="124" cy="18" r="14" fill="#F9D3B1" stroke="#3B2A1E" strokeWidth="3" />
            <path
              d="M116 14 Q121 11 126 13 M115 20 Q120 17 125 19"
              fill="none"
              stroke="#3B2A1E"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </main>
    </div>
  );
};
