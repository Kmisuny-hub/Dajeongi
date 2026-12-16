import React, { useState, useRef, useEffect } from 'react';
import { useDajeongStore } from './store/dajeongStore';
import { Layout } from './components/Layout';
import { TopGnb } from './components/TopGnb';
import { MedicineItem, MedicineTimeSlot, UserRole } from './types';

// [개발자 A 전담 영역 - Dashboard & Medicine Detail & Hospital Detail]
import { SeniorDashboard } from './features/dashboard/SeniorDashboard';
import { GuardianDashboard } from './features/dashboard/GuardianDashboard';
import { MedicineDetailScreen } from './features/medicine/MedicineDetailScreen';
import { HospitalDetailScreen } from './features/hospital/HospitalDetailScreen';

// [개발자 C 전담 영역 - ClinicNotice & PillRegister]
import { RegisterPillView } from './components/PillRegister/RegisterPillView';
import { ClinicNoticeView } from './components/ClinicNotice/ClinicNoticeView';

// [공통 및 친구들 최신 메인 코드 - Settings & Auth (Signup, Splash)]
import { Settings, SETTINGS_ROUTE } from './features/settings/Settings';
import { Signup } from './features/auth/Signup';
import { Splash } from './features/auth/Splash';

export type AppScreen =
  | 'home'
  | 'medicine_detail'
  | 'hospital_detail'
  | 'register_medicine'
  | 'register_medicine_detail'
  | 'register_hospital'
  | 'settings'
  | 'splash'
  | 'signup';

