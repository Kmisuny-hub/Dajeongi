import React from 'react';
import { useDajeongStore } from '../store/dajeongStore';

/**
 * [개발자 A 전담 영역] 시니어 / 보호자 홈 공통 상단 GNB
 * - 시니어 홈: '시니어 이름' (예: 박할매)
 * - 보호자 홈: '보호자 이름' (예: 김자녀)
 * - 와이어프레임에 맞춰 심플한 볼드 헤더로 표시
 */
export const TopGnb: React.FC = () => {
  const { role, senior } = useDajeongStore();

  const displayName = role === 'SENIOR' ? senior.name : (senior.guardianName || '김자녀');

  return (
    <header className="flex-shrink-0 z-10 w-full bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between shadow-2xs relative">
      <h1 className="text-2xl font-black text-slate-900 tracking-tight">
        {displayName}
      </h1>
    </header>
  );
};

export default TopGnb;
