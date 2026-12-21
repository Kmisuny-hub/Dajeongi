import React, { createContext, useContext, useState, useEffect } from 'react';

export interface ActiveSeniorContextType {
  activeSeniorId: string | null;
  setActiveSeniorId: (id: string) => void;
  targetSeniorId: string | null; // 현재 화면의 데이터 기준이 되는 시니어 ID
}

const ActiveSeniorContext = createContext<ActiveSeniorContextType | null>(null);

export const ActiveSeniorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSeniorId, setActiveSeniorIdState] = useState<string | null>(() => {
    const stored = localStorage.getItem('dajeongi_active_senior_id');
    if (stored === 'senior_01' || stored === 'senior_02') return null;
    return stored || null;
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
  const resolvedSeniorId = (() => {
    try {
      const sessRaw = localStorage.getItem('dajeong_auth_session');
      const userRaw = localStorage.getItem('user_info');
      const sess = sessRaw ? JSON.parse(sessRaw) : null;
      const user = userRaw ? JSON.parse(userRaw) : null;
      const curRole = sess?.role || user?.role;

      if (curRole === 'GUARDIAN') {
        const savedList = localStorage.getItem('dajeong_seniors_list_v4');
        if (savedList) {
          const list: any[] = JSON.parse(savedList);
          const valid = list.filter(
            (s) =>
              s &&
              s.id &&
              s.id !== 'senior_01' &&
              s.id !== 'senior_02' &&
              s.name !== '조할배' &&
              s.name !== '어르신' &&
              s.pairCode
          );
          if (valid.length > 0) return valid[0].id;
        }
        return null;
      }

      if (curRole === 'SENIOR') {
        const raw = localStorage.getItem('dajeong_senior_status_v4');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.id && parsed.id !== 'senior_01' && parsed.id !== 'senior_02') return parsed.id;
        }
        if (user?.id && user.id !== 'senior_01' && user.id !== 'senior_02') {
          return user.id;
        }
        if (sess?.phone && sess?.birthDate) {
          const cleanP = sess.phone.replace(/\D/g, '');
          const cleanB = sess.birthDate.replace(/\D/g, '');
          return `${cleanP}_${cleanB}`;
        }
        return null;
      }
    } catch {}
    return null;
  })();

  const targetSeniorId = resolvedSeniorId || activeSeniorId;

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
