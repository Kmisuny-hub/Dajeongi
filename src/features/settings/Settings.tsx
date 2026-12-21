import React, { useState, useEffect, useRef } from 'react';
import { useDajeongStore, getRegisteredUsers } from '../../store/dajeongStore';
import { FontSizeOption, UserRole, CalendarType, SeniorStatus } from '../../types';
import { TopGnb } from '../../components/common/TopGnb';
import {
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Check,
  X,
  UserPlus,
  AlertCircle,
  LogOut,
  UserX,
} from 'lucide-react';

export type VoiceCharacter = 'GRANDDAUGHTER' | 'GRANDSON' | 'DEFAULT';

export interface VoiceCharacterOption {
  id: VoiceCharacter;
  name: string;
  sub: string;
  emoji: string;
  badge?: string;
  pitch: number;
  rate: number;
  speechText: string;
  audioSrc: string;
}

export const VOICE_OPTIONS: VoiceCharacterOption[] = [
  {
    id: 'GRANDDAUGHTER',
    name: '다정한 손녀 목소리',
    sub: '애교 있고 또박또박 챙겨줘요',
    emoji: '👧',
    badge: '다정함',
    pitch: 1.3,
    rate: 1.05,
    speechText: '할머니, 할아버지! 오늘 약 잊지 말고 꼭 챙겨 드세요~ 사랑해요!',
    audioSrc: '/audio/granddaughter.mp3',
  },
  {
    id: 'GRANDSON',
    name: '씩씩한 손자 목소리',
    sub: '밝고 힘차게 알려줘요',
    emoji: '👦',
    badge: '활기참',
    pitch: 1.2,
    rate: 1.0,
    speechText: '할아버지! 오늘 씩씩하게 약 드실 시간이에요! 제가 응원할게요!',
    audioSrc: '/audio/grandson.mp3',
  },
  {
    id: 'DEFAULT',
    name: '기본 목소리',
    sub: '편안하고 또렷한 안내 음성',
    emoji: '👩',
    badge: '표준',
    pitch: 1.0,
    rate: 0.9,
    speechText: '안녕하세요. 다정이 복약 시간입니다. 처방받으신 약을 복용해 주세요.',
    audioSrc: '/audio/default_voice.mp3',
  },
];

export const formatSeniorDisplayName = (rawName: string): string => {
  if (!rawName) return '';
  const clean = rawName.replace(/(님|어르신)$/, '').trim();
  return `${clean}님`;
};

export const SETTINGS_ROUTE = 'settings';

export interface SettingsProps {
  onGoBack?: () => void;
  currentRole?: UserRole;
  onRoleChange?: (newRole: UserRole) => void;
  onLogout?: () => void;
  onWithdraw?: () => void;
  onNavigateTab?: (tab: string) => void;
}

/* ---------- 공통 카드 및 행 컴포넌트 (settings-preview.html 기준) ---------- */
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section>
    <h2 className="px-2 mb-2 text-[16px] font-bold text-slate-500">{title}</h2>
    <div className="bg-white border-2 border-slate-200 rounded-3xl overflow-hidden">{children}</div>
  </section>
);

