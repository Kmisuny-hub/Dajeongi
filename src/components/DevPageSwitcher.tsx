import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { useDajeongStore } from '../store/dajeongStore';
import { sendSeniorBatteryStatus } from '../services/batteryService';
import { storageService, getEffectiveSeniorId } from '../services/storageService';

export interface DevPageSwitcherProps {
  currentRole?: 'SENIOR' | 'GUARDIAN';
  currentView?: string;
  onNavigate: (view: string) => void;
  onToggleRole?: () => void;
  onTriggerAlarmWithTimer: (timers: { first: number; second: number; third: number }, targetSlot?: string) => void;
  onClearAllTimers: () => void;
  isAlarmOpen?: boolean;
  onTriggerPushBanner?: (title?: string, body?: string) => void;
  alarmMode?: 'queue' | 'single';
  onOpenAlarmModal?: (mode: 'queue' | 'single') => void;
}

// 4종 가상 약 데이터 주입 헬퍼
const injectMockMedicines = () => {
  if (typeof window === 'undefined') return;
  const mockItems = [
    {
      id: 'dev_mock_morning',
      seniorId: 'senior_default',
      name: '혈압약 및 비타민',
      dose: '1정',
      timeSlot: 'MORNING',
      time: '08:30',
      isTaken: true,
      takenAt: new Date().toISOString(),
      hospitalName: '다정내과의원',
      department: '내과',
      memo: '식후 30분 복용',
      pills: [
        { name: '노바스크정 5mg', effect: '혈압 강하제' },
        { name: '아스코르브산 500mg', effect: '비타민C' },
      ],
      imageUrl: undefined,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'dev_mock_lunch',
      seniorId: 'senior_default',
      name: '관절염 소염진통제',
      dose: '1캡슐',
      timeSlot: 'LUNCH',
      time: '12:30',
      isTaken: false,
      hospitalName: '서울정형외과의원',
      department: '정형외과',
      memo: '점심 식사 직후 복용',
      pills: [{ name: '쎄레브렉스캡슐 200mg', effect: '소염진통제' }],
      imageUrl: undefined,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'dev_mock_dinner',
      seniorId: 'senior_default',
      name: '당뇨약 및 위장보호제',
      dose: '2정',
      timeSlot: 'DINNER',
      time: '18:30',
      isTaken: false,
      hospitalName: '다정내과의원',
      department: '내과',
      memo: '저녁 식사 전 복용',
      pills: [
        { name: '다이아벡스정 500mg', effect: '혈당 강하제' },
        { name: '가스터정 20mg', effect: '위장약' },
      ],
      imageUrl: undefined,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'dev_mock_bedtime',
      seniorId: 'senior_default',
      name: '고지혈증약',
      dose: '1정',
      timeSlot: 'BEDTIME',
      time: '21:30',
      isTaken: false,
      hospitalName: '다정내과의원',
      department: '내과',
      memo: '취침 전 물과 함께 복용',
      pills: [{ name: '리피토정 20mg', effect: '고지혈증 치료제' }],
      imageUrl: undefined,
      createdAt: new Date().toISOString(),
    },
  ];
  localStorage.setItem('dajeong_medicines_v9', JSON.stringify(mockItems));
  window.dispatchEvent(new Event('dajeong_store_update'));
};

// 약 데이터 초기화 헬퍼
const clearMockMedicines = () => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('dajeong_medicines_v9', JSON.stringify([]));
  window.dispatchEvent(new Event('dajeong_store_update'));
};

