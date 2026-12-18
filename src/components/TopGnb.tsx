import React, { useState, useEffect } from 'react';
import { useDajeongStore } from '../store/dajeongStore';
import { UserRole } from '../types';

/**
 * 로그인/회원가입 시 저장된 유저의 실제 이름 조회 함수
 * - 1순위: 현재 활성 로그인 세션 (dajeong_auth_session)의 name
 * - 2순위: 회원가입 시 저장된 user_info의 name
 * - 3순위: 스토어 저장값
 */
function getActualUserName(
  currentRole: UserRole,
  storeSeniorName?: string,
  storeGuardianName?: string
): string {
  if (typeof window === 'undefined') {
    return currentRole === 'SENIOR' ? '어르신' : '보호자';
  }

  try {
    // 1순위: 활성 로그인 세션
    const sessionStr = localStorage.getItem('dajeong_auth_session');
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      if (session?.name && typeof session.name === 'string' && session.name.trim()) {
        return session.name.trim();
      }
    }

    // 2순위: 회원가입 시 등록된 user_info
    const userStr = localStorage.getItem('user_info');
    if (userStr) {
      const user = JSON.parse(userStr);
      if (user?.name && typeof user.name === 'string' && user.name.trim()) {
        return user.name.trim();
      }
    }
  } catch {}

  // 3순위: 스토어에 등록된 실제 이름 (하드코딩된 '박할매', '박길순 어르신', '김자녀' 제외)
  if (currentRole === 'SENIOR') {
    if (storeSeniorName && storeSeniorName !== '박할매' && storeSeniorName !== '박길순 어르신') {
      return storeSeniorName.trim();
    }
    return '어르신';
  } else {
    if (storeGuardianName && storeGuardianName !== '김자녀') {
      return storeGuardianName.trim();
    }
    return '보호자';
  }
}

/**
 * 시니어 / 보호자 홈 공통 상단 GNB
 * - 상단 GNB 표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4
 * - 로그인 후 홈 접속 시, 로그인한 유저가 회원가입 시 입력한 실제 이름 데이터가 최상단 GNB에 노출
 */
export const TopGnb: React.FC = () => {
  const { role, senior } = useDajeongStore();

  const [displayName, setDisplayName] = useState<string>(() => {
    return getActualUserName(role, senior?.name, senior?.guardianName);
  });

  useEffect(() => {
    const syncUserName = () => {
      const actualName = getActualUserName(role, senior?.name, senior?.guardianName);
      setDisplayName(actualName);
    };

    syncUserName();

    window.addEventListener('dajeongi_store_update', syncUserName);
    window.addEventListener('storage', syncUserName);
    return () => {
      window.removeEventListener('dajeongi_store_update', syncUserName);
      window.removeEventListener('storage', syncUserName);
    };
  }, [role, senior?.name, senior?.guardianName]);

  return (
    <header className="flex-shrink-0 z-10 w-full bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs relative">
      <h1 className="text-2xl font-black text-slate-900 tracking-tight">
        {displayName}
      </h1>
    </header>
  );
};

export default TopGnb;