const Row = ({
  label,
  sub,
  right,
  onClick,
  muted = false,
}: {
  label: string;
  sub?: string;
  right?: React.ReactNode;
  onClick?: () => void;
  muted?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[64px] flex items-center gap-3 px-5 py-4 text-left border-t-2 border-slate-100 first:border-t-0 active:bg-slate-50 transition"
  >
    <div className="flex-1 min-w-0">
      <p className={`text-[18px] break-keep ${muted ? 'font-medium text-slate-400' : 'font-bold text-slate-900'}`}>
        {label}
      </p>
      {sub && <p className="mt-0.5 text-[15px] text-slate-500 break-keep">{sub}</p>}
    </div>
    {right !== undefined ? right : <ChevronRight className="w-6 h-6 shrink-0 text-slate-300" />}
  </button>
);

export const Settings: React.FC<SettingsProps> = ({
  onGoBack,
  currentRole,
  onLogout: propOnLogout,
  onWithdraw: propOnWithdraw,
}) => {
  const {
    role: storeRole,
    senior,
    updateSeniorProfile,
    seniors,
    removeSenior,
    settings,
    updateSettings,
    connectSeniorByPairCode,
  } = useDajeongStore();

  const role = currentRole || storeRole;

  // 토스트 메시지 상태
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 1. 프로필 정보 상태
  const [profileName, setProfileName] = useState<string>(senior.name || '어르신');
  const [profilePhone, setProfilePhone] = useState<string>(senior.emergencyPhone || senior.phone || '010-1234-5678');
  const [profileBirthDate, setProfileBirthDate] = useState<string>(senior.birthDate || '1950-10-25');
  const [profileCalendarType, setProfileCalendarType] = useState<CalendarType>(senior.calendarType || 'LUNAR');

  // 보호자 정보 계산 헬퍼 함수 (연동된 시니어 및 세션/유저 정보와 완전 동기화)
  const getInitialGuardianInfo = () => {
    try {
      const sessionStr = localStorage.getItem('dajeong_auth_session');
      const savedUserStr = localStorage.getItem('user_info');
      const session = sessionStr ? JSON.parse(sessionStr) : null;
      const u = savedUserStr ? JSON.parse(savedUserStr) : null;

      // 1) 보호자 계정으로 로그인된 세션 정보
      if (session?.role === 'GUARDIAN' && session?.name) {
        return {
          name: session.name.trim(),
          phone: session.phone || '',
          birthDate: session.birthDate || '',
        };
      }
      if (u?.role === 'GUARDIAN' && u?.name) {
        return {
          name: u.name.trim(),
          phone: u.phone || '',
          birthDate: u.birthDate || '',
        };
      }

      // 2) 초대코드(pairCode)를 통해 매핑된 가입된 자녀(GUARDIAN)가 있는 경우
      const pairCodeToMatch = senior?.pairCode || localStorage.getItem('dajeongi_senior_pair_code');
      if (pairCodeToMatch) {
        const cleanPair = pairCodeToMatch.replace(/\D/g, '');
        const regUsers = getRegisteredUsers();
        const matchedChild = regUsers.find(
          (user) =>
            user.role === 'GUARDIAN' &&
            user.pairCode &&
            user.pairCode.replace(/\D/g, '') === cleanPair
        );
        if (matchedChild && matchedChild.name && matchedChild.name.trim()) {
          return {
            name: matchedChild.name.trim(),
            phone: matchedChild.phone || '',
            birthDate: matchedChild.birthDate || '',
          };
        }
      }

      // 3) senior 객체에 직접 등록된 guardianName이 있는 경우 (단, 더미/기본 '보호자'나 '김자녀'는 제외)
      if (
        senior?.guardianName &&
        senior.guardianName.trim() &&
        senior.guardianName !== '보호자' &&
        senior.guardianName !== '김자녀'
      ) {
        return {
          name: senior.guardianName.trim(),
          phone: senior.emergencyPhone || '',
          birthDate: '',
        };
      }

      // 4) 새로 가입했거나 미연동 상태인 경우 -> 빈 값 (기본 '김자녀' 매핑 방지)
      return {
        name: '',
        phone: '',
        birthDate: '',
      };
    } catch {
      return {
        name: '',
        phone: '',
        birthDate: '',
      };
    }
  };

  const [authGuardianInfo, setAuthGuardianInfo] = useState<{
    name: string;
    phone: string;
    birthDate: string;
  }>(getInitialGuardianInfo);

  // 프로필 수정 모달 상태
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>(profileName);
  const [editPhone, setEditPhone] = useState<string>(profilePhone);
  const [editBirthDate, setEditBirthDate] = useState<string>(profileBirthDate);
  const [editCalendarType, setEditCalendarType] = useState<CalendarType>(profileCalendarType);

  // senior 스토어 및 role 변경 시 동기화
  useEffect(() => {
    if (senior.name) {
      setProfileName(senior.name);
    }
    if (senior.emergencyPhone || senior.phone) {
      setProfilePhone(senior.emergencyPhone || senior.phone || '010-1234-5678');
    }
    if (senior.birthDate) {
      setProfileBirthDate(senior.birthDate);
    }
    if (senior.calendarType) {
      setProfileCalendarType(senior.calendarType);
    }
    const guardian = getInitialGuardianInfo();
    setAuthGuardianInfo(guardian);
    setIsSeniorFamilyConnected(
      Boolean(
        guardian.name &&
          guardian.name.trim() !== '' &&
          guardian.name !== '보호자' &&
          guardian.name !== '김자녀'
      )
    );
  }, [senior, role]);

  // 2. 가족 연결 현황 상태
  const [isSeniorFamilyConnected, setIsSeniorFamilyConnected] = useState<boolean>(() => {
    const info = getInitialGuardianInfo();
    return Boolean(
      info.name &&
        info.name.trim() !== '' &&
        info.name !== '보호자' &&
        info.name !== '김자녀'
    );
  });
  const [isDisconnectModalOpen, setIsDisconnectModalOpen] = useState<boolean>(false);
  const [seniorPairCode, setSeniorPairCode] = useState<string>(senior.pairCode || '593124');
  const [isCodeCopied, setIsCodeCopied] = useState<boolean>(false);

  // 보호자 모드용 어르신 연결 해제 모달 상태
  const [seniorToDisconnect, setSeniorToDisconnect] = useState<SeniorStatus | null>(null);

  // 보호자 모드: 부모님 추가 등록 모달 상태
  const [isAddSeniorModalOpen, setIsAddSeniorModalOpen] = useState<boolean>(false);
  const [newSeniorCode, setNewSeniorCode] = useState<string>('');
  const [newSeniorName, setNewSeniorName] = useState<string>('');
  const [newSeniorPhone, setNewSeniorPhone] = useState<string>('');
  const [phoneTouched, setPhoneTouched] = useState<boolean>(false);
  const [codeTouched, setCodeTouched] = useState<boolean>(false);
  const [nameTouched, setNameTouched] = useState<boolean>(false);

  // 3. 시스템 설정 상태 (글자 크기 & 알림 목소리 캐릭터)
  const [fontSize, setFontSize] = useState<FontSizeOption>(() => {
    return settings.fontSize || 'LARGE';
  });

  const [voiceType, setVoiceType] = useState<VoiceCharacter>(() => {
    const saved = (localStorage.getItem('dajeong_voice_type') || localStorage.getItem('dajeong_voice_character')) as VoiceCharacter;
    if (saved && VOICE_OPTIONS.some((opt) => opt.id === saved)) return saved;
    return 'GRANDDAUGHTER';
  });
  const [isPlayingVoice, setIsPlayingVoice] = useState<boolean>(false);

  // HTML5 Audio 객체 참조
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 음원 및 음성 합성(TTS) 초기화 및 언마운트 시 중단 처리
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // 4. FAQ 아코디언 상태
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);

  // 토스트 메시지 헬퍼
  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 2800);
  };

  // 모달 열릴 때 현재 상태로 초기화 (시니어/보호자 역할에 맞게 분기)
  const handleOpenProfileModal = () => {
    if (role === 'SENIOR') {
      const cleanSeniorName = profileName.replace(/\s*어르신$/, '').trim();
      setEditName(cleanSeniorName || profileName);
      setEditPhone(profilePhone);
      setEditBirthDate(profileBirthDate);
      setEditCalendarType(profileCalendarType);
    } else {
      // 상세 수정 모달: 보호자 본인 이름 (예: 김자녀)
      const cleanGuardianName = authGuardianInfo.name
        .replace(/님$/, '')
        .replace(/\s*보호자$/, '')
        .trim();
      setEditName(cleanGuardianName || authGuardianInfo.name || '보호자');
      setEditPhone(authGuardianInfo.phone);
      setEditBirthDate(authGuardianInfo.birthDate);
      setEditCalendarType('SOLAR');
    }
    setIsProfileModalOpen(true);
  };

  // 생년월일 자동 하이픈(-) 포맷터 (YYYY-MM-DD)
  const formatBirthDate = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 4) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
  };

  // 휴대폰 번호 실시간 자동 하이픈(-) 포맷터
  const formatPhoneNumber = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    if (digits.length <= 10) {
      if (!digits.startsWith('010') && digits.length === 10) {
        return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
      }
      return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
    }
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  };

  // 1) 이름 유효성 검사
  const validateName = (nameStr: string): string => {
    const trimmed = nameStr.trim();
    if (!trimmed) return '이름을 입력해 주세요.';
    if (trimmed.length < 2) return '이름을 2자 이상 입력해 주세요.';
    return '';
  };

  // 2) 휴대폰 번호 유효성 검사
  const validatePhone = (phoneStr: string): string => {
    const digits = phoneStr.replace(/\D/g, '');
    if (!digits) return '휴대폰 번호를 입력해 주세요.';
    const validPrefixes = ['010', '011', '016', '017', '018', '019'];
    const prefix = digits.slice(0, 3);
    if (!validPrefixes.includes(prefix)) {
      return '올바른 휴대폰 번호를 입력해 주세요. (010, 011 등으로 시작)';
    }
    if (prefix === '010') {
      if (digits.length !== 11) {
        return '올바른 휴대폰 번호를 입력해 주세요. (010, 011 등으로 시작)';
      }
    } else {
      if (digits.length !== 10 && digits.length !== 11) {
        return '올바른 휴대폰 번호를 입력해 주세요. (010, 011 등으로 시작)';
      }
    }
    return '';
  };

  // 3) 생년월일 유효성 검사
  const validateBirthDate = (bDateStr: string): string => {
    const digits = bDateStr.replace(/\D/g, '');
    if (!digits) return '생년월일을 입력해 주세요.';
    if (digits.length >= 4) {
      const year = parseInt(digits.slice(0, 4), 10);
      if (year > 2026) return '현재 연도(2026년) 이하로 입력해 주세요.';
    }
    if (digits.length < 8) return '올바른 생년월일 8자리를 입력해 주세요.';
    const year = parseInt(digits.slice(0, 4), 10);
    const month = parseInt(digits.slice(4, 6), 10);
    const day = parseInt(digits.slice(6, 8), 10);
    if (year > 2026) return '현재 연도(2026년) 이하로 입력해 주세요.';
    if (year < 1900) return '올바른 생년월일 8자리를 입력해 주세요.';
    if (month < 1 || month > 12) return '올바른 생년월일 8자리를 입력해 주세요.';
    if (day < 1 || day > 31) return '올바른 생년월일 8자리를 입력해 주세요.';
    const dateObj = new Date(year, month - 1, day);
    if (dateObj.getFullYear() !== year || dateObj.getMonth() + 1 !== month || dateObj.getDate() !== day) {
      return '올바른 생년월일 8자리를 입력해 주세요.';
    }
    return '';
  };

  const nameError = validateName(editName);
  const phoneError = validatePhone(editPhone);
  const birthDateError = validateBirthDate(editBirthDate);
  const isProfileFormValid = !nameError && !phoneError && !birthDateError;

  // 프로필 수정 저장 핸들러 (시니어/보호자 역할에 맞추어 스토어 및 localStorage 완벽 동기화)
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isProfileFormValid) {
      return;
    }
    const cleanName = editName.trim();

    if (role === 'SENIOR') {
      setProfileName(cleanName);
      setProfilePhone(editPhone);
      setProfileBirthDate(editBirthDate);
      setProfileCalendarType(editCalendarType);
      updateSeniorProfile({
        name: cleanName,
        emergencyPhone: editPhone,
        phone: editPhone,
        birthDate: editBirthDate,
        calendarType: editCalendarType,
      });
      try {
        const savedUserStr = localStorage.getItem('user_info');
        const savedUser = savedUserStr ? JSON.parse(savedUserStr) : {};
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            ...savedUser,
            role: 'SENIOR',
            name: cleanName,
            phone: editPhone,
            birthDate: editBirthDate,
            calendarType: editCalendarType,
          })
        );
        const sessionStr = localStorage.getItem('dajeong_auth_session');
        if (sessionStr) {
          const session = JSON.parse(sessionStr);
          localStorage.setItem(
            'dajeong_auth_session',
            JSON.stringify({
              ...session,
              role: 'SENIOR',
              name: cleanName,
              phone: editPhone,
              birthDate: editBirthDate,
              calendarType: editCalendarType,
            })
          );
        }
      } catch {}
    } else {
      // GUARDIAN 모드 수정 저장
      setAuthGuardianInfo({
        name: cleanName,
        phone: editPhone,
        birthDate: editBirthDate,
      });
      updateSeniorProfile({
        guardianName: cleanName,
      });
      try {
        const savedUserStr = localStorage.getItem('user_info');
        const savedUser = savedUserStr ? JSON.parse(savedUserStr) : {};
        localStorage.setItem(
          'user_info',
          JSON.stringify({
            ...savedUser,
            role: 'GUARDIAN',
            name: cleanName,
            phone: editPhone,
            birthDate: editBirthDate,
          })
        );
        const sessionStr = localStorage.getItem('dajeong_auth_session');
        if (sessionStr) {
          const session = JSON.parse(sessionStr);
          localStorage.setItem(
            'dajeong_auth_session',
            JSON.stringify({
              ...session,
              role: 'GUARDIAN',
              name: cleanName,
              phone: editPhone,
              birthDate: editBirthDate,
            })
          );
        }
      } catch {}
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('dajeongi_store_update'));
    }

    setIsProfileModalOpen(false);
    showToast('회원 정보가 성공적으로 수정되었습니다. 🧡');
  };

  // 시니어 모드: 6자리 연동 코드 재생성
  const handleRegenerateSeniorCode = () => {
    const newCode = Math.floor(100000 + Math.random() * 900000).toString();
    setSeniorPairCode(newCode);
    updateSeniorProfile({ pairCode: newCode });
    showToast(`새로운 6자리 연동 코드 [${newCode.slice(0, 3)} ${newCode.slice(3)}]가 발급되었습니다! 🧡`);
  };

  // 시니어 모드: 6자리 연동 코드 복사
  const handleCopySeniorCode = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(seniorPairCode);
    }
    setIsCodeCopied(true);
    showToast(`가족 연동 코드 [${seniorPairCode.slice(0, 3)} ${seniorPairCode.slice(3)}]가 복사되었습니다. 🧡`);
    setTimeout(() => setIsCodeCopied(false), 2000);
  };

  // 시니어 모드: 가족 연결 끊기 확정 핸들러
  const handleConfirmDisconnectSeniorFamily = () => {
    setIsDisconnectModalOpen(false);
    setIsSeniorFamilyConnected(false);
    setAuthGuardianInfo({ name: '', phone: '', birthDate: '' });
    updateSeniorProfile({ guardianName: '', guardianList: [] });

    // 가입된 자녀 풀에서도 해당 pairCode 연동 해제
    try {
      const regUsers = getRegisteredUsers();
      let hasChange = false;
      const cleanPair = (senior.pairCode || seniorPairCode).replace(/\D/g, '');
      const nextUsers = regUsers.map((u) => {
        if (u.role === 'GUARDIAN' && u.pairCode && u.pairCode.replace(/\D/g, '') === cleanPair) {
          hasChange = true;
          return { ...u, pairCode: undefined };
        }
        return u;
      });
      if (hasChange) {
        localStorage.setItem('dajeong_registered_users_v1', JSON.stringify(nextUsers));
      }
    } catch {}

    showToast('보호자와의 가족 연결이 해제되었습니다.');
  };

  // 보호자 모드: 어르신 연결 해제 확정 핸들러
  const handleConfirmDisconnectChildSenior = () => {
    if (!seniorToDisconnect) return;
    const seniorName = formatSeniorDisplayName(seniorToDisconnect.name);
    removeSenior(seniorToDisconnect.id);
    setSeniorToDisconnect(null);
    showToast(`${seniorName} 연결이 해제되었습니다.`);
  };

  // 보호자 모드: 부모님 추가 등록 모달 유효성 검사 및 핸들러
  const validateSeniorPhone = (phoneStr: string): string => {
    const digits = phoneStr.replace(/\D/g, '');
    if (!digits) {
      return '올바른 연락처 형식(010-XXXX-XXXX)으로 입력해 주세요.';
    }
    const validPrefixes = ['010', '011', '016', '017', '018', '019'];
    const prefix = digits.slice(0, 3);
    if (!validPrefixes.includes(prefix)) {
      return '올바른 연락처 형식(010-XXXX-XXXX)으로 입력해 주세요.';
    }
    if (prefix === '010') {
      if (digits.length !== 11) {
        return '올바른 연락처 형식(010-XXXX-XXXX)으로 입력해 주세요.';
      }
    } else {
      if (digits.length !== 10 && digits.length !== 11) {
        return '올바른 연락처 형식(010-XXXX-XXXX)으로 입력해 주세요.';
      }
    }
    return '';
  };

  const validateSeniorCode = (codeStr: string): string => {
    const digits = codeStr.replace(/\D/g, '');
    if (digits.length !== 6) {
      return '올바른 6자리 초대코드를 입력해 주세요.';
    }
    return '';
  };

  const seniorPhoneError = validateSeniorPhone(newSeniorPhone);
  const seniorCodeError = validateSeniorCode(newSeniorCode);
  const isSeniorNameValid = newSeniorName.trim().length >= 1;
  const isAddSeniorFormValid = isSeniorNameValid && !seniorPhoneError && !seniorCodeError;

  const resetAddSeniorForm = () => {
    setNewSeniorCode('');
    setNewSeniorName('');
    setNewSeniorPhone('');
    setPhoneTouched(false);
    setCodeTouched(false);
    setNameTouched(false);
  };

  const handleOpenAddSeniorModal = () => {
    resetAddSeniorForm();
    setIsAddSeniorModalOpen(true);
  };

  const handleCloseAddSeniorModal = () => {
    setIsAddSeniorModalOpen(false);
    resetAddSeniorForm();
  };

  const handleAddSeniorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNameTouched(true);
    setPhoneTouched(true);
    setCodeTouched(true);

    if (!isAddSeniorFormValid) return;

    if (seniors.length >= 10) {
      showToast('어르신은 최대 10명까지 등록하실 수 있습니다.');
      return;
    }

    const cleanName = newSeniorName.trim();
    const cleanCode = newSeniorCode.replace(/\D/g, '');

    const res = connectSeniorByPairCode(cleanCode, cleanName);
    if (!res.success) {
      showToast(res.message);
      return;
    }

    handleCloseAddSeniorModal();
    showToast(`${formatSeniorDisplayName(res.senior?.name || cleanName)}이 성공적으로 등록되었습니다. 🧡`);
  };

  // 목소리 캐릭터 미리듣기 (TTS / Audio)
  const handleToggleVoice = (targetVoiceId: VoiceCharacter) => {
    const option = VOICE_OPTIONS.find((v) => v.id === targetVoiceId) || VOICE_OPTIONS[0];

    if (isPlayingVoice) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlayingVoice(false);
      return;
    }

    setIsPlayingVoice(true);

    const tryTTS = () => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setIsPlayingVoice(false);
        showToast('이 브라우저는 음성 안내를 지원하지 않습니다.');
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(option.speechText);
      utterance.lang = 'ko-KR';
      utterance.pitch = option.pitch;
      utterance.rate = option.rate;

      const voices = window.speechSynthesis.getVoices();
      const koVoice =
        voices.find((v) => v.lang === 'ko-KR' || v.lang.startsWith('ko')) ||
        voices.find((v) => v.name.includes('Korean') || v.name.includes('한국어'));

      if (koVoice) {
        utterance.voice = koVoice;
      }

      utterance.onend = () => {
        setIsPlayingVoice(false);
      };

      utterance.onerror = () => {
        setIsPlayingVoice(false);
      };

      window.speechSynthesis.speak(utterance);
    };

    if (option.audioSrc) {
      try {
        const audio = new Audio(option.audioSrc);
        audioRef.current = audio;

        audio.onended = () => {
          setIsPlayingVoice(false);
          audioRef.current = null;
        };

        audio.onerror = () => {
          audioRef.current = null;
          tryTTS();
        };

        audio.play().catch(() => {
          audioRef.current = null;
          tryTTS();
        });
      } catch {
        tryTTS();
      }
    } else {
      tryTTS();
    }
  };

  // 4. 자주 묻는 질문(FAQ) 목록
  const faqList = [
    {
      q: '비밀번호를 잊어버렸어요',
      a: '다정이는 비밀번호 없이 로그인해요. 가입한 휴대폰 번호와 생년월일만 입력하면 바로 들어올 수 있어요.',
    },
    {
      q: '가족 연동 코드는 어디서 보나요?',
      a: '보호자 화면의 가족 연결 메뉴에서 코드를 확인하고 입력할 수 있어요.',
    },
    {
      q: '알림 소리가 잘 안 들려요',
      a: '휴대폰 소리 크기를 올리고, 위의 알림 목소리에서 다른 목소리를 골라 보세요.',
    },
    {
      q: '검사 전날 금식도 알려주나요?',
      a: '병원 안내문을 등록하면 금식이 필요한 날 전날 저녁에 알려드려요.',
    },
  ];

  // 고객센터 문의 (이메일 복사)
  const handleContactClick = () => {
    const email = 'help@dajeongi.kr';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(email);
    }
    showToast(`고객센터 이메일 [${email}]이 복사되었습니다. 문의 내용을 남겨주세요. 🧡`);
  };

  // 앱 추천하기
  const handleShareApp = () => {
    const shareData = {
      title: '다정이 - 시니어 안심 복약 & 병원 일정 케어',
      text: '부모님의 복약 시간과 병원 진료 일정을 똑똑하게 챙겨주는 다정이 앱을 추천합니다!',
      url: window.location.origin || 'https://dajeongi.kr',
    };

    if (navigator.share) {
      navigator.share(shareData).catch(() => {});
    } else {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(`${shareData.title}\n${shareData.text}\n${shareData.url}`);
      }
      showToast('다정이 추천 링크가 복사되었습니다. 가족에게 공유해 보세요! 🧡');
    }
  };

  // 서비스 이용약관
  const handleOpenTerms = () => {
    window.open('https://notion.so', '_blank', 'noopener,noreferrer');
  };

  // 개인정보 처리방침
  const handleOpenPrivacy = () => {
    window.open('https://notion.so', '_blank', 'noopener,noreferrer');
  };

  // 로그아웃 / 회원탈퇴 모달 상태
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState<boolean>(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState<boolean>(false);

  const handleLogout = () => {
    setIsLogoutModalOpen(false);
    showToast('안전하게 로그아웃되었습니다.');
    try {
      sessionStorage.removeItem('temp_signup_prefill');
      sessionStorage.removeItem('temp_user_name');
      localStorage.removeItem('kakao_name');
      localStorage.removeItem('dajeong_auth_session');
    } catch {}
    if (propOnLogout) {
      propOnLogout();
    } else {
      setTimeout(() => {
        window.location.reload();
      }, 800);
    }
  };

  const handleWithdraw = () => {
    setIsWithdrawModalOpen(false);
    showToast('회원 탈퇴가 완료되었습니다.');
    if (propOnWithdraw) {
      propOnWithdraw();
    } else {
      setTimeout(() => {
        localStorage.clear();
        window.location.reload();
      }, 800);
    }
  };

  return (
 untitled-worktree
   <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative text-slate-800">
      {/* 0. 상단 GNB: 공통 TopGnb 통일화 (홈, 약, 병원과 동일한 규격) */}
      <TopGnb
        title="계정/설정"
        showBack={Boolean(onGoBack)}
        onBack={onGoBack}
      />

      {/* 본문 독립 스크롤 컨테이너 */}
      <main className="flex-1 overflow-y-auto no-scrollbar px-5 pt-6 pb-28 space-y-8 max-w-[480px] mx-auto w-full">

    <div className="h-full flex-1 flex flex-col bg-slate-50 text-slate-800 overflow-hidden relative">
      {/* 0. 상단 헤더: settings-preview.html 기준 */}
      <header className="flex-shrink-0 sticky top-0 z-10 bg-white border-b border-slate-200">
        <div className="relative h-16 flex items-center justify-center px-4">
          {onGoBack && (
            <button
              type="button"
              onClick={onGoBack}
              className="absolute left-3 flex items-center gap-1 py-2 pr-2 text-[18px] text-slate-700 hover:text-slate-900 transition cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
              홈으로
            </button>
          )}
          <h1 className="text-[22px] font-black text-slate-900">설정</h1>
        </div>
      </header>

      {/* 본문 스크롤 컨테이너: 상단 헤더와 하단 GNB 사이에서 부드럽게 스크롤 */}
      <main className="flex-1 overflow-y-auto no-scrollbar px-5 pt-6 pb-28 space-y-8 max-w-[480px] w-full mx-auto">
 main
        {/* ============================================================== */}
        {/* 1. 프로필 정보 카드 */}
        {/* ============================================================== */}
        <div className="bg-white border-2 border-slate-200 rounded-3xl p-5 flex items-center gap-4">
          <div className="w-16 h-16 shrink-0 rounded-full bg-slate-100 flex items-center justify-center text-[36px]">
            {role === 'SENIOR' ? '👵' : '🧑'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[20px] sm:text-[22px] font-black text-slate-900 whitespace-nowrap overflow-hidden text-ellipsis">
              {role === 'SENIOR'
                ? (profileName.endsWith('어르신') ? profileName : `${profileName} 어르신`)
                : (authGuardianInfo.name.endsWith('님')
                    ? authGuardianInfo.name
                    : `${authGuardianInfo.name}님`)}
            </p>
            <p className="mt-1 text-[16px] text-slate-500 whitespace-nowrap">
              {role === 'SENIOR' ? profilePhone : authGuardianInfo.phone}
            </p>
            <p className="text-[16px] text-slate-500 whitespace-nowrap">
              {role === 'SENIOR'
                ? `${profileBirthDate.replace(/-/g, '.')} (${profileCalendarType === 'LUNAR' ? '음력' : '양력'})`
                : `${authGuardianInfo.birthDate.replace(/-/g, '.')}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenProfileModal}
            className="shrink-0 px-4 py-2 rounded-xl border-2 border-slate-200 text-[16px] font-bold text-slate-600 hover:bg-slate-50 transition"
          >
            수정
          </button>
        </div>

        {/* ============================================================== */}
        {/* 2. 가족 연결 섹션 */}
        {/* ============================================================== */}
        <Section title="가족 연결">
          {role === 'SENIOR' ? (
            <>
              <div className="px-5 py-4 flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-[15px] text-slate-500">연결된 보호자</p>
                  <p className="text-[20px] font-black text-slate-900">
                    {isSeniorFamilyConnected && authGuardianInfo.name
                      ? `${authGuardianInfo.name.replace(/\s*님$/, '')} 님`
                      : '연결된 보호자 없음'}
                  </p>
                </div>
                {isSeniorFamilyConnected && authGuardianInfo.name ? (
                  <span className="flex items-center gap-1.5 text-[15px] font-bold text-emerald-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    연결됨
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-[15px] font-bold text-slate-400">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    미연결
                  </span>
                )}
              </div>
              <p className="px-5 pb-4 text-[15px] text-slate-500 break-keep">
                {isSeniorFamilyConnected && authGuardianInfo.name
                  ? '보호자가 복약 시간과 병원 일정을 함께 챙기고 있어요.'
                  : '보호자에게 초대 코드를 전달하여 가족을 연결해 보세요.'}
              </p>
              {isSeniorFamilyConnected && authGuardianInfo.name ? (
                <Row
                  label="연결 해제"
                  muted
                  right={<span />}
                  onClick={() => setIsDisconnectModalOpen(true)}
                />
              ) : (
                <div className="px-5 py-3 border-t-2 border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-[14px] text-slate-500">어르신 연동 코드</p>
                    <p className="text-[18px] font-mono font-black text-slate-900 tracking-wider">
                      {seniorPairCode.slice(0, 3)} {seniorPairCode.slice(3)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRegenerateSeniorCode}
                      className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-[14px] font-bold"
                    >
                      재발급
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySeniorCode}
                      className="px-3 py-2 rounded-xl bg-emerald-500 text-white font-bold text-[14px] hover:bg-emerald-600"
                    >
                      {isCodeCopied ? '복사됨' : '코드 복사'}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="px-5 py-4 flex items-center justify-between border-b-2 border-slate-100">
                <p className="text-[20px] font-black text-slate-900">
                  {seniors.length > 0 ? `${seniors.length}명 등록됨` : '등록된 어르신 없음'}
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddSeniorModal}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 text-white font-bold text-[15px] flex items-center gap-1 hover:bg-emerald-600 transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>추가</span>
                </button>
              </div>

              {seniors.length > 0 ? (
                seniors.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex items-center justify-between border-t-2 border-slate-100 first:border-t-0"
                  >
                    <div>
                      <p className="text-[18px] font-bold text-slate-900">
                        {formatSeniorDisplayName(item.name)}
                      </p>
                      <p className="text-[14px] text-slate-500">{item.phone || '연락처 없음'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSeniorToDisconnect(item)}
                      className="text-[14px] font-bold text-slate-400 hover:text-rose-600 transition"
                    >
                      연결 해제
                    </button>
                  </div>
                ))
              ) : (
                <p className="p-5 text-center text-[15px] text-slate-400">
                  아직 등록된 어르신이 없습니다. 상단 추가 버튼을 눌러 연동해 주세요.
                </p>
              )}
            </>
          )}
        </Section>

        {/* ============================================================== */}
        {/* 3. 글자 크기 섹션 (settings-preview.html 기준 / 로컬 미리보기만 크기 변경) */}
        {/* ============================================================== */}
        <Section title="글자 크기">
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 rounded-2xl">
              {(
                [
                  { key: 'NORMAL' as FontSizeOption, label: '보통', size: 'text-[17px]' },
                  { key: 'LARGE' as FontSizeOption, label: '크게', size: 'text-[19px]' },
                  { key: 'XLARGE' as FontSizeOption, label: '아주 크게', size: 'text-[21px]' },
                ] as const
              ).map((opt) => {
                const selected = fontSize === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setFontSize(opt.key);
                      updateSettings({ fontSize: opt.key });
                    }}
                    className={`h-14 rounded-xl ${opt.size} transition-colors ${
                      selected ? 'bg-white text-slate-900 font-black shadow-sm' : 'text-slate-500 font-bold'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <div className="px-4 py-4 rounded-2xl bg-slate-50">
              <p className="text-[14px] text-slate-400 mb-1">미리보기</p>
              <p
                className={`${
                  fontSize === 'XLARGE'
                    ? 'text-[24px]'
                    : fontSize === 'LARGE'
                    ? 'text-[21px]'
                    : 'text-[18px]'
                } font-bold text-slate-900 break-keep`}
              >
                아침 8시 30분 혈압약 드실 시간이에요
              </p>
            </div>
          </div>
        </Section>

        {/* ============================================================== */}
        {/* 4. 알림 목소리 섹션 */}
        {/* ============================================================== */}
        <Section title="알림 목소리">
          {VOICE_OPTIONS.map((v) => {
            const selected = voiceType === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setVoiceType(v.id);
                  localStorage.setItem('dajeong_voice_type', v.id);
                  localStorage.setItem('dajeong_voice_character', v.id);
                  showToast(`${v.name}로 설정되었습니다. 👧`);
                }}
                className="w-full min-h-[72px] flex items-center gap-4 px-5 py-4 text-left border-t-2 border-slate-100 first:border-t-0 active:bg-slate-50 transition"
              >
                <span className="w-12 h-12 shrink-0 rounded-full bg-slate-100 flex items-center justify-center text-[26px]">
                  {v.emoji}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[18px] font-bold text-slate-900 break-keep">{v.name}</span>
                  <span className="block mt-0.5 text-[15px] text-slate-500 break-keep">{v.sub}</span>
                </span>
                {selected ? (
                  <span className="w-7 h-7 shrink-0 rounded-full bg-emerald-500 flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </span>
                ) : (
                  <span className="w-7 h-7 shrink-0 rounded-full border-2 border-slate-300" />
                )}
              </button>
            );
          })}
          <div className="p-5 border-t-2 border-slate-100">
            <button
              type="button"
              onClick={() => handleToggleVoice(voiceType)}
              className={`w-full h-14 rounded-2xl border-2 border-emerald-500 text-[18px] font-bold flex items-center justify-center gap-2 transition active:scale-[0.98] ${
                isPlayingVoice
                  ? 'bg-emerald-500 text-white animate-pulse'
                  : 'bg-white text-emerald-600 hover:bg-emerald-50'
              }`}
            >
              {isPlayingVoice ? (
                <span>■ 목소리 재생 중 (터치 시 멈춤)</span>
              ) : (
                <>
                  <span aria-hidden="true">▶</span> 미리 들어보기
                </>
              )}
            </button>
          </div>
        </Section>

        {/* ============================================================== */}
        {/* 5. 자주 묻는 질문 (FAQ) */}
        {/* ============================================================== */}
        <Section title="자주 묻는 질문">
          {faqList.map((f, i) => {
            const open = openFaqIdx === i;
            return (
              <div key={f.q} className="border-t-2 border-slate-100 first:border-t-0">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(open ? null : i)}
                  className="w-full min-h-[64px] flex items-center gap-3 px-5 py-4 text-left active:bg-slate-50 transition"
                >
                  <span className="flex-1 text-[18px] font-bold text-slate-900 break-keep">{f.q}</span>
                  <ChevronDown
                    className={`w-6 h-6 shrink-0 text-slate-400 transition-transform duration-200 ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <p className="px-5 pb-5 -mt-1 text-[16px] leading-relaxed text-slate-600 break-keep">
                    {f.a}
                  </p>
                )}
              </div>
            );
          })}
        </Section>

        {/* ============================================================== */}
        {/* 6. 고객 지원 */}
        {/* ============================================================== */}
        <Section title="고객 지원">
          <Row
            label="고객센터 문의하기"
            sub="help@dajeongi.kr"
            onClick={handleContactClick}
          />
          <Row
            label="가족에게 앱 추천하기"
            sub="카카오톡이나 링크로 보내요"
            onClick={handleShareApp}
          />
          <Row
            label="서비스 이용약관"
            onClick={handleOpenTerms}
          />
          <Row
            label="개인정보 처리방침"
            onClick={handleOpenPrivacy}
          />
        </Section>

        {/* 보안 안내 텍스트 */}
        <p className="flex items-start gap-2 px-2 text-[15px] text-slate-500 break-keep">
          <ShieldCheck className="w-5 h-5 mt-0.5 shrink-0 text-slate-400" />
          어르신의 처방전과 병원 정보는 안전하게 암호화되어 보호돼요.
        </p>

        {/* ============================================================== */}
        {/* 7. 계정 관리 */}
        {/* ============================================================== */}
        <Section title="계정">
          <Row
            label="로그아웃"
            right={<span />}
            onClick={() => setIsLogoutModalOpen(true)}
          />
          <Row
            label="회원 탈퇴"
            muted
            right={<span />}
            onClick={() => setIsWithdrawModalOpen(true)}
          />
        </Section>

        {/* 버전 표시 */}
        <p className="text-center text-[14px] text-slate-400">다정이 v1.2.0</p>
      </main>

      {/* ============================================================== */}
      {/* 8. 프로필 정보 수정 모달 */}
      {/* ============================================================== */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
              <h2 className="text-[20px] font-black text-slate-900 flex items-center gap-2">
                <span>✏️</span> 계정 정보 수정
              </h2>
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 transition"
                aria-label="닫기"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* 다정이 로그인 방식 안내 박스 */}
            <div className="p-3 sm:p-3.5 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 rounded-2xl flex items-start gap-2.5">
              <span className="text-base leading-none shrink-0 mt-0.5">🔑</span>
              <p className="text-[13px] font-bold text-orange-950 leading-relaxed">
                다정이 로그인 방식: 휴대폰 번호 + 생년월일로 자동 로그인 됩니다.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* 이름 입력 */}
              <div>
                <label className="block text-[15px] font-bold text-slate-700 mb-1.5">성함 (이름)</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="성함을 입력해 주세요"
                  className={`w-full h-14 px-4 rounded-2xl border-2 text-[17px] font-bold transition focus:outline-none ${
                    nameError ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 focus:border-orange-500'
                  }`}
                />
                {nameError && <p className="mt-1 text-[13px] font-bold text-rose-500">{nameError}</p>}
              </div>

              {/* 휴대폰 번호 입력 */}
              <div>
                <label className="block text-[15px] font-bold text-slate-700 mb-1.5">휴대폰 번호</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(formatPhoneNumber(e.target.value))}
                  placeholder="010-0000-0000"
                  maxLength={13}
                  className={`w-full h-14 px-4 rounded-2xl border-2 text-[17px] font-bold transition focus:outline-none ${
                    phoneError ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 focus:border-orange-500'
                  }`}
                />
                {phoneError && <p className="mt-1 text-[13px] font-bold text-rose-500">{phoneError}</p>}
              </div>

              {/* 생년월일 입력 및 양력/음력 토글 (모바일 짤림 방지: 라벨 우측 컴팩트 토글 배치 및 인풋 100% 폭) */}
              <div>
                <div className="flex items-center justify-between mb-1.5 gap-1.5">
                  <label className="text-[14px] sm:text-[15px] font-bold text-slate-700">
                    생년월일 <span className="text-slate-400 font-normal text-xs">(YYYY-MM-DD)</span>
                  </label>
                  {role === 'SENIOR' && (
                    <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditCalendarType('SOLAR')}
                        className={`px-3 py-1 rounded-lg text-[13px] font-bold transition whitespace-nowrap ${
                          editCalendarType === 'SOLAR'
                            ? 'bg-white text-orange-600 shadow-xs font-black'
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        양력
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditCalendarType('LUNAR')}
                        className={`px-3 py-1 rounded-lg text-[13px] font-bold transition whitespace-nowrap ${
                          editCalendarType === 'LUNAR'
                            ? 'bg-white text-orange-600 shadow-xs font-black'
                            : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        음력
                      </button>
                    </div>
                  )}
                </div>
                <input
                  type="text"
                  value={editBirthDate}
                  onChange={(e) => setEditBirthDate(formatBirthDate(e.target.value))}
                  placeholder="YYYY-MM-DD (예: 1954-01-01)"
                  maxLength={10}
                  className={`w-full h-14 px-4 rounded-2xl border-2 text-[17px] font-bold transition focus:outline-none ${
                    birthDateError ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 focus:border-orange-500'
                  }`}
                />
                {birthDateError && (
                  <p className="mt-1 text-[13px] font-bold text-rose-500">{birthDateError}</p>
                )}
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="flex-1 h-14 rounded-2xl bg-slate-100 text-slate-700 font-bold text-[17px] hover:bg-slate-200 transition"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={!isProfileFormValid}
                  className={`flex-1 h-14 rounded-2xl font-bold text-[17px] text-white transition ${
                    isProfileFormValid
                      ? 'bg-[#FF8A3D] hover:bg-[#ff7a24] shadow-md shadow-orange-500/20'
                      : 'bg-slate-300 cursor-not-allowed'
                  }`}
                >
                  수정 완료
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 9. 보호자 모드: 어르신 추가 등록 모달 */}
      {/* ============================================================== */}
      {isAddSeniorModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b-2 border-slate-100 pb-4">
              <h2 className="text-[20px] font-black text-slate-900">어르신 추가 등록</h2>
              <button
                onClick={handleCloseAddSeniorModal}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleAddSeniorSubmit} className="space-y-4">
              <div>
                <label className="block text-[15px] font-bold text-slate-700 mb-1.5">어르신 성함</label>
                <input
                  type="text"
                  value={newSeniorName}
                  onChange={(e) => setNewSeniorName(e.target.value)}
                  onBlur={() => setNameTouched(true)}
                  placeholder="예: 홍길동"
                  className="w-full h-14 px-4 rounded-2xl border-2 border-slate-200 focus:border-emerald-500 text-[17px] font-bold focus:outline-none"
                />
                {nameTouched && !isSeniorNameValid && (
                  <p className="mt-1 text-[13px] font-bold text-rose-500">성함을 1자 이상 입력해 주세요.</p>
                )}
              </div>

              <div>
                <label className="block text-[15px] font-bold text-slate-700 mb-1.5">어르신 연락처</label>
                <input
                  type="tel"
                  value={newSeniorPhone}
                  onChange={(e) => setNewSeniorPhone(formatPhoneNumber(e.target.value))}
                  onBlur={() => setPhoneTouched(true)}
                  placeholder="010-0000-0000"
                  maxLength={13}
                  className="w-full h-14 px-4 rounded-2xl border-2 border-slate-200 focus:border-emerald-500 text-[17px] font-bold focus:outline-none"
                />
                {phoneTouched && seniorPhoneError && (
                  <p className="mt-1 text-[13px] font-bold text-rose-500">{seniorPhoneError}</p>
                )}
              </div>

              <div>
                <label className="block text-[15px] font-bold text-slate-700 mb-1.5">초대 코드 (6자리)</label>
                <input
                  type="text"
                  value={newSeniorCode}
                  onChange={(e) => setNewSeniorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onBlur={() => setCodeTouched(true)}
                  placeholder="어르신 화면에 표시된 6자리 숫자"
                  maxLength={6}
                  className="w-full h-14 px-4 rounded-2xl border-2 border-slate-200 focus:border-emerald-500 text-[18px] font-mono font-bold tracking-widest focus:outline-none text-center"
                />
                {codeTouched && seniorCodeError && (
                  <p className="mt-1 text-[13px] font-bold text-rose-500">{seniorCodeError}</p>
                )}
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={handleCloseAddSeniorModal}
                  className="flex-1 h-14 rounded-2xl bg-slate-100 text-slate-700 font-bold text-[17px] hover:bg-slate-200 transition"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={!isAddSeniorFormValid}
                  className={`flex-1 h-14 rounded-2xl font-bold text-[17px] text-white transition ${
                    isAddSeniorFormValid
                      ? 'bg-emerald-500 hover:bg-emerald-600'
                      : 'bg-slate-300 cursor-not-allowed'
                  }`}
                >
                  등록하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 10. 시니어 모드: 가족 연결 끊기 확인 모달 */}
      {/* ============================================================== */}
      {isDisconnectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200 text-center">
            <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-[20px] font-black text-slate-900">가족 연결을 해제할까요?</h3>
              <p className="mt-1 text-[15px] text-slate-500 break-keep">
                연결을 해제하면 보호자가 어르신의 복약 및 병원 일정을 함께 확인할 수 없게 돼요.
              </p>
            </div>
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setIsDisconnectModalOpen(false)}
                className="flex-1 h-14 rounded-2xl bg-slate-100 text-slate-700 font-bold text-[17px] hover:bg-slate-200 transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnectSeniorFamily}
                className="flex-1 h-14 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-[17px] transition"
              >
                해제하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 11. 보호자 모드: 어르신 연결 해제 확인 모달 */}
      {/* ============================================================== */}
      {seniorToDisconnect && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200 text-center">
            <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <UserX className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-[20px] font-black text-slate-900">
                {formatSeniorDisplayName(seniorToDisconnect.name)} 연결 해제
              </h3>
              <p className="mt-1 text-[15px] text-slate-500 break-keep">
                어르신과의 연결을 해제하시겠습니까? 해제 시 복약 정보 조회가 중단됩니다.
              </p>
            </div>
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setSeniorToDisconnect(null)}
                className="flex-1 h-14 rounded-2xl bg-slate-100 text-slate-700 font-bold text-[17px] hover:bg-slate-200 transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmDisconnectChildSenior}
                className="flex-1 h-14 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-[17px] transition"
              >
                해제하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 12. 로그아웃 확인 모달 */}
      {/* ============================================================== */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200 text-center">
            <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
              <LogOut className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-[20px] font-black text-slate-900">로그아웃 하시겠습니까?</h3>
              <p className="mt-1 text-[15px] text-slate-500 break-keep">
                언제든지 휴대폰 번호로 다시 로그인하실 수 있습니다.
              </p>
            </div>
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="flex-1 h-14 rounded-2xl bg-slate-100 text-slate-700 font-bold text-[17px] hover:bg-slate-200 transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[17px] transition"
              >
                로그아웃
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 13. 회원탈퇴 확인 모달 */}
      {/* ============================================================== */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200 text-center">
            <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <UserX className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-[20px] font-black text-slate-900">정말 탈퇴하시겠습니까?</h3>
              <p className="mt-1 text-[15px] text-slate-500 break-keep">
                탈퇴 시 등록된 모든 복약 기록과 병원 일정 데이터가 안전하게 삭제되며 복구할 수 없습니다.
              </p>
            </div>
            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setIsWithdrawModalOpen(false)}
                className="flex-1 h-14 rounded-2xl bg-slate-100 text-slate-700 font-bold text-[17px] hover:bg-slate-200 transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleWithdraw}
                className="flex-1 h-14 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-[17px] transition"
              >
                탈퇴하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 14. 하단 플로팅 토스트 메시지 알림 바 */}
      {/* ============================================================== */}
      {toastMessage && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-5 py-3.5 bg-slate-900/95 text-white text-[15px] font-bold rounded-2xl shadow-xl backdrop-blur-xs flex items-center gap-2 max-w-[90vw] animate-in fade-in slide-in-from-bottom-4 duration-200">
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default Settings;
