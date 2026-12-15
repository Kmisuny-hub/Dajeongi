import React, { useState, useRef, useEffect } from 'react';
import { useDajeongStore } from './store/dajeongStore';
import { Layout } from './components/Layout';
import { TopGnb } from './components/TopGnb';
import { MedicineTimeSlot } from './types';

// [개발자 A 전담 영역 - Dashboard & Medicine Detail & Hospital Detail]
import { SeniorDashboard } from './features/dashboard/SeniorDashboard';
import { GuardianDashboard } from './features/dashboard/GuardianDashboard';
import { MedicineDetailScreen } from './features/medicine/MedicineDetailScreen';
import { HospitalDetailScreen } from './features/hospital/HospitalDetailScreen';
import { RegisterMedicineIntroScreen } from './features/medicine/RegisterMedicineIntroScreen';
import { RegisterMedicineDetailScreen } from './features/medicine/RegisterMedicineDetailScreen';
import { RegisterHospitalIntroScreen } from './features/hospital/RegisterHospitalIntroScreen';

export type AppScreen =
  | 'home'
  | 'medicine_detail'
  | 'hospital_detail'
  | 'register_medicine'
  | 'register_medicine_detail'
  | 'register_hospital';

export const App: React.FC = () => {
  const { role } = useDajeongStore();

  // 모바일 카메라 촬영 등 OS 메모리 정리로 인한 브라우저 새로고침 시에도 이전 화면을 그대로 유지하도록 복원
  const [currentScreen, setCurrentScreen] = useState<AppScreen>(() => {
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
        ].includes(saved)
      ) {
        return saved as AppScreen;
      }
    } catch {
      // ignore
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
    // 1. 브라우저 창 스크롤 즉시 리셋
    window.scrollTo(0, 0);
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;

    // 2. MobileContainer / Layout의 메인 스크롤 div 리셋
    const mobileMainScroll = document.getElementById('mobile-main-scroll');
    if (mobileMainScroll) {
      mobileMainScroll.scrollTop = 0;
    }

    // 3. 내부 렌더링 컨테이너 리셋
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }

    // 4. 안전장치: 모든 overflow-y-auto 요소 일괄 리셋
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
    alert('가족 연동 초대 기능은 준비 중입니다.');
  };

  const handleGoHome = () => {
    try {
      sessionStorage.setItem('reg_entry_mode', 'intro');
      sessionStorage.setItem('hosp_entry_mode', 'intro');
    } catch {}
    setCurrentScreen('home');
  };

  return (
    <Layout
      currentTab={
        currentScreen === 'home'
          ? 'home'
          : currentScreen === 'medicine_detail' ||
            currentScreen === 'register_medicine' ||
            currentScreen === 'register_medicine_detail'
          ? 'medicine'
          : currentScreen === 'hospital_detail' || currentScreen === 'register_hospital'
          ? 'hospital'
          : 'home'
      }
      onTabChange={(tab) => {
        if (tab === 'home') {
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
        } else if (tab === 'settings' || tab === 'account_settings') {
          // 사용자 요청: 계정/설정 화면 대신 '준비 중인 기능입니다.' 알림창만 띄움
          alert('준비 중인 기능입니다.');
        }
      }}
    >
      {/* 화면 렌더링 (개발자 A 전담 영역) */}
      <div ref={scrollContainerRef} className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
        {currentScreen === 'home' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* 홈 화면 상단 GNB: '박할매' / '김자녀' 고정 헤더 (스크롤 시에도 상단 고정 유지) */}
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
        {currentScreen === 'medicine_detail' && (
          <MedicineDetailScreen
            initialSlot={selectedSlot}
            onBackToHome={handleGoHome}
            onOpenRegisterMedicine={handleOpenRegisterMedicine}
          />
        )}
        {currentScreen === 'hospital_detail' && (
          <HospitalDetailScreen
            onBackToHome={handleGoHome}
            onOpenRegisterHospital={handleOpenRegisterHospital}
          />
        )}
        {currentScreen === 'register_medicine' && (
          <RegisterMedicineIntroScreen
            onBackToHome={handleGoHome}
            onGoToDetailRegister={() => setCurrentScreen('register_medicine_detail')}
          />
        )}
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
        {currentScreen === 'register_hospital' && (
          <RegisterHospitalIntroScreen
            onBackToHome={handleGoHome}
            onGoToDetailRegister={() => setCurrentScreen('hospital_detail')}
          />
        )}
      </div>
    </Layout>
  );
};

export default App;
