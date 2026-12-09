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
 feat/dev-b-auth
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

      {/* 개발자 영역 빠른 점검 바 (PC 상단) */}
      <div className="bg-slate-100 border-b border-slate-200 px-3 py-1.5 flex items-center justify-between text-[11px] overflow-x-auto no-scrollbar gap-1">
        <span className="font-bold text-slate-500 flex-shrink-0">개발 바로가기:</span>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => setCurrentView('dashboard')}
            className={`px-2 py-0.5 rounded-md font-bold transition ${
              currentView.includes('dashboard') || currentView.includes('detail')
                ? 'bg-orange-500 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            A.대시보드
          </button>
          <button
            onClick={() => setCurrentView('login')}
            className={`px-2 py-0.5 rounded-md font-bold transition ${
              currentView === 'login' || currentView === 'signup' || currentView === 'pairing'
                ? 'bg-orange-500 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            B.인증·연동
          </button>
          <button
            onClick={() => setCurrentView('register_medicine')}
            className={`px-2 py-0.5 rounded-md font-bold transition ${
              currentView.includes('register')
                ? 'bg-orange-500 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            C.등록(OCR/STT)
          </button>
          <button
            onClick={() => setCurrentView('settings')}
            className={`px-2 py-0.5 rounded-md font-bold transition ${
              currentView === 'settings' || currentView === 'guide' || currentView === 'faq' || currentView === 'privacy'
                ? 'bg-orange-500 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            공통.설정
          </button>
        </div>
      </div>

      {/* 화면 라우팅 렌더링 */}
      <div className="flex-1 pb-16">
        {/* [개발자 A: 대시보드 홈] */}
        {currentView === 'dashboard' && (
          <>
            {role === 'SENIOR' ? (
              <SeniorDashboard
                onOpenMedicineDetail={() => setCurrentView('medicine_detail')}
                onOpenHospitalDetail={() => setCurrentView('hospital_detail')}
                onOpenRegister={() => setCurrentView('register_medicine')}
              />
            ) : (
              <GuardianDashboard
                onOpenMedicineDetail={() => setCurrentView('medicine_detail')}
                onOpenHospitalDetail={() => setCurrentView('hospital_detail')}
                onOpenRegister={() => setCurrentView('register_medicine')}
              />
            )}
          </>
        )}

        {/* [개발자 A: 상세 페이지] */}
        {currentView === 'medicine_detail' && (
          <MedicineDetail onBack={() => setCurrentView('dashboard')} />
        )}
        {currentView === 'hospital_detail' && (
          <HospitalDetail onBack={() => setCurrentView('dashboard')} />
        )}

        {/* [개발자 B: 회원가입, 로그인, 연동] */}
        {currentView === 'login' && (
          <Login
            onSuccess={() => setCurrentView('dashboard')}
            onGoSignup={() => setCurrentView('signup')}
 main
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
