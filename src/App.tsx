import React, { useState } from 'react';
import { useDajeongStore } from './store/dajeongStore';
import { MobileContainer } from './components/MobileContainer';
import { NavigationBar } from './components/NavigationBar';

// [개발자 A 영역 - Dashboard & Details]
import { SeniorDashboard } from './features/dashboard/SeniorDashboard';
import { GuardianDashboard } from './features/dashboard/GuardianDashboard';
import { MedicineDetail } from './features/dashboard/MedicineDetail';
import { HospitalDetail } from './features/dashboard/HospitalDetail';

// [개발자 B 영역 - Auth & Pairing]
import { Login } from './features/auth/Login';
import { Signup } from './features/auth/Signup';
import { Pairing } from './features/auth/Pairing';
import { AccountManagement } from './features/auth/AccountManagement';

// [개발자 C 영역 - Register]
import { MedicineRegister } from './features/register/MedicineRegister';
import { HospitalRegister } from './features/register/HospitalRegister';

// [공통 보조 영역 - Settings & Guide]
import { Settings } from './features/settings/Settings';
import { UserGuide } from './features/settings/UserGuide';
import { Faq } from './features/settings/Faq';
import { PrivacyPolicy } from './features/settings/PrivacyPolicy';

export const App: React.FC = () => {
  const { role } = useDajeongStore();

  // 현재 화면 상태
  const [currentView, setCurrentView] = useState<string>('dashboard');

  return (
    <MobileContainer>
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
          />
        )}
        {currentView === 'signup' && (
          <Signup
            onBack={() => setCurrentView('login')}
            onSuccess={() => setCurrentView('dashboard')}
          />
        )}
        {currentView === 'pairing' && <Pairing />}
        {currentView === 'account' && (
          <AccountManagement
            onGoLogin={() => setCurrentView('login')}
            onGoPairing={() => setCurrentView('pairing')}
          />
        )}

        {/* [개발자 C: 약 / 병원 일정 등록 (OCR & STT)] */}
        {currentView === 'register_medicine' && (
          <div className="space-y-4">
            <MedicineRegister
              onBack={() => setCurrentView('dashboard')}
              onSuccess={() => setCurrentView('dashboard')}
            />
            <div className="px-5 pb-6">
              <button
                onClick={() => setCurrentView('register_hospital')}
                className="w-full py-2.5 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100 transition"
              >
                + 병원 방문 일정 등록하러 가기
              </button>
            </div>
          </div>
        )}
        {currentView === 'register_hospital' && (
          <div className="space-y-4">
            <HospitalRegister
              onBack={() => setCurrentView('dashboard')}
              onSuccess={() => setCurrentView('dashboard')}
            />
            <div className="px-5 pb-6">
              <button
                onClick={() => setCurrentView('register_medicine')}
                className="w-full py-2.5 rounded-xl border border-orange-200 bg-orange-50 text-orange-700 font-bold text-xs hover:bg-orange-100 transition"
              >
                + 약 복용 일정 등록하러 가기
              </button>
            </div>
          </div>
        )}

        {/* [공통 보조 영역: 설정, 가이드, FAQ, 개인정보] */}
        {currentView === 'settings' && (
          <div className="space-y-4">
            <Settings />
            <div className="px-6 space-y-2">
              <button
                onClick={() => setCurrentView('guide')}
                className="w-full py-3 px-4 bg-white rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 flex justify-between items-center hover:bg-slate-50 shadow-sm"
              >
                <span>📖 다정이 이용 가이드 (사진 잘 찍는 법)</span>
                <span>&gt;</span>
              </button>
              <button
                onClick={() => setCurrentView('faq')}
                className="w-full py-3 px-4 bg-white rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 flex justify-between items-center hover:bg-slate-50 shadow-sm"
              >
                <span>❓ 자주 묻는 질문 (FAQ)</span>
                <span>&gt;</span>
              </button>
              <button
                onClick={() => setCurrentView('privacy')}
                className="w-full py-3 px-4 bg-white rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 flex justify-between items-center hover:bg-slate-50 shadow-sm"
              >
                <span>🔒 개인정보 및 건강정보 처리방침</span>
                <span>&gt;</span>
              </button>
              <button
                onClick={() => setCurrentView('account')}
                className="w-full py-3 px-4 bg-white rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 flex justify-between items-center hover:bg-slate-50 shadow-sm"
              >
                <span>👤 계정 및 가족 연결 관리</span>
                <span>&gt;</span>
              </button>
            </div>
          </div>
        )}

        {currentView === 'guide' && (
          <div className="space-y-4">
            <UserGuide />
            <div className="px-6 pb-6">
              <button
                onClick={() => setCurrentView('settings')}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-white font-bold text-xs"
              >
                설정 메뉴로 돌아가기
              </button>
            </div>
          </div>
        )}

        {currentView === 'faq' && (
          <div className="space-y-4">
            <Faq />
            <div className="px-6 pb-6">
              <button
                onClick={() => setCurrentView('settings')}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-white font-bold text-xs"
              >
                설정 메뉴로 돌아가기
              </button>
            </div>
          </div>
        )}

        {currentView === 'privacy' && (
          <div className="space-y-4">
            <PrivacyPolicy />
            <div className="px-6 pb-6">
              <button
                onClick={() => setCurrentView('settings')}
                className="w-full py-2.5 rounded-xl bg-slate-800 text-white font-bold text-xs"
              >
                설정 메뉴로 돌아가기
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 하단 고정 내비게이션 바 */}
      <NavigationBar
        role={role}
        currentTab={currentView.includes('dashboard') ? 'dashboard' : currentView}
        onTabChange={(tab) => {
          if (tab === 'dashboard') setCurrentView('dashboard');
          else if (tab === 'pairing') setCurrentView('pairing');
          else if (tab === 'settings') setCurrentView('settings');
        }}
        onOpenRegister={() => setCurrentView('register_medicine')}
      />
    </MobileContainer>
  );
};

export default App;
