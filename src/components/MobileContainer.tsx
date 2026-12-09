import React from 'react';
import { Smartphone } from 'lucide-react';

interface MobileContainerProps {
  children: React.ReactNode;
}

export const MobileContainer: React.FC<MobileContainerProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-800 flex flex-col items-center justify-center sm:p-4 select-none">
      {/* 스마트폰 화면 컨테이너 (최대 420px) */}
      <main className="w-full sm:max-w-[420px] bg-slate-50 min-h-screen sm:min-h-[850px] sm:max-h-[900px] sm:rounded-[36px] shadow-2xl overflow-hidden flex flex-col relative sm:border-[8px] sm:border-slate-800">
        {/* 모바일 상단 노치 / 상태바 시뮬레이션 */}
        <div className="w-full bg-white pt-3 px-5 pb-2 flex justify-between items-center text-[11px] font-semibold text-slate-600 border-b border-slate-100 z-10">
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] bg-orange-100 text-orange-700 font-bold px-1.5 py-0.5 rounded-md">
              다정이 모바일
            </span>
            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
          </div>
        </div>

        {/* 메인 화면 스크롤 영역 */}
        <div className="flex-1 overflow-y-auto no-scrollbar">
          {children}
        </div>
      </main>
    </div>
  );
};
