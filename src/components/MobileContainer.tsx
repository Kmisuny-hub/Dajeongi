import React from 'react';
import { useDajeongStore } from '../store/dajeongStore';
import { Heart, RefreshCw, Smartphone, Users } from 'lucide-react';

interface MobileContainerProps {
  children: React.ReactNode;
}

export const MobileContainer: React.FC<MobileContainerProps> = ({ children }) => {
  const { role, setRole, resetToDefault } = useDajeongStore();

  return (
    <div className="min-h-screen bg-slate-900 text-slate-800 flex flex-col items-center justify-start sm:p-4 select-none">
      {/* PC 환경용 협업 개발 도구 헤더 (3인 개발 편의) */}
      <header className="hidden sm:flex items-center justify-between w-full max-w-md mb-2 px-3 py-1.5 bg-slate-800/80 backdrop-blur rounded-full text-xs text-slate-300 border border-slate-700">
        <div className="flex items-center gap-1.5 font-medium text-orange-400">
          <Heart className="w-3.5 h-3.5 fill-orange-400 text-orange-400" />
          <span>다정이 모바일 웹 (개발/검증 모드)</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setRole(role === 'SENIOR' ? 'GUARDIAN' : 'SENIOR')}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-700 hover:bg-slate-600 text-white transition active:scale-95"
            title="시니어 ↔ 보호자 모드 즉시 전환"
          >
            <Users className="w-3 h-3 text-orange-400" />
            <span className="font-semibold text-orange-300">
              {role === 'SENIOR' ? '시니어 모드' : '보호자 모드'}
            </span>
          </button>
          <button
            onClick={resetToDefault}
            className="p-1 rounded-full hover:bg-slate-700 text-slate-400 hover:text-white transition"
            title="초기 샘플 데이터 복구"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      </header>

      {/* 스마트폰 화면 컨테이너 (최대 430px) */}
      <main className="w-full sm:max-w-[420px] bg-slate-50 min-h-screen sm:min-h-[850px] sm:max-h-[920px] sm:rounded-[36px] shadow-2xl overflow-hidden flex flex-col relative sm:border-[8px] sm:border-slate-800">
        {/* 모바일 상단 노치 / 상태바 시뮬레이션 */}
        <div className="w-full bg-inherit pt-2 px-5 pb-1 flex justify-between items-center text-[11px] font-semibold text-slate-600 border-b border-slate-100 z-10">
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] bg-orange-100 text-orange-700 font-bold px-1.5 py-0.5 rounded-md">
              {role === 'SENIOR' ? '어르신 화면' : '보호자(자녀) 화면'}
            </span>
            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
          </div>
        </div>

        {/* 메인 화면 스크롤 영역 */}
        <div className="flex-1 overflow-y-auto no-scrollbar pb-20">
          {children}
        </div>
      </main>
    </div>
  );
};
