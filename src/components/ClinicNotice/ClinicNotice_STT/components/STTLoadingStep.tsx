import React from 'react';

export const STTLoadingStep: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[420px] p-6 text-center space-y-6">
      {/* 펄스 애니메이션 아이콘 */}
      <div className="relative flex items-center justify-center">
        <div className="w-24 h-24 bg-orange-100 rounded-full animate-ping opacity-60 absolute" />
        <div className="w-20 h-20 bg-orange-500 rounded-full flex items-center justify-center shadow-lg shadow-orange-200 z-10 text-white text-3xl">
          🎙️
        </div>
      </div>

      <div className="space-y-3 max-w-sm">
        <h2 className="text-2xl font-bold text-slate-900 leading-snug">
          어르신의 목소리를 듣고<br />
          병원 일정을 정리하고 있어요
        </h2>
        <p className="text-base text-gray-600">
          병원 이름과 예약 날짜, 주의사항을 꼼꼼하게 찾고 있습니다. 잠시만 기다려 주세요.
        </p>
      </div>

      {/* 로딩 바 */}
      <div className="w-48 bg-gray-200 h-2.5 rounded-full overflow-hidden">
        <div className="bg-orange-500 h-full rounded-full animate-pulse w-3/4" />
      </div>
    </div>
  );
};
