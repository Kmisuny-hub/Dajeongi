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
import { RegisterMedicineIntroScreen } from './features/medicine/RegisterMedicineIntroScreen';
import { RegisterMedicineDetailScreen } from './features/medicine/RegisterMedicineDetailScreen';
import { DrugItem } from './features/medicine/drugApiService';
import { PipelineExecutionOutput } from './components/PillRegister/GeminiOCRService';

// [개발자 C 전담 영역 - ClinicNotice & PillRegister]
import { RegisterPillView } from './components/PillRegister/RegisterPillView';
import { ClinicNoticeView } from './components/ClinicNotice/ClinicNoticeView';

// [공통 및 친구들 최신 메인 코드 - Settings & Auth (Signup, Splash)]
import { Settings, SETTINGS_ROUTE } from './features/settings/Settings';
import { Signup } from './features/auth/Signup';
import { Splash } from './features/auth/Splash';
import { Login } from './features/auth/Login';
import { DevPageSwitcher } from './components/DevPageSwitcher';
import { MedicationAlarmModal } from './components/MedicationAlarmModal';
import { InAppPushBanner } from './components/InAppPushBanner';
import { initSeniorBatteryMonitor } from './services/batteryService';

export type AppScreen =
  | 'home'
  | 'medicine_detail'
  | 'hospital_detail'
  | 'register_medicine'
  | 'register_medicine_detail'
  | 'register_hospital'
  | 'settings'
  | 'splash'
  | 'signup'
  | 'login';

