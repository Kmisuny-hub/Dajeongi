import React from 'react';
import { useDajeongStore } from '../store/dajeongStore';
import { Heart, RefreshCw, Smartphone, Users } from 'lucide-react';
import { NavigationBar } from './NavigationBar';

export interface LayoutProps {
  children: React.ReactNode;
  currentTab?: string;
  onTabChange?: (tab: string) => void;
  showTopBar?: boolean;
  showBottomNav?: boolean;
}

/**
 * [프로젝트 공통 Layout 컴포넌트]
 * 1. 모바일 화면 (< md):
 *    - w-full min-h-dvh bg-white 적용 (상단 어두운 여백 및 중앙 정렬 flex 완전 제거)
 * 2. 데스크톱 화면 (md: 이상):
 *    - 어두운 배경(md:bg-slate-900), 중앙 정렬, 스마트폰 목업 프레임(md:max-w-[430px] md:h-[844px]) 적용
 * 3. 상단 GNB (09:41 및 모드 전환 탭):
 *    - sticky top-0 z-20 고정 및 상단 Safe Area 확보
 *    - 개별 페이지 상단 헤더 GNB 고정 규격: h-[58px] min-h-[58px] max-h-[58px] px-4
 * 4. 본문 (<main>):
 *    - flex-1 min-h-0 flex flex-col relative overflow-hidden 구조로 하단 GNB와의 불필요한 틈(gap) 발생 방지
 * 5. 하단 GNB (NavigationBar):
 *    - flex-shrink-0 w-full z-20 고정 및 하단 Safe Area 적용
 *    - 하단 GNB 고정 규격: h-[76px] min-h-[76px] max-h-[76px] px-3
 */
export const Layout: React.FC<LayoutProps> = ({
  children,
  currentTab = 'home',
  onTabChange,
  showTopBar = false,
  showBottomNav = true,
}) => {
  const { role, setRole, resetToDefault } = useDajeongStore();

  return (
    <div className="w-full h-[100dvh] max-h-[100dvh] overflow-hidden bg-white md:min-h-screen md:h-auto md:bg-slate-900 text-slate-800 md:flex md:flex-col md:items-center md:justify-center md:p-4 select-none">
      {/* PC 환경용 협업 개발 도구 헤더 (3인 개발 편의) - 데스크톱에서만 표출 */}
      <header className="hidden md:flex items-center justify-between w-full max-w-[430px] mb-2 px-3.5 py-1.5 bg-slate-800/90 backdrop-blur-md rounded-full text-xs text-slate-300 border border-slate-700 shadow-md">
        <div className="flex items-center gap-1.5 font-medium text-orange-400">
          <Heart className="w-3.5 h-3.5 fill-orange-400 text-orange-400" />
          <span>다정이 모바일 웹 (공통 레이아웃)</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setRole(role === 'SENIOR' ? 'GUARDIAN' : 'SENIOR')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-700 hover:bg-slate-600 text-white transition active:scale-95 cursor-pointer"
            title="시니어 ↔ 보호자 모드 즉시 전환"
          >
            <Users className="w-3 h-3 text-orange-400" />
            <span className="font-semibold text-orange-300">
              {role === 'SENIOR' ? '시니어 모드' : '보호자 모드'}
            </span>
          </button>
          <button
            onClick={resetToDefault}
            className="p-1 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
            title="초기 샘플 데이터 복구"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      </header>

      {/* 스마트폰 화면 컨테이너 (모바일: w-full h-[100dvh] max-h-[100dvh] overflow-hidden / 데스크톱: max-w-[430px] h-[844px] 목업 프레임, 상단 4px 여백 적용) */}
      <div className="w-full h-[100dvh] max-h-[100dvh] bg-white overflow-hidden flex flex-col relative pt-1 md:min-h-0 md:max-w-[430px] md:h-[844px] md:rounded-[44px] md:shadow-2xl md:border-[8px] md:border-slate-800 md:[transform:translateZ(0)]">
        {/* 상단 GNB (모드 전환 탭 영역) - sticky top-0 z-20으로 상단 완전 고정 */}
        {showTopBar && (
          <div className="flex-shrink-0 sticky top-0 z-20 w-full bg-white pt-[max(0.625rem,env(safe-area-inset-top))] px-4 pb-2 flex justify-end items-center text-[12px] font-semibold text-slate-600 border-b border-slate-100 shadow-2xs">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setRole(role === 'SENIOR' ? 'GUARDIAN' : 'SENIOR')}
                className="text-[11px] bg-orange-100 hover:bg-orange-200 text-orange-800 font-black px-3 py-1 rounded-full flex items-center gap-1.5 active:scale-95 transition shadow-xs cursor-pointer"
                title="클릭하여 시니어 ↔ 보호자 화면 전환"
              >
                <Users className="w-3.5 h-3.5 text-orange-600" />
                <span>{role === 'SENIOR' ? '시니어 모드 (전환 탭)' : '보호자 모드 (전환 탭)'}</span>
              </button>
              <Smartphone className="w-4 h-4 text-slate-400" />
            </div>
          </div>
        )}

        {/* 페이지 본문 (<main>) 영역:
            - flex-1 flex flex-col min-h-0 relative overflow-hidden
            - 하단 GNB와 자연스럽게 맞닿도록 하여 불필요한 여백 틈이나 잘림 현상을 방지합니다.
        */}
        <main
          id="mobile-main-scroll"
          data-scroll-container
          className="flex-1 flex flex-col min-h-0 relative overflow-hidden"
        >
          {children}
        </main>

        {/* 하단 GNB: flex-shrink-0 w-full z-20 고정 */}
        {showBottomNav && (
          <NavigationBar currentTab={currentTab} onTabChange={onTabChange} />
        )}
      </div>
    </div>
  );
};

export default Layout;
