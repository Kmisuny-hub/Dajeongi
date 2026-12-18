import React, { createContext, useContext, useState, useEffect } from 'react';

export interface ActiveSeniorContextType {
  activeSeniorId: string | null;
  setActiveSeniorId: (id: string) => void;
  targetSeniorId: string | null; // 현재 화면의 데이터 기준이 되는 시니어 ID
}

const ActiveSeniorContext = createContext<ActiveSeniorContextType | null>(null);

export const ActiveSeniorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSeniorId, setActiveSeniorIdState] = useState<string | null>(() => {
    return localStorage.getItem('dajeongi_active_senior_id') || 'senior_01'; // 기본 테스트 시니어
  });

  const [currentUserRole, setCurrentUserRole] = useState<string>(() => {
    return localStorage.getItem('dajeongi_user_role') || 'GUARDIAN'; // 'SENIOR' | 'GUARDIAN'
  });

  const currentUserId = localStorage.getItem('dajeongi_user_id') || 'guardian-01';

  // 스토어/스토리지 변경 이벤트 감지하여 역할 및 시니어 상태 자동 동기화
  useEffect(() => {
    const syncState = () => {
      const storedRole = localStorage.getItem('dajeongi_user_role') || localStorage.getItem('dajeong_user_role_v4') || 'GUARDIAN';
      setCurrentUserRole(storedRole);

      const storedSeniorId = localStorage.getItem('dajeongi_active_senior_id');
      if (storedSeniorId && storedSeniorId !== activeSeniorId) {
        setActiveSeniorIdState(storedSeniorId);
      }
    };

    window.addEventListener('storage', syncState);
    window.addEventListener('dajeongi_store_update', syncState);
    return () => {
      window.removeEventListener('storage', syncState);
      window.removeEventListener('dajeongi_store_update', syncState);
    };
  }, [activeSeniorId]);

  const setActiveSeniorId = (id: string) => {
    setActiveSeniorIdState(id);
    localStorage.setItem('dajeongi_active_senior_id', id);
    // 동일한 키 명명 규칙 호환 유지
    window.dispatchEvent(new CustomEvent('dajeongi_active_senior_change', { detail: { seniorId: id } }));
  };

  // 시니어 본인이면 본인 ID, 자녀면 선택된 부모님 ID를 타깃으로 고정
  const targetSeniorId = currentUserRole === 'SENIOR' ? currentUserId : activeSeniorId;

  return (
    <ActiveSeniorContext.Provider value={{ activeSeniorId, setActiveSeniorId, targetSeniorId }}>
      {children}
    </ActiveSeniorContext.Provider>
  );
};

export const useActiveSenior = () => {
  const context = useContext(ActiveSeniorContext);
  if (!context) throw new Error('useActiveSenior must be used within ActiveSeniorProvider');
  return context;
};

export default ActiveSeniorContext;
