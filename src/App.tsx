import React, { useState, useEffect } from 'react';
import { MobileContainer } from './components/MobileContainer';
import { Splash } from './features/auth/Splash';
import { Signup } from './features/auth/Signup';

export const App: React.FC = () => {
  // 앱 시작 시 URL에 code 파라미터나 /signup 경로가 있으면 signup 화면으로 즉시 진입
  const [currentScreen, setCurrentScreen] = useState<'splash' | 'signup'>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const pathname = window.location.pathname;
      if (pathname.includes('/signup') || searchParams.has('code')) {
        return 'signup';
      }
    }
    return 'splash';
  });
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const pathname = window.location.pathname;
      if (pathname.includes('/signup') || searchParams.has('code')) {
        setCurrentScreen('signup');
      }
    }
  }, []);

  return (
    <MobileContainer>
      <div className="flex-1 bg-slate-50 min-h-full">
        {currentScreen === 'splash' ? (
          <Splash
            onStartWithKakao={(nickname?: string) => {
              if (nickname) {
                setUserName(nickname);
                if (typeof window !== 'undefined') {
                  sessionStorage.setItem('temp_user_name', nickname);
                }
              }
              setCurrentScreen('signup');
            }}
            onStartWithNormal={() => {
              setUserName('');
              if (typeof window !== 'undefined') {
                sessionStorage.removeItem('temp_user_name');
                localStorage.removeItem('kakao_name');
              }
              setCurrentScreen('signup');
            }}
          />
        ) : (
          <Signup
            initialName={userName}
            onBack={() => {
              // 회원가입 화면에서 뒤로가기 시 URL 정리 및 스플래시 화면 복귀
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, '', '/');
              }
              setCurrentScreen('splash');
            }}
            onSuccess={() => {
              console.log('회원가입 완료');
            }}
          />
        )}
      </div>
    </MobileContainer>
  );
};

export default App;
