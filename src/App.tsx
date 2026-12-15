import React, { useState, useRef, useEffect } from 'react';
import { useDajeongStore } from './store/dajeongStore';
import { Layout } from './components/Layout';
import { TopGnb } from './components/TopGnb';
import { MedicineTimeSlot, UserRole } from './types';

// [개발자 A 전담 영역 - Dashboard & Medicine Detail & Hospital Detail]
import { SeniorDashboard } from './features/dashboard/SeniorDashboard';
import { GuardianDashboard } from './features/dashboard/GuardianDashboard';
import { MedicineDetailScreen } from './features/medicine/MedicineDetailScreen';
import { HospitalDetailScreen } from './features/hospital/HospitalDetailScreen';
import { RegisterMedicineIntroScreen } from './features/medicine/RegisterMedicineIntroScreen';
import { RegisterMedicineDetailScreen } from './features/medicine/RegisterMedicineDetailScreen';
import { RegisterHospitalIntroScreen } from './features/hospital/RegisterHospitalIntroScreen';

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

  // 약 등록하기 액션 (약 등록하기 초입 화면으로 이동)
  const handleOpenRegisterMedicine = () => {
    try {
      sessionStorage.setItem('reg_entry_mode', 'intro');
    } catch {}
    setCurrentScreen('register_medicine');
  };

  // 병원 등록하기 액션 (병원 등록하기 초입 화면으로 이동)
  const handleOpenRegisterHospital = () => {
    try {
      sessionStorage.setItem('hosp_entry_mode', 'intro');
    } catch {}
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
    try {
      sessionStorage.setItem('reg_entry_mode', 'intro');
      sessionStorage.setItem('hosp_entry_mode', 'intro');
    } catch {}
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
          try {
            sessionStorage.setItem('reg_entry_mode', 'intro');
          } catch {}
          setSelectedSlot('MORNING');
          setCurrentScreen('medicine_detail');
        } else if (tab === 'hospital') {
          try {
            sessionStorage.setItem('hosp_entry_mode', 'intro');
          } catch {}
          setCurrentScreen('hospital_detail');
        } else if (tab === 'settings' || tab === 'account_settings' || tab === SETTINGS_ROUTE) {
          setCurrentScreen('settings');
        }
      }}
    >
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

        {/* 2. 약 상세 화면 */}
        {currentScreen === 'medicine_detail' && (
          <MedicineDetailScreen
            initialSlot={selectedSlot}
            onBackToHome={handleGoHome}
            onOpenRegisterMedicine={handleOpenRegisterMedicine}
          />
        )}

        {/* 3. 병원 상세 화면 */}
        {currentScreen === 'hospital_detail' && (
          <HospitalDetailScreen
            onBackToHome={handleGoHome}
            onOpenRegisterHospital={handleOpenRegisterHospital}
          />
        )}

        {/* 4. 약 등록 가이드/촬영 화면 */}
        {currentScreen === 'register_medicine' && (
          <RegisterMedicineIntroScreen
            onBackToHome={handleGoHome}
            onGoToDetailRegister={() => setCurrentScreen('register_medicine_detail')}
          />
        )}

        {/* 5. 약 상세 등록 폼 화면 */}
        {currentScreen === 'register_medicine_detail' && (
          <RegisterMedicineDetailScreen
            onBackToHome={handleGoHome}
            onBackToIntro={() => setCurrentScreen('register_medicine')}
            onComplete={(slot) => {
              setSelectedSlot(slot || 'MORNING');
              setCurrentScreen('medicine_detail');
            }}
            initialPaperPhotoUrl={(() => {
              try {
                return sessionStorage.getItem('reg_paper_photo_url');
              } catch {
                return null;
              }
            })()}
            initialPillPhotoUrl={(() => {
              try {
                return sessionStorage.getItem('reg_pill_photo_url');
              } catch {
                return null;
              }
            })()}
          />
        )}

        {/* 6. 병원 등록 화면 */}
        {currentScreen === 'register_hospital' && (
          <RegisterHospitalIntroScreen
            onBackToHome={handleGoHome}
            onGoToDetailRegister={() => setCurrentScreen('hospital_detail')}
          />
        )}

        {/* 7. 설정 및 계정 관리 화면 (친구들의 최신 메인 기능 연동) */}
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

        {/* 8. 스플래시 화면 */}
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

        {/* 9. 회원가입 화면 */}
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
