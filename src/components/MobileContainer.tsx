import React from 'react';

interface MobileContainerProps {
  children: React.ReactNode;
}

export const MobileContainer: React.FC<MobileContainerProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-800 flex flex-col items-center justify-center sm:p-4 select-none">
      {/* 스마트폰 화면 컨테이너 (최대 420px) */}
      <main className="w-full sm:max-w-[420px] bg-slate-50 min-h-screen sm:min-h-[850px] sm:max-h-[900px] sm:rounded-[36px] shadow-2xl overflow-hidden flex flex-col relative sm:border-[8px] sm:border-slate-800">
        {/* 메인 화면 스크롤 영역 */}
        <div className="flex-1 overflow-y-auto no-scrollbar relative flex flex-col">
          {children}
        </div>
      </main>
    </div>
  );
};

