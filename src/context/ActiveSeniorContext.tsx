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

  // 스토어/스토리지 변경 이벤트 감지하여 시니어 상태 자동 동기화
  useEffect(() => {
    const syncState = () => {
      const storedSeniorId =
        localStorage.getItem('dajeongi_active_senior_id') ||
        (() => {
          try {
            const raw = localStorage.getItem('dajeong_senior_status_v4');
            if (raw) return JSON.parse(raw)?.id;
          } catch {}
          return null;
        })();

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

  // 현재 화면의 데이터 기준이 되는 시니어 ID:
  // 시니어 모드이든 보호자 모드이든 데이터를 조회하는 대상은 시니어(senior_01 등)여야 함
  const resolvedSeniorId = (() => {
    try {
      const raw = localStorage.getItem('dajeong_senior_status_v4');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id) return parsed.id;
      }
      const userRaw = localStorage.getItem('user_info');
      if (userRaw) {
        const user = JSON.parse(userRaw);
        if (user?.role === 'SENIOR' && user?.id) return user.id;
      }
    } catch {}
    return 'senior_01';
  })();

  const targetSeniorId = activeSeniorId || resolvedSeniorId;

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