export const App: React.FC = () => {
  const { role, setRole, senior } = useDajeongStore();
  const [editingMedicine, setEditingMedicine] = useState<MedicineItem | null>(null);
  const [selectedDrugsForRegister, setSelectedDrugsForRegister] = useState<DrugItem[]>([]);
  const [ocrPipelineOutput, setOcrPipelineOutput] = useState<PipelineExecutionOutput | null>(null);
  const [paperPhotoForRegister, setPaperPhotoForRegister] = useState<string | null>(null);
  const [pillPhotoForRegister, setPillPhotoForRegister] = useState<string | null>(null);

  // 모바일 카메라 촬영 등 OS 메모리 정리로 인한 브라우저 새로고침 시에도 이전 화면을 그대로 유지하도록 복원
  const [currentScreen, setCurrentScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const urlScreen = searchParams.get('screen') as AppScreen | null;
      if (urlScreen && [
        'home',
        'medicine_detail',
        'hospital_detail',
        'register_medicine',
        'register_medicine_detail',
        'register_hospital',
        'settings',
        'splash',
        'signup',
        'login',
      ].includes(urlScreen)) {
        return urlScreen;
      }
      const pathname = window.location.pathname;
      if (pathname.includes('/signup') || searchParams.has('code')) {
        return 'signup';
      }
      if (pathname.includes('/login')) {
        return 'login';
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
            'login',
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

  // 시니어 디바이스 배터리 실시간 감지 및 전송 모니터 (포어그라운드 배터리 변화 및 15분 주기 전송)
  useEffect(() => {
    if (role === 'SENIOR' && senior?.id) {
      const cleanup = initSeniorBatteryMonitor(senior.id);
      return cleanup;
    }
  }, [role, senior?.id]);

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

  const [isAlarmOpen, setIsAlarmOpen] = useState(false);
  const [alarmStep, setAlarmStep] = useState<0 | 1 | 2>(0);
  const [alarmMode, setAlarmMode] = useState<'queue' | 'single'>('queue');
  const timerIds = useRef<number[]>([]);
  const [isPushBannerOpen, setIsPushBannerOpen] = useState(false);
  const pushBannerTimerRef = useRef<number | null>(null);

  // 현재 사용자 역할(role) 최신값 참조용 ref (이벤트 리스너 클로저 대응)
  const roleRef = useRef(role);
  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  // 배터리 관련 푸시 알림인지 판별하는 헬퍼 함수
  const isBatteryPushNotification = (title?: string, body?: string) => {
    const t = title || '';
    const b = body || '';
    return (
      t.includes('배터리') ||
      b.includes('배터리') ||
      t.includes('저전력') ||
      b.includes('충전')
    );
  };

  const [pushBannerData, setPushBannerData] = useState<{ title: string; body: string }>({
    title: '[복약 알림] 어머님 복용 알림 시간',
    body: '약 드실 시간이에요! 터치하여 확인해 주세요.',
  });

  // 3초 뒤 상단 가상 인앱 푸시 배너 출현 스케줄링 (커스텀 제목 및 내용 지원)
  const handleTriggerPushBanner = (title?: string, body?: string) => {
    // 배터리 20% 미만 푸시는 자녀(보호자)에게만 발송되며, 시니어에게는 발송되지 않음
    if (isBatteryPushNotification(title, body) && roleRef.current === 'SENIOR') {
      console.log('[Push] 배터리 부족 알림은 자녀(보호자)에게만 발송되며 시니어에게는 발송되지 않습니다.');
      return;
    }

    if (title && body) {
      setPushBannerData({ title, body });
    } else {
      setPushBannerData({
        title: '[복약 알림] 어머님 복용 알림 시간',
        body: '약 드실 시간이에요! 터치하여 확인해 주세요.',
      });
    }

    if (pushBannerTimerRef.current) {
      window.clearTimeout(pushBannerTimerRef.current);
    }
    pushBannerTimerRef.current = window.setTimeout(() => {
      setIsPushBannerOpen(true);
    }, 2000);
  };

  // 상단 가상 푸시 배너 클릭 시:
  // 1. 배터리 저전력 푸시 -> 누르고 들어오면 홈화면으로 이동
  // 2. 복약 알림 -> 누르고 들어오면 현재와 같은 알람 화면 유지
  const handlePushBannerClick = () => {
    setIsPushBannerOpen(false);
    clearAllTimers();

    const currentTitle = pushBannerData.title || '';
    const currentBody = pushBannerData.body || '';
    const isBatteryPush =
      currentTitle.includes('배터리') ||
      currentBody.includes('배터리') ||
      currentTitle.includes('저전력') ||
      currentBody.includes('충전');

    if (isBatteryPush) {
      // 배터리 저전력 푸시: 홈화면으로 이동
      handleGoHome();
    } else {
      // 복약 알림 푸시: 현재와 같은 전체화면 알람 모달 오픈
      setAlarmStep(0);
      setIsAlarmOpen(true);
    }
  };

  // 브라우저 시스템 네이티브 푸시(Notification) 클릭 이벤트 리스너 연동
  useEffect(() => {
    const handleNativePushClick = (e: Event) => {
      const customEvent = e as CustomEvent<{ target: string }>;
      const target = customEvent.detail?.target;
      if (target === 'home') {
        setIsAlarmOpen(false);
        handleGoHome();
      } else if (target === 'alarm') {
        setAlarmStep(0);
        setIsAlarmOpen(true);
      }
    };

    window.addEventListener('dajeong_push_click', handleNativePushClick);

    // 인앱 가상 푸시 배너 즉시 발송 이벤트 리스너 연동
    const handleTriggerCustomPush = (e: Event) => {
      const customEvent = e as CustomEvent<{ title?: string; body?: string }>;
      if (customEvent.detail) {
        const title = customEvent.detail.title || '';
        const body = customEvent.detail.body || '';

        // 배터리 20% 미만 푸시는 자녀(보호자)에게만 발송되며, 시니어에게는 발송되지 않음
        if (isBatteryPushNotification(title, body) && roleRef.current === 'SENIOR') {
          console.log('[Push] 배터리 부족 알림은 자녀(보호자)에게만 발송되며 시니어에게는 발송되지 않습니다.');
          return;
        }

        setPushBannerData({
          title,
          body,
        });
        setIsPushBannerOpen(true);
      }
    };
    window.addEventListener('dajeong_trigger_inapp_push', handleTriggerCustomPush);

    return () => {
      window.removeEventListener('dajeong_push_click', handleNativePushClick);
      window.removeEventListener('dajeong_trigger_inapp_push', handleTriggerCustomPush);
    };
  }, []);

  // 10초(정시) -> 20초(1차 리알람) -> 30초(2차 리알람) 시뮬레이터 가상 스케줄링
  const handleTriggerAlarm = (timers: { first: number; second: number; third: number }) => {
    clearAllTimers();
    setAlarmStep(0);
    const t1 = window.setTimeout(() => {
      setIsAlarmOpen(true);
      setAlarmStep(0);
    }, timers.first);
    const t2 = window.setTimeout(() => {
      setAlarmStep(1);
    }, timers.second);
    const t3 = window.setTimeout(() => {
      setAlarmStep(2);
    }, timers.third);
    timerIds.current = [t1, t2, t3];
  };

  const clearAllTimers = () => {
    timerIds.current.forEach((id) => clearTimeout(id));
    timerIds.current = [];
    setIsAlarmOpen(false);
    setAlarmStep(0);
  };

  // 복약 알림 모달 완료 시 전체 복약 상태 일괄 동기화 (신호등 초록불 및 리포트 즉각 반영)
  const handleCompleteAlarm = () => {
    try {
      const raw = localStorage.getItem('dajeong_medicines_v9');
      if (raw) {
        const meds: MedicineItem[] = JSON.parse(raw);
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
        const updated = meds.map((m) => {
          if (m.timeSlot === 'MORNING') {
            return {
              ...m,
              isTaken: true,
              takenAt: timeStr,
              history: [{ date: dateStr, time: timeStr, isTaken: true }, ...(m.history || [])],
            };
          }
          return m;
        });
        localStorage.setItem('dajeong_medicines_v9', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('dajeongi_store_update'));
      }
    } catch (e) {
      console.error('handleCompleteAlarm error:', e);
    }
    clearAllTimers();
  };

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
    setSelectedDrugsForRegister([]);
    setPaperPhotoForRegister(null);
    setPillPhotoForRegister(null);
    setOcrPipelineOutput(null);
    try {
      sessionStorage.removeItem('reg_show_camera_guide');
      sessionStorage.removeItem('reg_capture_step');
      sessionStorage.removeItem('reg_camera_target');
      sessionStorage.removeItem('reg_paper_photo_url');
      sessionStorage.removeItem('reg_pill_photo_url');
      sessionStorage.removeItem('reg_paper_photo_orientation');
      sessionStorage.removeItem('reg_pill_photo_orientation');
      sessionStorage.removeItem('reg_last_active_time');
      sessionStorage.removeItem('reg_is_taking_photo');
      sessionStorage.removeItem('reg_entry_mode');
    } catch {}
    setCurrentScreen('register_medicine');
  };

  // 약 수정·삭제 클릭 시 상세등록 화면으로 이동 (편집 모드)
  const handleEditMedicine = (med: MedicineItem) => {
    setEditingMedicine(med);
    setCurrentScreen('register_medicine_detail');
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

  const currentView =
    currentScreen === 'home'
      ? 'HOME'
      : currentScreen === 'signup'
      ? 'SIGNUP'
      : currentScreen === 'login'
      ? 'LOGIN'
      : currentScreen === 'splash'
      ? 'SPLASH'
      : currentScreen === 'register_hospital'
      ? 'REGISTER_HOSPITAL'
      : currentScreen === 'register_medicine' || currentScreen === 'register_medicine_detail'
      ? 'REGISTER_MEDICINE'
      : currentScreen === 'medicine_detail'
      ? 'MED_REGISTERED'
      : 'HOME';

  const handleNavigate = (view: string) => {
    switch (view) {
      case 'HOME':
        handleGoHome();
        break;
      case 'SIGNUP':
        setCurrentScreen('signup');
        break;
      case 'LOGIN':
        setCurrentScreen('login');
        break;
      case 'SPLASH':
        setCurrentScreen('splash');
        break;
      case 'REGISTER_HOSPITAL':
        setCurrentScreen('register_hospital');
        break;
      case 'REGISTER_MEDICINE':
        setCurrentScreen('register_medicine');
        break;
      case 'MED_REGISTERED':
        setSelectedSlot('MORNING');
        setCurrentScreen('medicine_detail');
        break;
      case 'MED_EMPTY':
        setCurrentScreen('register_medicine');
        break;
      case 'ALARM_QUEUE':
        setAlarmMode('queue');
        setAlarmStep(0);
        setIsAlarmOpen(true);
        break;
      case 'ALARM_SINGLE':
        setAlarmMode('single');
        setAlarmStep(0);
        setIsAlarmOpen(true);
        break;
      default:
        handleGoHome();
    }
  };

  const isAuthScreen =
    currentScreen === 'splash' || currentScreen === 'signup' || currentScreen === 'login';

  // 홈, 약, 병원, 계정/설정 4대 메인 탭 화면 판별 (하단 GNB 고정 노출 대상)
  const isMainTabScreen =
    currentScreen === 'home' ||
    currentScreen === 'medicine_detail' ||
    currentScreen === 'hospital_detail' ||
    currentScreen === 'settings';

  return (
    <div style={{ position: 'relative' }} className="w-full h-full overflow-hidden flex flex-col md:min-h-screen md:h-auto">
      {/* iOS 사파리 대응 가상 인앱 푸시 배너 */}
      <InAppPushBanner
        isOpen={isPushBannerOpen}
        onClose={() => setIsPushBannerOpen(false)}
        onBannerClick={handlePushBannerClick}
        title={pushBannerData.title}
        body={pushBannerData.body}
      />

      {/* 개발 전용 알람 컨트롤러 및 독립 모달 */}
      <DevPageSwitcher
        currentRole={role}
        currentView={currentView}
        onNavigate={handleNavigate}
        onToggleRole={() => setRole(role === 'SENIOR' ? 'GUARDIAN' : 'SENIOR')}
        onTriggerAlarmWithTimer={handleTriggerAlarm}
        onClearAllTimers={clearAllTimers}
        isAlarmOpen={isAlarmOpen}
        onTriggerPushBanner={handleTriggerPushBanner}
        alarmMode={alarmMode}
        onOpenAlarmModal={(mode) => {
          setAlarmMode(mode);
          setAlarmStep(0);
          setIsAlarmOpen(true);
        }}
      />
      <MedicationAlarmModal
        isOpen={isAlarmOpen}
        onClose={clearAllTimers}
        onCompleteQueue={handleCompleteAlarm}
        userName={senior?.name || userName || '어르신'}
        step={alarmStep}
        onStepChange={(s) => setAlarmStep(s)}
        mode={alarmMode}
        onModeChange={(m) => setAlarmMode(m)}
      />

      <Layout
        showTopBar={!isAuthScreen}
        showBottomNav={isMainTabScreen}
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

        {/* 4. 약 등록 화면 (개발자 A: 약 검색 & 초입 화면) */}
        {currentScreen === 'register_medicine' && (
          <div className="flex-1 overflow-y-auto no-scrollbar">
            {editingMedicine ? (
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
            ) : (
              <RegisterMedicineIntroScreen
                onBackToHome={handleGoHome}
                onGoToDetailRegister={(drugs, paperUrl, pillUrl, ocrOutput) => {
                  setSelectedDrugsForRegister(drugs);
                  setPaperPhotoForRegister(paperUrl || null);
                  setPillPhotoForRegister(pillUrl || null);
                  setOcrPipelineOutput(ocrOutput || null);
                  setCurrentScreen('register_medicine_detail');
                }}
              />
            )}
          </div>
        )}

        {/* 4-1. 약 상세 등록 화면 (개발자 A) */}
        {currentScreen === 'register_medicine_detail' && (
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <RegisterMedicineDetailScreen
              editingMedicine={editingMedicine}
              onBackToHome={handleGoHome}
              onBackToIntro={() => {
                setEditingMedicine(null);
                if (editingMedicine) {
                  setCurrentScreen('medicine_detail');
                } else {
                  setCurrentScreen('register_medicine');
                }
              }}
              initialSelectedDrugs={selectedDrugsForRegister}
              initialOcrResult={ocrPipelineOutput}
              initialPaperPhotoUrl={paperPhotoForRegister}
              initialPillPhotoUrl={pillPhotoForRegister}
              onComplete={(slot) => {
                setEditingMedicine(null);
                setSelectedSlot(slot || 'MORNING');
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
          <div className="flex-1 min-h-0 h-full overflow-hidden flex flex-col">
            <Settings
              currentRole={role}
              onRoleChange={(newRole: UserRole) => setRole(newRole)}
              onGoBack={handleGoHome}
              onLogout={() => setCurrentScreen('login')}
              onWithdraw={() => setCurrentScreen('splash')}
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
            onGoLogin={() => setCurrentScreen('login')}
          />
        )}

        {/* 8. 로그인 화면 (개발자 B) */}
        {currentScreen === 'login' && (
          <div className="flex-1 min-h-0 h-full overflow-hidden">
            <Login
              onBack={() => setCurrentScreen('splash')}
              onSuccess={() => handleGoHome()}
              onGoSignup={() => setCurrentScreen('signup')}
            />
          </div>
        )}

        {/* 9. 회원가입 화면 (개발자 B) */}
        {currentScreen === 'signup' && (
          <div className="flex-1 overflow-y-auto no-scrollbar">
            <Signup
              initialName={userName}
              onBack={() => {
                if (typeof window !== 'undefined') {
                  window.history.replaceState({}, '', '/');
                }
                setCurrentScreen('login');
              }}
              onSuccess={() => {
                handleGoHome();
              }}
            />
          </div>
        )}
      </div>
    </Layout>
    </div>
  );
};

export default App;