export const DevPageSwitcher: React.FC<DevPageSwitcherProps> = ({
  currentRole = 'SENIOR',
  currentView = 'HOME',
  onNavigate,
  onToggleRole,
  onTriggerAlarmWithTimer,
  onClearAllTimers,
  isAlarmOpen = false,
  onTriggerPushBanner,
  alarmMode = 'queue',
  onOpenAlarmModal,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isPushPending, setIsPushPending] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');
  const panelRef = useRef<HTMLDivElement>(null);

  const { senior } = useDajeongStore();

  // 푸시 알림 권한 상태 초기화
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPushPermission(Notification.permission);
    }
  }, []);

  // 모달이 닫히면 시뮬레이션 상태 초기화
  useEffect(() => {
    if (!isAlarmOpen && isSimulating) {
      setIsSimulating(false);
    }
  }, [isAlarmOpen]);

  // 외부 클릭 시 드롭다운 패널 닫기
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // 복약 알림 가상 시뮬레이터 토글 (로그인된 사람의 정보에서 현재 시각 기준 다음 발생할 알람 자동 연동)
  const handleToggleSimulation = () => {
    if (isSimulating) {
      setIsSimulating(false);
      onClearAllTimers();
    } else {
      setIsSimulating(true);
      const targetUserId = getEffectiveSeniorId(senior?.id);
      const nextAlarm = storageService.getNextScheduledMedication(targetUserId);

      // 인앱 푸시 배너도 다음 발생할 알람 정보에 맞춰 연동
      if (onTriggerPushBanner && nextAlarm.med) {
        const seniorName = senior?.name || '어르신';
        const hosp = nextAlarm.med.hospitalName ? `${nextAlarm.med.hospitalName} ` : '';
        onTriggerPushBanner(
          `[복약 알림] ${seniorName}님 ${nextAlarm.slot} 복용 알림 시간`,
          `${hosp}${nextAlarm.med.name} 드실 시간이에요! 터치하여 확인해 주세요.`
        );
      }

      onTriggerAlarmWithTimer(
        {
          first: 10000,
          second: 20000,
          third: 30000,
        },
        nextAlarm.slot
      );
    }
  };

  // 푸시 알림 권한 요청
  const handleRequestPushPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('이 브라우저는 웹 알림을 지원하지 않아요.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission === 'granted') {
        alert('푸시 알림 권한이 정상적으로 허용되었어요.');
      } else if (permission === 'denied') {
        alert('푸시 알림 권한이 차단되었어요. 브라우저 설정에서 허용해 주세요.');
      }
    } catch (e) {
      console.error('푸시 권한 요청 오류:', e);
    }
  };

  // 시스템 네이티브 푸시 발송
  const sendNativePush = (title: string, body: string, targetScreen: 'home' | 'alarm' = 'alarm') => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('이 브라우저는 웹 알림을 지원하지 않아요.');
      return;
    }
    if (Notification.permission !== 'granted') {
      alert('푸시 알림 권한이 필요해요. 먼저 권한 요청 버튼을 눌러주세요.');
      return;
    }
    try {
      const n = new Notification(title, {
        body,
        icon: '/static/images/dajeongi_character.png',
      });
      n.onclick = () => {
        window.focus();
        window.dispatchEvent(
          new CustomEvent('dajeong_push_click', {
            detail: { target: targetScreen },
          })
        );
        n.close();
      };
    } catch (e) {
      console.error('푸시 알림 발송 오류:', e);
    }
  };

  // 가상 인앱 푸시 배너 3초 타이머 트리거
  const handleTriggerPushTest = () => {
    setIsPushPending(true);
    if (onTriggerPushBanner) {
      onTriggerPushBanner();
    }
    setTimeout(() => {
      setIsPushPending(false);
    }, 3200);
  };

  // 배터리 잔량 20% 미만일 때 자녀 대상 푸시 발송 트리거
  const handleTriggerLowBatteryPush = () => {
    const seniorName = senior?.name || '어르신';
    const targetSeniorId = senior?.id || 'senior_01';
    const lowLevel = 18;

    // 배터리 상태 18%로 업데이트 및 리스너 전파
    sendSeniorBatteryStatus(targetSeniorId, lowLevel, false);

    // [로직 적용] 배터리 20% 미만 시 발송되는 푸시는 자녀(보호자)에게만 발송되며, 시니어에게는 발송되지 않음
    if (currentRole === 'SENIOR') {
      alert(
        '배터리 20% 미만 푸시는 자녀(보호자)에게만 발송되며, 시니어 화면에는 발송되지 않습니다.\n(배터리 18% 상태 동기화 완료)'
      );
      return;
    }

    const title = '🚨 [다정이] 부모님 배터리 부족 알림';
    const body = `[${seniorName}] 어르신의 휴대폰 배터리가 ${lowLevel}%입니다. 충전을 확인해 주세요!`;

    // 시스템 네이티브 푸시 발송 (클릭 시 홈화면 이동 타겟 지정)
    sendNativePush(title, body, 'home');

    // 가상 인앱 푸시 배너 발송 (iOS / 브라우저 공통 테스트)
    if (onTriggerPushBanner) {
      setIsPushPending(true);
      onTriggerPushBanner(title, body);
      setTimeout(() => {
        setIsPushPending(false);
      }, 3200);
    }
  };

  return (
    <div ref={panelRef} className="fixed top-4 right-4 z-[9999]">
      {/* 우측 상단 고정 ⚙️ DEV 원형 버튼 */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-900/85 hover:bg-slate-900 text-white font-black text-xs border border-slate-700/80 shadow-2xl backdrop-blur-md active:scale-95 transition cursor-pointer"
        title="개발자 네비게이터 열기"
      >
        <span className="text-sm leading-none">⚙️</span>
        <span className="tracking-wide text-[11px]">DEV</span>
      </button>

      {/* 클릭 시 펼쳐지는 다크 테마 드롭다운 패널 (가로폭 260px 고정) */}
      {isOpen && (
        <div
          style={{ width: '260px' }}
          className="absolute right-0 top-11 max-h-[88vh] overflow-y-auto no-scrollbar bg-slate-950/95 border border-slate-800 text-slate-100 rounded-2xl shadow-2xl backdrop-blur-xl p-2.5 space-y-2 animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-1.5">
              <span className="text-orange-400 font-black text-xs">개발자 네비게이터</span>
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-400 border border-slate-700">
                {currentView}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-white p-0.5 rounded-full hover:bg-slate-800 transition cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* [긴급 리팩토링 규격] 발표 시연용 데모 데이터 제어 */}
          <div className="p-2 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-black text-amber-400 flex items-center gap-1">
                <span>⚡</span> 시연용 스토리지 제어
              </span>
              <span className="text-[9px] font-bold text-slate-400">CRUD SSOT</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  storageService.injectDemoData();
                  window.location.reload();
                }}
                className="py-2 px-2 rounded-xl text-[11px] font-black bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition active:scale-95 cursor-pointer flex items-center justify-center gap-1"
                title="발표 시연용 모의 데이터(시니어 2명, 약 4종, 병원 3건) 즉시 주입"
              >
                <span>📥</span>
                <span>데모 데이터 주입</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  storageService.clearAllData();
                  window.location.reload();
                }}
                className="py-2 px-2 rounded-xl text-[11px] font-black bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 transition active:scale-95 cursor-pointer flex items-center justify-center gap-1"
                title="등록된 약·병원 0건 완전 초기화 (Empty State 검증)"
              >
                <span>🗑️</span>
                <span>데이터 초기화</span>
              </button>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-black text-slate-300 flex items-center gap-1">
                <span>🔄</span> 사용자 모드 전환
              </span>
              <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-400 border border-orange-500/30">
                {currentRole === 'SENIOR' ? '어르신' : '보호자'} 모드 활성
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (currentRole !== 'SENIOR' && onToggleRole) onToggleRole();
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1.5 cursor-pointer border ${
                  currentRole === 'SENIOR'
                    ? 'bg-orange-500 text-white border-orange-400 shadow-md shadow-orange-500/20'
                    : 'bg-slate-800/70 hover:bg-slate-800 text-slate-400 border-slate-700/60'
                }`}
              >
                <span className="text-xs">👴</span>
                <span>어르신 모드</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (currentRole !== 'GUARDIAN' && onToggleRole) onToggleRole();
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1.5 cursor-pointer border ${
                  currentRole === 'GUARDIAN'
                    ? 'bg-orange-500 text-white border-orange-400 shadow-md shadow-orange-500/20'
                    : 'bg-slate-800/70 hover:bg-slate-800 text-slate-400 border-slate-700/60'
                }`}
              >
                <span className="text-xs">🧑‍💼</span>
                <span>보호자 모드</span>
              </button>
            </div>
          </div>

          {/* 1. 화면 바로가기 메뉴 목록 9종 (세로형 버튼 형태) */}
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 px-1">화면 바로가기 메뉴 (9종)</p>

            {/* 1. 대시보드 (HOME) */}
            <button
              type="button"
              onClick={() => {
                onNavigate('HOME');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'HOME'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">🏠</span>
                <span className="truncate">대시보드 (HOME)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">HOME</span>
            </button>

            {/* 2. 온보딩 스플래시 (SPLASH) */}
            <button
              type="button"
              onClick={() => {
                onNavigate('SPLASH');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'SPLASH'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">✨</span>
                <span className="truncate">온보딩 스플래시 (SPLASH)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">SPLASH</span>
            </button>

            {/* 3. 로그인 및 시작 (LOGIN) */}
            <button
              type="button"
              onClick={() => {
                onNavigate('LOGIN');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'LOGIN'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">🔑</span>
                <span className="truncate">무암호 로그인 (LOGIN)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">LOGIN</span>
            </button>

            {/* 4. 인증 및 회원가입 (SIGNUP) */}
            <button
              type="button"
              onClick={() => {
                onNavigate('SIGNUP');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'SIGNUP'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">📝</span>
                <span className="truncate">인증 및 회원가입 (SIGNUP)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">SIGNUP</span>
            </button>

            {/* 4. 병원 안내문 등록 (REGISTER_HOSPITAL) */}
            <button
              type="button"
              onClick={() => {
                onNavigate('REGISTER_HOSPITAL');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'REGISTER_HOSPITAL'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">📋</span>
                <span className="truncate">병원 안내문 등록</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">HOSPITAL</span>
            </button>

            {/* 5. 약 봉투 등록 (REGISTER_MEDICINE) */}
            <button
              type="button"
              onClick={() => {
                onNavigate('REGISTER_MEDICINE');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'REGISTER_MEDICINE'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">💊</span>
                <span className="truncate">약 봉투 등록</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">PILL</span>
            </button>

            {/* 6. 약등록 - 데이터 있음 (4종 주입) */}
            <button
              type="button"
              onClick={() => {
                injectMockMedicines();
                onNavigate('MED_REGISTERED');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'MED_REGISTERED'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">💊</span>
                <span className="truncate">약등록 (4종 주입)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">4-SLOTS</span>
            </button>

            {/* 7. 약등록 - 데이터 없음 (초기화) */}
            <button
              type="button"
              onClick={() => {
                clearMockMedicines();
                onNavigate('MED_EMPTY');
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                currentView === 'MED_EMPTY'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">📭</span>
                <span className="truncate">약등록 (초기화)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">EMPTY</span>
            </button>

            {/* 8. 🔄 시니어 ↔ 자녀 모드 전환 */}
            <button
              type="button"
              onClick={() => {
                if (onToggleRole) onToggleRole();
                setIsOpen(false);
              }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800 transition cursor-pointer"
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">🔄</span>
                <span className="truncate">
                  모드 전환 ({currentRole === 'SENIOR' ? '시니어' : '자녀'})
                </span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">
                {currentRole === 'SENIOR' ? 'SENIOR' : 'CHILD'}
              </span>
            </button>

            {/* 9. 💊 순차 복약 알람 (3세트 큐) */}
            <button
              type="button"
              onClick={() => {
                if (onOpenAlarmModal) {
                  onOpenAlarmModal('queue');
                } else {
                  onNavigate('ALARM_QUEUE');
                }
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                isAlarmOpen && alarmMode === 'queue'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">💊</span>
                <span className="truncate">순차 복약 알람 (3세트)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">3-SETS</span>
            </button>

            {/* 10. 💊 단일 복약 알람 (1개 약) */}
            <button
              type="button"
              onClick={() => {
                if (onOpenAlarmModal) {
                  onOpenAlarmModal('single');
                } else {
                  onNavigate('ALARM_SINGLE');
                }
                setIsOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-bold transition cursor-pointer ${
                isAlarmOpen && alarmMode === 'single'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">💊</span>
                <span className="truncate">단일 복약 알람 (1개 약)</span>
              </div>
              <span className="text-[9px] opacity-70 font-mono ml-1 flex-shrink-0">1-SET</span>
            </button>

            {/* 11. ⏰ 복약 알림 시뮬레이터 (10/20/30초) */}
            <button
              type="button"
              onClick={handleToggleSimulation}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-[11px] font-black transition cursor-pointer shadow-xs ${
                isSimulating
                  ? 'bg-rose-600 hover:bg-rose-700 text-white border border-rose-500'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm leading-none">⏰</span>
                <span className="truncate">
                  {isSimulating ? '시뮬레이션 강제 중단' : '알림 시뮬레이터'}
                </span>
              </div>
              <span className="text-[9px] bg-black/30 px-1.5 py-0.5 rounded font-mono ml-1 flex-shrink-0">
                {isSimulating ? '중단' : '10/20/30s'}
              </span>
            </button>
          </div>

          {/* 구분선 */}
          <hr className="border-slate-800" />

          {/* 2. 하단 시스템 푸시 알림 가상 존 */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-xs font-bold text-slate-300">시스템 푸시 발송 존</span>
              <div className="flex items-center gap-1 text-[11px]">
                {pushPermission === 'granted' ? (
                  <span className="flex items-center gap-0.5 text-emerald-400 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    허용됨
                  </span>
                ) : (
                  <span className="flex items-center gap-0.5 text-slate-400">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {pushPermission === 'denied' ? '차단됨' : '미설정'}
                  </span>
                )}
              </div>
            </div>

            {/* 푸시 권한 요청 버튼 (권한 미허용 시 노출) */}
            {pushPermission !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestPushPermission}
                className="w-full flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition cursor-pointer"
              >
                <span>🔔 푸시 권한 요청</span>
              </button>
            )}

            {/* 최초 복약 푸시 전송 버튼 */}
            <button
              type="button"
              onClick={() => {
                const targetUserId = getEffectiveSeniorId(senior?.id);
                const meds = storageService.getMedications(targetUserId);
                const seniorName = senior?.name || '어르신';
                let title = `[복약 알림] ${seniorName}님 복용 알림 시간`;
                let body = '약 드실 시간이에요! 터치하여 확인해 주세요.';

                if (meds && meds.length > 0) {
                  const firstMed = meds.find((m) => !m.isTaken) || meds[0];
                  const slotMap: Record<string, string> = {
                    MORNING: '아침',
                    LUNCH: '점심',
                    DINNER: '저녁',
                    BEDTIME: '취침전',
                  };
                  const slot = slotMap[firstMed.timeSlot] || '아침';
                  const count = meds.filter((m) => m.timeSlot === firstMed.timeSlot).length;
                  const medSummary = count > 1 ? `${firstMed.name} 외 ${count - 1}개` : firstMed.name;
                  const hosp = firstMed.hospitalName ? `${firstMed.hospitalName} ` : '';
                  title = `[복약 알림] ${seniorName}님 ${slot} 복용 알림 시간`;
                  body = `${hosp}${medSummary} 드실 시간이에요! 터치하여 확인해 주세요.`;
                }

                sendNativePush(title, body, 'alarm');
                if (onTriggerPushBanner) {
                  onTriggerPushBanner(title, body);
                }
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-orange-400 font-bold text-xs border border-slate-800 transition cursor-pointer active:scale-98"
            >
              <Send className="w-3 h-3" />
              <span>최초 복약 푸시 발송 (정시)</span>
            </button>

            {/* 1회 리알람 푸시 전송 버튼 */}
            <button
              type="button"
              onClick={() => {
                const targetUserId = getEffectiveSeniorId(senior?.id);
                const meds = storageService.getMedications(targetUserId);
                const seniorName = senior?.name || '어르신';
                let title = `[1회 리알람] ${seniorName}님 복용 알림 시간`;
                let body = '약 드셨나 기다리고 있어요~ 터치하여 확인해 주세요.';

                if (meds && meds.length > 0) {
                  const firstMed = meds.find((m) => !m.isTaken) || meds[0];
                  const slotMap: Record<string, string> = {
                    MORNING: '아침',
                    LUNCH: '점심',
                    DINNER: '저녁',
                    BEDTIME: '취침전',
                  };
                  const slot = slotMap[firstMed.timeSlot] || '아침';
                  const hosp = firstMed.hospitalName ? `${firstMed.hospitalName} ` : '';
                  title = `[1회 리알람] ${seniorName}님 ${slot} 복약 시간`;
                  body = `${hosp}${firstMed.name} 약 드셨나 기다리고 있어요~`;
                }

                sendNativePush(title, body, 'alarm');
                if (onTriggerPushBanner) {
                  onTriggerPushBanner(title, body);
                }
              }}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs border border-slate-800 transition cursor-pointer active:scale-98"
            >
              <Send className="w-3 h-3" />
              <span>1회 리알람 푸시 발송</span>
            </button>

            {/* 배터리 잔량 20% 미만 시 푸시 발송 버튼 */}
            <button
              type="button"
              onClick={handleTriggerLowBatteryPush}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 font-bold text-xs border border-rose-800/70 transition cursor-pointer active:scale-98"
            >
              <span className="text-sm">🪫</span>
              <span>배터리 20% 미만 푸시 발송 (18%)</span>
            </button>

            {/* iOS 사파리 대응 가상 인앱 푸시 배너 테스트 (3초 뒤 출현) */}
            <button
              type="button"
              onClick={handleTriggerPushTest}
              disabled={isPushPending}
              className={`w-full flex items-center justify-between py-2 px-2.5 rounded-xl font-bold text-xs border transition cursor-pointer active:scale-98 ${
                isPushPending
                  ? 'bg-amber-950/80 border-amber-700/80 text-amber-300'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-base leading-none">📱</span>
                <span className="truncate">
                  {isPushPending ? '3초 뒤 푸시가 도착해요' : '가상 푸시 도착 테스트'}
                </span>
              </div>
              <span className="text-[11px] bg-black/30 px-1.5 py-0.5 rounded font-mono ml-1 flex-shrink-0 text-slate-300">
                {isPushPending ? '대기중' : '3초 뒤'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