export const App: React.FC = () => {
  const { role, setRole } = useDajeongStore();
  const [editingMedicine, setEditingMedicine] = useState<MedicineItem | null>(null);

  // 모바일 카메라 촬영 등 OS 메모리 정리로 인한 브라우저 새로고침 시에도 이전 화면을 그대로 유지하도록 복원
  const [currentScreen, setCurrentScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const pathname = window.location.pathname;
      if (pathname.includes('/signup') || searchParams.has('code')) {
        return 'signup';
      }
      if (pathname.includes('/splash')) {
        return 'splash';
      }
      try {
        const saved = sessionStorage.getItem('dajeong_current_screen');
        if (
          saved &&
          [
            'home',
            'medicine_detail',
            'hospital_detail',
            'register_medicine',
            'register_medicine_detail',
            'register_hospital',
            'settings',
            'splash',
            'signup',
          ].includes(saved)
        ) {
          return saved as AppScreen;
        }
      } catch {
        // ignore
      }
    }
    return 'home';
  });

  const [selectedSlot, setSelectedSlot] = useState<MedicineTimeSlot>(() => {
    try {
      const saved = sessionStorage.getItem('dajeong_selected_slot');
      if (saved && ['MORNING', 'LUNCH', 'DINNER', 'BEDTIME'].includes(saved)) {
        return saved as MedicineTimeSlot;
      }
    } catch {
      // ignore
    }
    return 'MORNING';
  });

  const [userName, setUserName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('temp_user_name') || localStorage.getItem('kakao_name') || '';
    }
    return '';
  });

  // currentScreen 변경 시 sessionStorage 실시간 동기화
  useEffect(() => {
    try {
      sessionStorage.setItem('dajeong_current_screen', currentScreen);
    } catch {
      // ignore
    }
  }, [currentScreen]);

  // selectedSlot 변경 시 sessionStorage 실시간 동기화
  useEffect(() => {
    try {
      sessionStorage.setItem('dajeong_selected_slot', selectedSlot);
    } catch {
      // ignore
    }
  }, [selectedSlot]);

  // 화면 전환 시 브라우저 윈도우 및 모든 스크롤 컨테이너를 항상 최상단(0, 0)으로 완벽하게 초기화
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;

    const mobileMainScroll = document.getElementById('mobile-main-scroll');
    if (mobileMainScroll) {
      mobileMainScroll.scrollTop = 0;
    }

    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }

    const scrollables = document.querySelectorAll('.overflow-y-auto');
    scrollables.forEach((el) => {
      el.scrollTop = 0;
    });
  }, [currentScreen]);

  // 홈의 약 대시보드에서 특정 시간대(아침/점심/저녁/자기전) 슬롯을 클릭했을 때
  const handleOpenMedicineSlotDetail = (slot: MedicineTimeSlot) => {
    setSelectedSlot(slot);
    setCurrentScreen('medicine_detail');
  };

  // 약 등록하기 액션 (C담당자 약 봉투 등록 화면으로 이동)
  const handleOpenRegisterMedicine = () => {
    setEditingMedicine(null);
    setCurrentScreen('register_medicine');
  };

  // 약 수정·삭제 클릭 시 상세등록 화면으로 이동 (편집 모드)
  const handleEditMedicine = (med: MedicineItem) => {
    setEditingMedicine(med);
    setCurrentScreen('register_medicine');
  };

  // 병원 등록하기 액션 (C담당자 병원 안내문 등록 화면으로 이동)
  const handleOpenRegisterHospital = () => {
    setCurrentScreen('register_hospital');
  };

  // 병원 상세정보 페이지로 이동
  const handleOpenHospitalDetail = (_id?: string) => {
    setCurrentScreen('hospital_detail');
  };

  const handleOpenPairing = () => {
    setCurrentScreen('settings');
  };

  const handleGoHome = () => {
    setCurrentScreen('home');
  };

  const isAuthScreen = currentScreen === 'splash' || currentScreen === 'signup';

  return (
    <Layout
      showTopBar={!isAuthScreen}
      showBottomNav={!isAuthScreen}
      currentTab={
        currentScreen === 'home'
          ? 'home'
          : currentScreen === 'medicine_detail' ||
            currentScreen === 'register_medicine' ||
            currentScreen === 'register_medicine_detail'
          ? 'medicine'
          : currentScreen === 'hospital_detail' || currentScreen === 'register_hospital'
          ? 'hospital'
          : currentScreen === 'settings'
          ? 'settings'
          : 'home'
      }
      onTabChange={(tab) => {
        if (tab === 'home' || tab === 'dashboard') {
          handleGoHome();
        } else if (tab === 'medicine') {
          setSelectedSlot('MORNING');
          setCurrentScreen('medicine_detail');
        } else if (tab === 'hospital') {
          setCurrentScreen('hospital_detail');
        } else if (tab === 'settings' || tab === 'account_settings' || tab === SETTINGS_ROUTE) {
          setCurrentScreen('settings');
        }
      }}
    >
      {/* 개발자 3인 빠른 점검 바 (상단 개발/테스트 보조) */}
      <div className="bg-slate-100 border-b border-slate-200 px-3 py-1 flex items-center justify-between text-[11px] overflow-x-auto no-scrollbar gap-1 z-30">
        <span className="font-bold text-slate-500 flex-shrink-0">화면 바로가기:</span>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={handleGoHome}
            className={`px-2 py-0.5 rounded font-bold transition ${
              currentScreen === 'home' ? 'bg-orange-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            대시보드(A)
          </button>
          <button
            type="button"
            onClick={() => setCurrentScreen('signup')}
            className={`px-2 py-0.5 rounded font-bold transition ${
              currentScreen === 'signup' || currentScreen === 'splash'
                ? 'bg-orange-500 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            인증(B)
          </button>
          <button
            type="button"
            onClick={() => setCurrentScreen('register_hospital')}
            className={`px-2 py-0.5 rounded font-bold transition ${
              currentScreen === 'register_hospital'
                ? 'bg-[#137333] text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            📋병원안내문(C)
          </button>
          <button
            type="button"
            onClick={() => setCurrentScreen('register_medicine')}
            className={`px-2 py-0.5 rounded font-bold transition ${
              currentScreen === 'register_medicine'
                ? 'bg-amber-600 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-200'
            }`}
          >
            💊약봉투(C)
          </button>
        </div>
      </div>

      {/* 화면 렌더링 영역 */}
      <div ref={scrollContainerRef} className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
        {/* 1. 홈 대시보드 (개발자 A 전담 영역) */}
        {currentScreen === 'home' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* 홈 화면 상단 GNB: '박할매' / '김자녀' 고정 헤더 */}
            <TopGnb />

            {/* 홈 대시보드 스크롤 영역 */}
            <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
              {role === 'SENIOR' ? (
                <SeniorDashboard
                  onOpenRegisterMedicine={handleOpenRegisterMedicine}
                  onOpenRegisterHospital={handleOpenRegisterHospital}
                  onOpenMedicineSlotDetail={handleOpenMedicineSlotDetail}
                  onOpenHospitalDetail={handleOpenHospitalDetail}
                />
              ) : (
                <GuardianDashboard
                  onOpenRegisterMedicine={handleOpenRegisterMedicine}
                  onOpenRegisterHospital={handleOpenRegisterHospital}
                  onOpenPairing={handleOpenPairing}
                  onOpenMedicineSlotDetail={handleOpenMedicineSlotDetail}
                  onOpenHospitalDetail={handleOpenHospitalDetail}
                />
              )}
            </div>
          </div>
        )}

        {/* 2. 약 상세 화면 (개발자 A) */}
        {currentScreen === 'medicine_detail' && (
          <MedicineDetailScreen
            initialSlot={selectedSlot}
            onBackToHome={handleGoHome}
            onOpenRegisterMedicine={handleOpenRegisterMedicine}
            onEditMedicine={handleEditMedicine}
          />
        )}

        {/* 3. 병원 상세 화면 (개발자 A) */}
        {currentScreen === 'hospital_detail' && (
          <HospitalDetailScreen
            onBackToHome={handleGoHome}
            onOpenRegisterHospital={handleOpenRegisterHospital}
          />
        )}

        {/* 4. 약 봉투 등록 전체 파이프라인 화면 (개발자 C) */}
        {(currentScreen === 'register_medicine' || currentScreen === 'register_medicine_detail') && (
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <RegisterPillView
              initialMedicine={editingMedicine}
              onBack={() => {
                setEditingMedicine(null);
                setCurrentScreen('medicine_detail');
              }}
              onSuccess={() => {
                setEditingMedicine(null);
                setSelectedSlot('MORNING');
                setCurrentScreen('medicine_detail');
              }}
            />
          </div>
        )}

        {/* 5. 병원 안내문 등록 OCR/STT 화면 (개발자 C) */}
        {currentScreen === 'register_hospital' && (
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <ClinicNoticeView
              onComplete={(saved) => {
                console.log('병원 일정 등록 완료:', saved);
                setCurrentScreen('hospital_detail');
              }}
              onCancel={handleGoHome}
            />
          </div>
        )}

        {/* 6. 설정 및 계정 관리 화면 (공통 / B) */}
        {currentScreen === 'settings' && (
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <Settings
              currentRole={role}
              onRoleChange={(newRole: UserRole) => setRole(newRole)}
              onGoBack={handleGoHome}
              onNavigateTab={(tab: string) => {
                if (tab === 'home' || tab === 'dashboard') handleGoHome();
                else if (tab === 'medicine') {
                  setSelectedSlot('MORNING');
                  setCurrentScreen('medicine_detail');
                } else if (tab === 'hospital') {
                  setCurrentScreen('hospital_detail');
                }
              }}
            />
          </div>
        )}

        {/* 7. 스플래시 화면 (개발자 B) */}
        {currentScreen === 'splash' && (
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
        )}

        {/* 8. 회원가입 화면 (개발자 B) */}
        {currentScreen === 'signup' && (
          <Signup
            initialName={userName}
            onBack={() => {
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, '', '/');
              }
              handleGoHome();
            }}
            onSuccess={() => {
              handleGoHome();
            }}
          />
        )}
      </div>
    </Layout>
  );
};

export default App;
