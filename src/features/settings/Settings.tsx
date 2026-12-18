import React, { useState, useEffect, useRef } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { FontSizeOption, UserRole, CalendarType } from '../../types';
import {
  Settings as SettingsIcon,
  User,
  Phone,
  Calendar,
  KeyRound,
  Users,
  RefreshCw,
  Copy,
  Check,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Mail,
  Share2,
  FileText,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Sparkles,
  Edit3,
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
    sub: '애교 있고 또박또박 챙겨주는 손녀 목소리',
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
    sub: '밝고 힘차게 약 먹을 시간임을 알려주는 손자 목소리',
    emoji: '👦',
    badge: '활기참',
    pitch: 1.2,
    rate: 1.0,
    speechText: '할아버지! 오늘 씩씩하게 약 드실 시간이에요! 제가 응원할게요!',
    audioSrc: '/audio/grandson.mp3',
  },
  {
    id: 'DEFAULT',
    name: '기본 다정 목소리',
    sub: '편안하고 명확하게 전달되는 표준 안내 음성',
    emoji: '👩',
    badge: '표준',
    pitch: 1.0,
    rate: 0.9,
    speechText: '안녕하세요. 다정이 복약 시간입니다. 처방받으신 약을 복용해 주세요.',
    audioSrc: '/audio/default_voice.mp3',
  },
];

interface RegisteredSeniorItem {
  id: string;
  name: string;
  relation: string;
  phone: string;
  code: string;
}

export const formatSeniorDisplayName = (rawName: string): string => {
  if (!rawName) return '';
  const clean = rawName.replace(/(님|어르신)$/, '').trim();
  return `${clean}님`;
};

export const SETTINGS_ROUTE = 'settings';

export interface SettingsProps {
  onGoBack?: () => void;
  currentRole?: UserRole;
  onRoleChange?: (role: UserRole) => void;
  onNavigateTab?: (tab: string) => void;
  onLogout?: () => void;
  onWithdraw?: () => void;
}

export const Settings: React.FC<SettingsProps> = ({
  onGoBack,
  currentRole,
  onRoleChange,
  onNavigateTab: _onNavigateTab,
  onLogout,
  onWithdraw,
}) => {
  const {
    role: storeRole,
    setRole: setStoreRole,
    senior,
    seniors,
    connectSeniorByPairCode,
    removeSenior,
    settings,
    updateSettings,
    updateSeniorProfile,
    resetToDefault,
  } = useDajeongStore();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const role = currentRole || storeRole;
  const setRole = (newRole: UserRole) => {
    setStoreRole(newRole);
    if (onRoleChange) {
      onRoleChange(newRole);
    }
  };

  // 보호자 회원 로그인 정보
  const [authGuardianInfo] = useState<{ name: string; phone: string; birthDate: string }>(() => {
    if (typeof window === 'undefined') return { name: '김자녀', phone: '010-8765-4321', birthDate: '1981-05-12' };
    try {
      const sessionStr = localStorage.getItem('dajeong_auth_session');
      if (sessionStr) {
        const session = JSON.parse(sessionStr);
        if (session.role === 'GUARDIAN' && session.name) {
          return {
            name: session.name,
            phone: session.phone || '010-8765-4321',
            birthDate: session.birthDate || '1981-05-12',
          };
        }
      }
      const userStr = localStorage.getItem('user_info');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user.role === 'GUARDIAN' && user.name) {
          return {
            name: user.name,
            phone: user.phone || '010-8765-4321',
            birthDate: user.birthDate || '1981-05-12',
          };
        }
      }
    } catch {}
    return { name: senior.guardianName || '김자녀', phone: '010-8765-4321', birthDate: '1981-05-12' };
  });

  // 토스트 메시지 상태
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 1. 프로필 정보 수정 모달 상태 및 폼 상태 (조할매 어르신 기본값)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [profileName, setProfileName] = useState<string>(() => {
    return senior.name && senior.name !== '박길순 어르신' ? senior.name : '조할매';
  });
  const [profilePhone, setProfilePhone] = useState<string>(() => {
    return senior.emergencyPhone || senior.phone || '010-8765-4321';
  });
  const [profileBirthDate, setProfileBirthDate] = useState<string>(() => {
    return senior.birthDate || '1954-10-25';
  });
  const [profileCalendarType, setProfileCalendarType] = useState<CalendarType>(() => {
    return senior.calendarType || 'LUNAR';
  });

  // 모달 내부 편집용 임시 상태
  const [editName, setEditName] = useState<string>(profileName);
  const [editPhone, setEditPhone] = useState<string>(profilePhone);
  const [editBirthDate, setEditBirthDate] = useState<string>(profileBirthDate);
  const [editCalendarType, setEditCalendarType] = useState<CalendarType>(profileCalendarType);

  useEffect(() => {
    if (senior.name && senior.name !== '박길순 어르신') {
      setProfileName(senior.name);
    }
    if (senior.emergencyPhone || senior.phone) {
      setProfilePhone(senior.emergencyPhone || senior.phone || '010-8765-4321');
    }
    if (senior.birthDate) {
      setProfileBirthDate(senior.birthDate);
    }
    if (senior.calendarType) {
      setProfileCalendarType(senior.calendarType);
    }
  }, [senior]);

  // 2. 가족 연결 현황 상태 (N:1 비대칭 정책)
  // ① 시니어 모드용: 1:1 단일 매핑 상태 (연결 완료 vs 미연결)
  const [isSeniorFamilyConnected, setIsSeniorFamilyConnected] = useState<boolean>(true);
  const [isDisconnectModalOpen, setIsDisconnectModalOpen] = useState<boolean>(false);
  const [seniorPairCode, setSeniorPairCode] = useState<string>(senior.pairCode || '593124');
  const [isCodeCopied, setIsCodeCopied] = useState<boolean>(false);

  // ② 보호자(자녀) 모드용: 1:10 다중 매핑 상태 (최대 10명 어르신 등록 - dajeongStore.seniors 연동)
  const [seniorToDisconnect, setSeniorToDisconnect] = useState<RegisteredSeniorItem | null>(null);

  // 보호자 모드: 부모님 추가 등록 모달 상태
  const [isAddSeniorModalOpen, setIsAddSeniorModalOpen] = useState<boolean>(false);
  const [newSeniorCode, setNewSeniorCode] = useState<string>('');
  const [newSeniorName, setNewSeniorName] = useState<string>('');
  const [newSeniorPhone, setNewSeniorPhone] = useState<string>('');
  const [phoneTouched, setPhoneTouched] = useState<boolean>(false);
  const [codeTouched, setCodeTouched] = useState<boolean>(false);
  const [nameTouched, setNameTouched] = useState<boolean>(false);

  // 3. 시스템 설정 상태 (글자 크기 & 알림 목소리 캐릭터 완전 독립 분리)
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

  // 안드로이드 OS 기준 글로벌 글자 스케일링 동적 반영 (1.0x / 1.15x / 1.3x)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const scale = fontSize === 'XLARGE' ? 1.3 : fontSize === 'LARGE' ? 1.15 : 1.0;
    const rootFontSize = `${16 * scale}px`;
    document.documentElement.style.fontSize = rootFontSize;
    document.documentElement.style.setProperty('--font-scale', String(scale));

    return () => {
      document.documentElement.style.fontSize = '16px';
      document.documentElement.style.setProperty('--font-scale', '1');
    };
  }, [fontSize]);

  // 4. FAQ 아코디언 상태
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // 토스트 메시지 헬퍼
  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 2800);
  };

  // 모달 열릴 때 현재 상태로 초기화
  const handleOpenProfileModal = () => {
    setEditName(profileName);
    setEditPhone(profilePhone);
    setEditBirthDate(profileBirthDate);
    setEditCalendarType(profileCalendarType);
    setIsProfileModalOpen(true);
  };

  // 생년월일 자동 하이픈(-) 포맷터 (YYYY-MM-DD)
  const formatBirthDate = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 4) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
    return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
  };

  // 휴대폰 번호 실시간 자동 하이픈(-) 포맷터 (010-XXXX-XXXX / 01X-XXX-XXXX)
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

  // 1) 이름 유효성 검사 (2자 이상 필수, 공백 제외)
  const validateName = (nameStr: string): string => {
    const trimmed = nameStr.trim();
    if (!trimmed) return '이름을 입력해 주세요.';
    if (trimmed.length < 2) return '이름을 2자 이상 입력해 주세요.';
    return '';
  };

  // 2) 휴대폰 번호 유효성 검사 (앞자리 010, 011, 016, 017, 018, 019 필수 & 자리수 완성 체크)
  const validatePhone = (phoneStr: string): string => {
    const digits = phoneStr.replace(/\D/g, '');
    if (!digits) return '휴대폰 번호를 입력해 주세요.';

    const validPrefixes = ['010', '011', '016', '017', '018', '019'];
    const prefix = digits.slice(0, 3);
    const hasValidPrefix = validPrefixes.includes(prefix);

    // 01X 유효 앞자리가 아닌 경우
    if (!hasValidPrefix) {
      return '올바른 휴대폰 번호를 입력해 주세요. (010, 011 등으로 시작)';
    }

    // 자리수 완성 체크: 010은 11자리 필수, 011~019는 10자리 또는 11자리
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

  // 3) 생년월일 유효성 검사 (8자리 완성 필수, 2026년 이하 연도, 월 01~12, 일 01~31)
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

  // 프로필 수정 저장 핸들러
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isProfileFormValid) {
      return;
    }
    const cleanName = editName.trim();
    setProfileName(cleanName);
    setProfilePhone(editPhone);
    setProfileBirthDate(editBirthDate);
    setProfileCalendarType(editCalendarType);
    updateSeniorProfile({
      name: cleanName,
      emergencyPhone: editPhone,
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
          name: cleanName,
          phone: editPhone,
          birthDate: editBirthDate,
          calendarType: editCalendarType,
        })
      );
    } catch {}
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

  // 시니어 모드: 가족 연결 끊기 확정 핸들러 (2차 확인 모달에서 '네' 클릭 시)
  const handleConfirmDisconnectSeniorFamily = () => {
    setIsDisconnectModalOpen(false);
    setIsSeniorFamilyConnected(false);
    showToast('보호자와의 가족 연결이 해제되었습니다.');
  };

  // 보호자 모드: 어르신 연결 해제 확정 핸들러 (2차 확인 모달에서 '네' 클릭 시)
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

  // 보호자 모드: 부모님 추가 등록 모달 제출 핸들러
  const handleAddSeniorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAddSeniorFormValid) {
      return;
    }
    if (seniors.length >= 10) {
      showToast('최대 등록 인원(10명)에 도달했습니다.');
      return;
    }
    const nameTrimmed = newSeniorName.trim();
    const displayName = formatSeniorDisplayName(nameTrimmed);
    const res = connectSeniorByPairCode(newSeniorCode.trim(), displayName);
    if (!res.success) {
      showToast(res.message);
      return;
    }
    setIsAddSeniorModalOpen(false);
    resetAddSeniorForm();
    showToast(`${displayName}이 성공적으로 등록되었습니다. 🧡`);
  };

  // 글자 크기 변경 핸들러
  const handleFontSizeChange = (size: FontSizeOption) => {
    setFontSize(size);
    updateSettings({ fontSize: size });
    const sizeName = size === 'NORMAL' ? '보통' : size === 'LARGE' ? '크게' : '아주 크게';
    showToast(`글자 크기가 '${sizeName}' 변경되었습니다. 🧡`);
  };

  // HTML5 Audio 기반 캐릭터별 고품질 음원 재생
  const playVoice = (charId: VoiceCharacter) => {
    stopVoice();

    const option = VOICE_OPTIONS.find((v) => v.id === charId);
    if (!option) return;

    try {
      const audio = new Audio(option.audioSrc);
      audioRef.current = audio;

      audio.onplay = () => setIsPlayingVoice(true);
      audio.onended = () => {
        setIsPlayingVoice(false);
        audioRef.current = null;
      };
      audio.onerror = () => {
        console.warn('Audio playback failed, falling back to Web Speech API:', option.audioSrc);
        setIsPlayingVoice(false);
        audioRef.current = null;
        speakVoiceFallback(charId);
      };

      setIsPlayingVoice(true);
      audio.play().catch((err) => {
        console.error('Audio play error:', err);
        setIsPlayingVoice(false);
        audioRef.current = null;
      });
    } catch (e) {
      console.error('HTML5 Audio init error:', e);
      setIsPlayingVoice(false);
      audioRef.current = null;
    }
  };

  // Web Speech API (TTS) Fallback 재생
  const speakVoiceFallback = (charId: VoiceCharacter) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    try {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const option = VOICE_OPTIONS.find((v) => v.id === charId);
      if (!option) return;

      const utterance = new SpeechSynthesisUtterance(option.speechText);
      utterance.lang = 'ko-KR';
      utterance.pitch = option.pitch;
      utterance.rate = option.rate;

      const voices = window.speechSynthesis.getVoices();
      const koVoice = voices.find((v) => v.lang.startsWith('ko') || v.lang.includes('KR'));
      if (koVoice) {
        utterance.voice = koVoice;
      }

      setIsPlayingVoice(true);
      utterance.onstart = () => setIsPlayingVoice(true);
      utterance.onend = () => setIsPlayingVoice(false);
      utterance.onerror = () => setIsPlayingVoice(false);

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.error('TTS speech fallback error:', e);
      setIsPlayingVoice(false);
    }
  };

  // 캐릭터별 음원/TTS 즉시 정지
  const stopVoice = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingVoice(false);
  };

  // 음성 재생/정지 단일 토글 핸들러
  const handleToggleVoice = (charId: VoiceCharacter) => {
    if (isPlayingVoice) {
      stopVoice();
    } else {
      playVoice(charId);
    }
  };

  // 캐릭터 음성 선택 및 변경 핸들러 (글자 크기 state와 완전 격리, 자동 재생 완전 배제)
  const handleSelectVoiceCharacter = (charId: VoiceCharacter) => {
    // 혹시 이전 음성이 재생 중이었다면 즉시 정지 및 상태 리셋
    stopVoice();
    setVoiceType(charId);
    localStorage.setItem('dajeong_voice_type', charId);
    localStorage.setItem('dajeong_voice_character', charId);
    localStorage.setItem('dajeong_selected_voice', charId);
    localStorage.setItem('dajeong_sound_mode', 'TTS');
    window.dispatchEvent(new Event('dajeong_voice_changed'));
    const selected = VOICE_OPTIONS.find((v) => v.id === charId);
    if (selected) {
      showToast(`'${selected.name}'로 변경되었습니다. 🧡`);
    }
  };

  // 문의하기 원클릭 복사
  const handleContactClick = () => {
    const email = 'help@dajeongi.kr';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(email);
    }
    showToast('다정이 고객센터 메일주소(help@dajeongi.kr)가 클립보드에 복사되었습니다. 🧡');
  };

  // 앱 추천하기
  const handleShareApp = async () => {
    const shareData = {
      title: '다정이 - 시니어 안심 복약 & 병원 일정 케어',
      text: '부모님의 복약 시간과 병원 일정을 다정하게 챙겨드리는 모바일 케어 앱 다정이를 사용해보세요! 🧡',
      url: window.location.origin || 'https://dajeongi.kr',
    };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(shareData);
        showToast('다정이 추천 메시지가 공유되었습니다. 🧡');
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== 'AbortError') {
          copyShareFallback();
        }
      }
    } else {
      copyShareFallback();
    }
  };

  const copyShareFallback = () => {
    const text = '부모님의 복약과 병원 일정을 챙겨드리는 다정이 앱을 추천합니다! 🧡 https://dajeongi.kr';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
    showToast('다정이 추천 링크가 클립보드에 복사되었습니다. 소중한 가족에게 전해보세요! 🧡');
  };

  // 이용약관 Notion 문서 열기
  const handleOpenTerms = () => {
    window.open('https://app.notion.com/p/4390daa1141b80d1a53fe3989eb6bac1?source=copy_link', '_blank', 'noopener,noreferrer');
  };

  // 개인정보 처리 방침 Notion 문서 열기
  const handleOpenPrivacy = () => {
    window.open('https://app.notion.com/p/4390daa1141b80c2bbdec9fd269ebf82?source=copy_link', '_blank', 'noopener,noreferrer');
  };

  // FAQ 문답 리스트
  const faqList = [
    {
      q: '비밀번호를 잊어버렸는데 어떻게 로그인하나요?',
      a: '다정이는 어르신들의 기억 부담을 덜어드리기 위해 비밀번호가 없는 무암호(Passwordless) 방식으로 운영됩니다. 가입하신 휴대폰 번호와 생년월일만 입력하시면 본인 확인 후 바로 안전하게 로그인하실 수 있어요. 🧡',
    },
    {
      q: '가족 연동 코드는 어떻게 등록하고 확인하나요?',
      a: '보호자(자녀) 스마트폰의 [가족 연결] 메뉴에서 어르신 화면의 6자리 연동 코드를 입력하시면 1초 만에 연결됩니다. 자녀는 최대 5명의 어르신을 등록하여 온 가족이 함께 케어할 수 있습니다.',
    },
    {
      q: '복약 알림 소리가 잘 안 들릴 때는 어떻게 하나요?',
      a: '시스템 설정에서 [다정음성(TTS) 읽어주기]를 선택하시면 어르신 가청 주파수에 맞춘 선명하고 또박또박한 한국어 음성으로 정시에 복약 지침을 직접 읽어드립니다.',
    },
    {
      q: '채혈 검사 전날 금식 알림도 미리 알려주나요?',
      a: '네! 병원 진료 일정에 금식 지침이 등록되어 있으면 진료 전날 저녁과 당일 아침에 큰 글씨와 경고 카드로 물 포함 금식 지침을 다정하게 안내해 드립니다.',
    },
  ];

  // 생년월일로부터 나이 계산
  const calculateAge = (bDate: string) => {
    const year = parseInt(bDate.split('-')[0], 10);
    if (isNaN(year)) return 72;
    return new Date().getFullYear() - year + 1;
  };

  const fontScale = fontSize === 'XLARGE' ? 1.3 : fontSize === 'LARGE' ? 1.15 : 1.0;

  return (
    <div
      style={{
        '--font-scale': fontScale,
      } as React.CSSProperties}
      className="w-full pb-28 text-slate-800 transition-all duration-200 relative"
    >
      {/* 0. 상단 네비게이션 헤더 [표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4] */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          {onGoBack && (
            <button
              onClick={onGoBack}
              className="p-1.5 -ml-1.5 rounded-xl hover:bg-slate-100 text-slate-700 transition active:scale-95"
              aria-label="이전 화면으로 돌아가기"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div className="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-sm shadow-orange-500/30 flex-shrink-0">
            <SettingsIcon className="w-5 h-5 stroke-[2.4]" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">설정</h1>
            <p className="text-xs font-bold text-orange-600">어르신 안심 케어 환경설정</p>
          </div>
        </div>

        {/* 상단 역할 전환 스위치 */}
        <button
          onClick={() => {
            const nextRole = role === 'SENIOR' ? 'GUARDIAN' : 'SENIOR';
            setRole(nextRole);
            showToast(`${nextRole === 'SENIOR' ? '어르신' : '보호자(자녀)'} 모드로 전환되었습니다. 🧡`);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-orange-200 bg-orange-50 text-orange-700 text-xs font-black hover:bg-orange-100 transition active:scale-95 shadow-xs flex-shrink-0"
          title="어르신 모드 / 보호자 모드 전환"
        >
          <Sparkles className="w-3.5 h-3.5 text-orange-500" />
          <span>{role === 'SENIOR' ? '어르신 모드' : '보호자 모드'}</span>
        </button>
      </header>

      {/* 카드형 본문 컨테이너 */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* ============================================================== */}
        {/* 1. 계정 정보 카드 (최상단 단독 카드 - 클릭 시 수정 모달 오픈) */}
        {/* ============================================================== */}
        <section
          onClick={handleOpenProfileModal}
          style={{ borderRadius: '12px' }}
          className="bg-white p-5 border border-slate-200/90 shadow-md shadow-orange-500/5 transition hover:border-orange-300 hover:shadow-lg hover:shadow-orange-500/10 cursor-pointer active:scale-[0.99] group"
          title="클릭하여 프로필 정보를 수정합니다"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div
                style={{ borderRadius: '12px' }}
                className="w-14 h-14 bg-gradient-to-tr from-orange-500 to-amber-400 text-white flex items-center justify-center font-black text-xl shadow-touch shadow-orange-500/30 flex-shrink-0 group-hover:scale-105 transition-transform"
              >
                <User className="w-7 h-7" />
              </div>
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-black text-slate-900 tracking-tight">
                    {role === 'SENIOR' ? `${profileName} 어르신` : `${authGuardianInfo.name} 보호자님`}
                  </span>
                  <span
                    style={{ borderRadius: '12px' }}
                    className="text-xs bg-orange-100 text-orange-800 font-extrabold px-2 py-0.5 whitespace-nowrap"
                  >
                    {role === 'SENIOR' ? '어르신 회원' : '보호자(자녀) 회원'}
                  </span>
                </div>
                <div className="flex flex-col text-xs text-slate-500 font-medium space-y-0.5">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span>{role === 'SENIOR' ? profilePhone : authGuardianInfo.phone}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span>
                      {role === 'SENIOR'
                        ? `${calculateAge(profileBirthDate)}세 (${profileCalendarType === 'LUNAR' ? '음력' : '양력'} ${profileBirthDate})`
                        : `${calculateAge(authGuardianInfo.birthDate)}세 (${authGuardianInfo.birthDate})`}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs font-bold text-orange-600 bg-orange-50 group-hover:bg-orange-500 group-hover:text-white px-2.5 py-1.5 rounded-xl border border-orange-200 transition flex-shrink-0">
              <Edit3 className="w-3.5 h-3.5" />
              <span>수정</span>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 2. 가족 연결 현황 카드 (N:1 비대칭 정책: 시니어 1명 / 자녀 최대 5명) */}
        {/* ============================================================== */}
        <section
          style={{ borderRadius: '12px' }}
          className="bg-white p-5 border border-slate-200/90 shadow-md shadow-orange-500/5 space-y-4 transition hover:shadow-lg hover:shadow-orange-500/10"
        >
          {/* ① 시니어(어르신) 모드 활성화 시: 1:1 단일 매핑 구조 */}
          {role === 'SENIOR' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-orange-500" />
                  <h2 className="text-sm font-black text-slate-900 tracking-tight">가족 연결 현황</h2>
                </div>

                {/* 시니어 모드 테스트용 미니 토글 스위치 */}
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <span className="text-[10px] font-bold text-slate-500 pl-1">테스트:</span>
                  <button
                    onClick={() => {
                      const next = !isSeniorFamilyConnected;
                      setIsSeniorFamilyConnected(next);
                      showToast(next ? '가족 연결 상태로 전환되었습니다. 🧡' : '가족 미연결 상태로 전환되었습니다.');
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition ${
                      isSeniorFamilyConnected
                        ? 'bg-emerald-500 text-white shadow-xs'
                        : 'bg-rose-500 text-white shadow-xs'
                    }`}
                  >
                    {isSeniorFamilyConnected ? '연결됨' : '미연결'}
                  </button>
                </div>
              </div>

              {/* 상태 A: 가족 연결 완료 */}
              {isSeniorFamilyConnected ? (
                <div className="space-y-2 animate-fade-in">
                  <div
                    style={{ borderRadius: '12px' }}
                    className="p-4 bg-orange-50/70 border border-orange-200/80 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-orange-950 flex items-center gap-1.5">
                        <span>🧡</span>
                        <span>담당 자녀와 연결되어 안심 케어 중</span>
                      </span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>

                    <p className="text-sm font-black text-slate-800">
                      연결된 보호자: <strong className="text-orange-600 text-base">김민수 님</strong>
                    </p>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                      보호자가 복약 시간과 병원 일정을 실시간으로 함께 챙겨드리고 있습니다.
                    </p>
                  </div>

                  {/* 실수 방지 3안: 대형 버튼 제거 및 눈에 잘 띄지 않는 연하고 작은 회색 글씨 마이너 텍스트 링크 */}
                  <div className="flex justify-end px-1">
                    <button
                      type="button"
                      onClick={() => setIsDisconnectModalOpen(true)}
                      className="text-xs text-slate-400 hover:text-slate-600 underline underline-offset-2 transition py-0.5"
                    >
                      [연결 해제]
                    </button>
                  </div>
                </div>
              ) : (
                /* 상태 B: 가족 미연결 */
                <div className="space-y-3.5 animate-fade-in">
                  <div
                    style={{ borderRadius: '12px' }}
                    className="p-4 bg-slate-50 border border-slate-200/90 space-y-2 text-center"
                  >
                    <div className="flex items-center justify-center gap-1 text-xs font-black text-rose-600">
                      <span>🚫</span>
                      <span>아직 연결된 자녀가 없어요</span>
                    </div>

                    <p className="text-xs text-slate-600 font-medium leading-relaxed">
                      자녀분의 스마트폰 다정이 앱에 아래 6자리 코드를 입력해 달라고 알려주세요!
                    </p>

                    {/* 큼직한 6자리 난수 코드 카드 */}
                    <div className="py-3 px-6 bg-white rounded-2xl border-2 border-orange-300 inline-block shadow-inner my-1">
                      <span className="text-3xl font-black text-orange-600 tracking-widest font-mono">
                        {seniorPairCode.slice(0, 3)} {seniorPairCode.slice(3)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={handleCopySeniorCode}
                        style={{ borderRadius: '12px' }}
                        className="py-2.5 px-3 bg-white border border-slate-300 text-slate-700 font-black text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 active:scale-95 transition"
                      >
                        {isCodeCopied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                        <span>{isCodeCopied ? '복사 완료' : '코드 복사'}</span>
                      </button>

                      <button
                        onClick={handleRegenerateSeniorCode}
                        style={{ borderRadius: '12px' }}
                        className="py-2.5 px-3 bg-orange-100/80 border border-orange-200 text-orange-800 font-black text-xs flex items-center justify-center gap-1.5 hover:bg-orange-200 active:scale-95 transition"
                      >
                        <RefreshCw className="w-4 h-4 text-orange-600" />
                        <span>코드 재생성</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ② 보호자(자녀) 모드 활성화 시: 1:5 다중 매핑 구조 */
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-orange-500" />
                  <h2 className="text-sm font-black text-slate-900 tracking-tight">
                    연동된 어르신 목록
                  </h2>
                </div>
                <span className="text-xs font-extrabold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                  {seniors.length}명
                </span>
              </div>

              {/* 등록된 시니어 리스트 */}
              <div className="space-y-2">
                {seniors.length === 0 ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-1">
                    <p className="text-xs font-bold text-slate-600">연동된 어르신이 없습니다.</p>
                    <p className="text-[11px] text-slate-400">아래 버튼을 눌러 어르신의 6자리 초대코드로 연결해 주세요.</p>
                  </div>
                ) : (
                  seniors.map((seniorItem) => (
                    <div
                      key={seniorItem.id}
                      style={{ borderRadius: '12px' }}
                      className="p-3.5 bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 hover:bg-orange-50/40 transition"
                    >
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <p className="text-xs font-black text-slate-900 break-keep">
                          {formatSeniorDisplayName(seniorItem.name)}
                          {seniorItem.age ? ` (${seniorItem.age}세)` : ''}
                        </p>
                        <p className="text-xs font-mono font-medium text-slate-500">
                          {seniorItem.emergencyPhone || seniorItem.phone || (seniorItem.pairCode ? `초대코드: ${seniorItem.pairCode}` : '')}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSeniorToDisconnect({
                            id: seniorItem.id,
                            name: seniorItem.name,
                            relation: '',
                            phone: seniorItem.emergencyPhone || seniorItem.phone || '',
                            code: seniorItem.pairCode || '',
                          })
                        }
                        className="text-xs text-slate-400 hover:text-slate-600 underline underline-offset-2 transition py-0.5 flex-shrink-0"
                      >
                        [연결 해제]
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* 하단 부모님 추가 등록 버튼 (최대 10명 제한) */}
              <div className="pt-1">
                {seniors.length < 10 ? (
                  <button
                    onClick={handleOpenAddSeniorModal}
                    style={{ borderRadius: '12px' }}
                    className="w-full py-3 px-4 bg-white border-2 border-dashed border-orange-400 text-orange-600 font-black text-xs flex items-center justify-center gap-2 hover:bg-orange-50 active:scale-[0.98] transition"
                  >
                    <UserPlus className="w-4 h-4 text-orange-500" />
                    <span>+ 부모님 추가 등록하기 (초대코드 입력)</span>
                  </button>
                ) : (
                  <div
                    style={{ borderRadius: '12px' }}
                    className="w-full py-3 px-4 bg-slate-100 border border-slate-200 text-slate-400 font-bold text-xs flex items-center justify-center gap-2 cursor-not-allowed text-center"
                  >
                    <AlertCircle className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <span>최대 등록 인원(10명)에 도달했습니다. 🧡</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* ============================================================== */}
        {/* 3. 시스템 설정 카드 (글자 크기 조절 & 알림 소리 100% 보존) */}
        {/* ============================================================== */}
        <section
          style={{ borderRadius: '12px' }}
          className="bg-white p-5 border border-slate-200/90 shadow-md shadow-orange-500/5 space-y-5 transition hover:shadow-lg hover:shadow-orange-500/10"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <SettingsIcon className="w-5 h-5 text-orange-500" />
              <h2 className="text-sm font-black text-slate-900 tracking-tight">시스템 설정</h2>
            </div>
            <span className="text-xs font-bold text-slate-400">시니어 친화 환경설정</span>
          </div>

          {/* (1) 글자 크기 조절 기능: 3단계 세그먼트 버튼 & 실시간 예시창 */}
          <div className="space-y-2.5">
            <div>
              <span className="text-xs font-black text-slate-800">
                글자 크기 조절
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              어르신의 시력에 맞춰 약 이름과 병원 일정 안내 글씨 크기를 조절합니다.
            </p>

            {/* [ 보통 | 크게 | 아주 크게 ] 3단계 세그먼트 */}
            <div
              style={{ borderRadius: '12px' }}
              className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 border border-slate-200"
            >
              <button
                onClick={() => handleFontSizeChange('NORMAL')}
                style={{ borderRadius: '12px' }}
                className={`py-3 text-xs font-extrabold transition active:scale-95 ${
                  fontSize === 'NORMAL'
                    ? 'bg-white text-orange-600 shadow-sm border border-orange-200 font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                보통
              </button>

              <button
                onClick={() => handleFontSizeChange('LARGE')}
                style={{ borderRadius: '12px' }}
                className={`py-3 text-sm font-extrabold transition active:scale-95 ${
                  fontSize === 'LARGE'
                    ? 'bg-orange-500 text-white shadow-sm font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                크게
              </button>

              <button
                onClick={() => handleFontSizeChange('XLARGE')}
                style={{ borderRadius: '12px' }}
                className={`py-3 text-base font-extrabold transition active:scale-95 ${
                  fontSize === 'XLARGE'
                    ? 'bg-orange-600 text-white shadow-md font-black ring-2 ring-orange-300'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                아주 크게
              </button>
            </div>

            {/* 실시간 글자 크기 미리보기 (좌측 정렬) */}
            <div
              style={{ borderRadius: '12px' }}
              className="p-3 bg-orange-50/40 border border-orange-100 text-left"
            >
              <span
                className={`font-black text-slate-800 transition-all block text-left ${
                  fontSize === 'NORMAL'
                    ? 'text-xs'
                    : fontSize === 'LARGE'
                    ? 'text-sm'
                    : 'text-base text-orange-700'
                }`}
              >
                아침 8시 30분 혈압약 드실 시간이에요 💊
              </span>
            </div>
          </div>

          {/* (2) 알림 소리 방식: 3대 캐릭터 음성 선택 & 실시간 TTS 미리듣기 */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <div>
              <span className="text-xs font-black text-slate-800">
                알림 소리 방식
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              일정을 읽어줄 다정하고 편안한 목소리를 골라주세요.
            </p>

            {/* 3대 캐릭터 라디오 카드 목록 */}
            <div className="space-y-2 pt-1">
              {VOICE_OPTIONS.map((opt) => {
                const isSelected = voiceType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectVoiceCharacter(opt.id)}
                    style={{ borderRadius: '12px' }}
                    className={`w-full p-3.5 text-left border-2 flex items-center justify-between transition-all active:scale-[0.99] ${
                      isSelected
                        ? 'border-[#FF8A3D] bg-orange-50/70 shadow-sm shadow-orange-500/10'
                        : 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-2 flex-1">
                      <div
                        style={{ borderRadius: '12px' }}
                        className={`w-11 h-11 flex items-center justify-center text-2xl flex-shrink-0 transition-transform ${
                          isSelected ? 'bg-orange-100/90 scale-105' : 'bg-slate-100'
                        }`}
                      >
                        <span>{opt.emoji}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-sm font-black block tracking-tight ${
                              isSelected ? 'text-slate-900' : 'text-slate-800'
                            }`}
                          >
                            {opt.name}
                          </span>
                          {opt.badge && (
                            <span
                              className={`text-xs font-extrabold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                                isSelected
                                  ? 'bg-[#FF8A3D] text-white border-[#FF8A3D]'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-medium text-slate-500 block break-keep whitespace-normal leading-relaxed mt-0.5">
                          {opt.sub}
                        </span>
                      </div>
                    </div>

                    {/* 우측 주황색 체크 동그라미 아이콘 */}
                    {isSelected ? (
                      <div className="w-6 h-6 rounded-full bg-[#FF8A3D] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-full border-2 border-slate-300 flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* 선택된 캐릭터 멘트 말풍선 및 단일 대형 버튼 미리듣기 영역 */}
            <div
              style={{ borderRadius: '12px' }}
              className="p-3.5 bg-gradient-to-r from-orange-50/90 to-amber-50/80 border border-orange-200/90 space-y-3 mt-2"
            >
              {/* 대사 텍스트 카드 (재생 중일 때 주황색 하이라이트 테두리 동기화) */}
              <div
                style={{ borderRadius: '10px' }}
                className={`p-3.5 transition-all duration-300 ${
                  isPlayingVoice
                    ? 'bg-orange-50/60 border-2 border-[#FF8A3D] shadow-sm shadow-orange-500/15'
                    : 'bg-white/95 border border-orange-200/70 shadow-xs'
                }`}
              >
                <p className="text-xs font-bold text-slate-800 leading-relaxed break-keep">
                  "{VOICE_OPTIONS.find((v) => v.id === voiceType)?.speechText}"
                </p>
              </div>

              {/* 가로 꽉 차는 단일 대형 재생/정지 버튼 (재생 중 펄스 애니메이션 및 주황색 배경 반전) */}
              <button
                type="button"
                onClick={() => handleToggleVoice(voiceType)}
                style={{ borderRadius: '10px' }}
                className={`w-full py-3.5 px-4 font-black text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] ${
                  isPlayingVoice
                    ? 'bg-[#FF8A3D] text-white shadow-md shadow-orange-500/30 animate-pulse'
                    : 'bg-white border-2 border-[#FF8A3D] text-[#FF8A3D] hover:bg-orange-50/80 shadow-xs'
                }`}
              >
                {isPlayingVoice ? (
                  <span className="flex items-center gap-1.5">
                    <span className="text-base">🔊</span>
                    <span>목소리 낭독 중... (터치 시 멈춤 ■)</span>
                  </span>
                ) : (
                  <span>▶ 목소리 미리듣기</span>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 4. 도움말 및 정보 카드 (아코디언, 문의하기, 공유, 이용약관) */}
        {/* ============================================================== */}
        <section
          style={{ borderRadius: '12px' }}
          className="bg-white p-5 border border-slate-200/90 shadow-md shadow-orange-500/5 space-y-4 transition hover:shadow-lg hover:shadow-orange-500/10"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <HelpCircle className="w-5 h-5 text-orange-500" />
            <h2 className="text-sm font-black text-slate-900 tracking-tight">도움말 및 서비스 정보</h2>
          </div>

          {/* (1) 자주 묻는 질문 (FAQ) 아코디언 */}
          <div className="space-y-2">
            <span className="text-xs font-black text-slate-800 flex items-center gap-1">
              <span>자주 묻는 질문 (FAQ)</span>
            </span>

            <div className="space-y-2">
              {faqList.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    style={{ borderRadius: '12px' }}
                    className="border border-slate-200 overflow-hidden transition"
                  >
                    <button
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full p-3.5 text-left flex items-center justify-between gap-2.5 bg-slate-50/70 hover:bg-slate-100/70 transition"
                    >
                      <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <span className="text-orange-600 font-mono font-black">Q.</span>
                        {faq.q}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="p-3.5 pt-2 text-xs text-slate-600 leading-relaxed bg-white border-t border-slate-100 font-medium">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* (2) 액션 링크 리스트 구조: 문의하기 / 앱 추천 / 이용약관 */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            {/* 문의하기 (원클릭 클립보드 복사 + 토스트) */}
            <button
              onClick={handleContactClick}
              style={{ borderRadius: '12px' }}
              className="w-full p-3.5 bg-slate-50 hover:bg-orange-50/50 border border-slate-200 text-left flex items-center justify-between gap-2.5 transition group active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  style={{ borderRadius: '12px' }}
                  className="w-8 h-8 bg-orange-100 text-orange-600 flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition flex-shrink-0"
                >
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-black text-slate-800 block">다정이 고객센터 문의하기</span>
                  <span className="text-xs text-slate-500 block">help@dajeongi.kr (터치 시 복사)</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-orange-500 group-hover:translate-x-0.5 transition flex-shrink-0" />
            </button>

            {/* 앱 추천하기 (Web Share API 또는 클립보드 복사) */}
            <button
              onClick={handleShareApp}
              style={{ borderRadius: '12px' }}
              className="w-full p-3.5 bg-slate-50 hover:bg-orange-50/50 border border-slate-200 text-left flex items-center justify-between gap-2.5 transition group active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  style={{ borderRadius: '12px' }}
                  className="w-8 h-8 bg-amber-100 text-amber-700 flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition flex-shrink-0"
                >
                  <Share2 className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-black text-slate-800 block">소중한 가족에게 앱 추천하기</span>
                  <span className="text-xs text-slate-500 block">카카오톡 또는 공유 링크로 추천</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-orange-500 group-hover:translate-x-0.5 transition flex-shrink-0" />
            </button>

            {/* 이용약관 (노션 공식 약관 문서 링크) */}
            <button
              onClick={handleOpenTerms}
              style={{ borderRadius: '12px' }}
              className="w-full p-3.5 bg-slate-50 hover:bg-orange-50/50 border border-slate-200 text-left flex items-center justify-between gap-2.5 transition group active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  style={{ borderRadius: '12px' }}
                  className="w-8 h-8 bg-slate-200 text-slate-700 flex items-center justify-center group-hover:bg-slate-700 group-hover:text-white transition flex-shrink-0"
                >
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-black text-slate-800 block">
                    서비스 이용약관
                  </span>
                  <span className="text-xs text-slate-500 block">노션(Notion) 공식 안내 문서 보기</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-orange-500 group-hover:translate-x-0.5 transition flex-shrink-0" />
            </button>

            {/* 개인정보 처리 방침 (노션 공식 개인정보 방침 문서 링크) */}
            <button
              onClick={handleOpenPrivacy}
              style={{ borderRadius: '12px' }}
              className="w-full p-3.5 bg-slate-50 hover:bg-orange-50/50 border border-slate-200 text-left flex items-center justify-between gap-2.5 transition group active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  style={{ borderRadius: '12px' }}
                  className="w-8 h-8 bg-blue-100 text-blue-700 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition flex-shrink-0"
                >
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-black text-slate-800 block">
                    개인정보 처리 방침
                  </span>
                  <span className="text-xs text-slate-500 block">노션(Notion) 공식 안내 문서 보기</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-orange-500 group-hover:translate-x-0.5 transition flex-shrink-0" />
            </button>
          </div>

          {/* 하단 안심 보안 뱃지 */}
          <div
            style={{ borderRadius: '12px' }}
            className="p-3 bg-emerald-50/70 border border-emerald-100 flex items-center gap-2 text-xs text-emerald-800 font-medium"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span className="leading-snug">어르신의 처방전 및 병원 정보는 안전하게 암호화되어 보호됩니다.</span>
          </div>

          <div className="text-center pt-2">
            <span className="text-xs text-slate-400 font-mono">
              다정이 (Dajeongi) Mobile Web v1.2.0 • 안심 케어 서비스
            </span>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 4-1. 계정 및 로그인 관리 카드 (로그아웃 / 회원탈퇴) */}
        {/* ============================================================== */}
        <section
          style={{ borderRadius: '12px' }}
          className="bg-white p-5 border border-slate-200/90 shadow-md shadow-orange-500/5 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-orange-500" />
              <h2 className="text-sm font-black text-slate-900 tracking-tight">계정 및 보안 관리</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsLogoutModalOpen(true)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:scale-95 text-xs font-bold text-slate-700 transition flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>로그아웃</span>
            </button>
          </div>

          <div className="pt-1 flex items-center justify-between text-xs text-slate-400">
            <span>더 이상 서비스를 이용하지 않으시나요?</span>
            <button
              type="button"
              onClick={() => setIsWithdrawModalOpen(true)}
              className="text-slate-400 hover:text-rose-500 underline underline-offset-2 transition active:opacity-70"
            >
              회원탈퇴
            </button>
          </div>
        </section>
      </div>

      {/* ============================================================== */}
      {/* 5. 계정 정보 수정 모달 (조할매 어르신 정보 수정 폼) */}
      {/* ============================================================== */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div
            style={{ borderRadius: '16px' }}
            className="bg-white w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* 모달 헤더 */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-black text-slate-900">계정 정보 수정</h3>
              </div>
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 모달 본문 폼 */}
            <form onSubmit={handleSaveProfile} noValidate className="p-5 space-y-4 overflow-y-auto">
              {/* 메인 화면에서 모달 최상단으로 이동 배치된 안내 문구 */}
              <div
                style={{ borderRadius: '12px' }}
                className="p-3.5 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 flex items-start gap-2.5"
              >
                <KeyRound className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs font-bold text-orange-950 leading-relaxed">
                  다정이 로그인 방식: 휴대폰 번호 + 생년월일로 자동 로그인됩니다.
                </p>
              </div>

              {/* 1) 이름 입력 필드 */}
              <div className="space-y-1.5">
                <label className="text-sm font-black text-slate-800">성함 (이름)</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="예 : 조할매"
                  style={{ borderRadius: '12px' }}
                  className={`w-full h-[56px] px-4 text-[18px] font-bold border-2 transition outline-none ${
                    nameError && editName.length > 0
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
                      : 'border-slate-200 focus:border-[#FF8A3D] focus:ring-2 focus:ring-[#FF8A3D]/20'
                  }`}
                />
                {nameError && (
                  <p className="text-[13.5px] font-bold text-rose-500 pt-0.5 flex items-center gap-1.5 animate-fade-in">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{nameError}</span>
                  </p>
                )}
              </div>

              {/* 2) 휴대폰 번호 입력 필드 */}
              <div className="space-y-1.5">
                <label className="text-sm font-black text-slate-800">휴대폰 번호</label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(formatPhoneNumber(e.target.value))}
                  placeholder="예 : 010-1234-5678"
                  maxLength={13}
                  style={{ borderRadius: '12px' }}
                  className={`w-full h-[56px] px-4 text-[18px] font-bold font-mono border-2 transition outline-none ${
                    phoneError && editPhone.length > 0
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
                      : 'border-slate-200 focus:border-[#FF8A3D] focus:ring-2 focus:ring-[#FF8A3D]/20'
                  }`}
                />
                {phoneError && (
                  <p className="text-[13.5px] font-bold text-rose-500 pt-0.5 flex items-center gap-1.5 animate-fade-in">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{phoneError}</span>
                  </p>
                )}
              </div>

              {/* 3) 생년월일 및 양력/음력 입력 필드 */}
              <div className="space-y-1.5">
                <label className="text-sm font-black text-slate-800">생년월일 (YYYY-MM-DD)</label>
                <div className="flex items-stretch gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editBirthDate}
                    onChange={(e) => setEditBirthDate(formatBirthDate(e.target.value))}
                    placeholder="예 : 1954-10-25"
                    maxLength={10}
                    style={{ borderRadius: '12px' }}
                    className={`flex-1 h-[56px] px-4 text-[18px] font-bold font-mono border-2 transition outline-none ${
                      birthDateError && editBirthDate.length > 0
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
                        : 'border-slate-200 focus:border-[#FF8A3D] focus:ring-2 focus:ring-[#FF8A3D]/20'
                    }`}
                  />
                  {/* 양력 / 음력 선택 세그먼트 버튼 (회원가입과 동일 톤앤매너 및 세로 높이) */}
                  <div
                    style={{ borderRadius: '12px' }}
                    className="h-[56px] flex items-center bg-slate-100 p-1 border border-slate-200 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => setEditCalendarType('SOLAR')}
                      className={`h-full px-3 text-sm font-bold rounded-lg transition-all flex items-center justify-center cursor-pointer ${
                        editCalendarType === 'SOLAR'
                          ? 'bg-white text-orange-600 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      양력
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditCalendarType('LUNAR')}
                      className={`h-full px-3 text-sm font-bold rounded-lg transition-all flex items-center justify-center cursor-pointer ${
                        editCalendarType === 'LUNAR'
                          ? 'bg-white text-orange-600 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      음력
                    </button>
                  </div>
                </div>
                {birthDateError && (
                  <p className="text-[13.5px] font-bold text-rose-500 pt-0.5 flex items-center gap-1.5 animate-fade-in">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{birthDateError}</span>
                  </p>
                )}
              </div>

              {/* 하단 액션 버튼: [수정 완료] 및 [취소] */}
              <div className="pt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  style={{ borderRadius: '12px' }}
                  className="h-[56px] px-4 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-bold text-[18px] transition"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={!isProfileFormValid}
                  style={{ borderRadius: '12px' }}
                  className={`h-[56px] px-4 font-bold text-[18px] transition active:scale-95 ${
                    isProfileFormValid
                      ? 'bg-[#FF8A3D] hover:bg-[#e7792f] text-white shadow-md shadow-orange-500/25 cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none active:scale-100'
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
      {/* 6. 보호자 모드: 부모님 추가 등록 모달 (초대코드 입력) */}
      {/* ============================================================== */}
      {isAddSeniorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div
            style={{ borderRadius: '16px' }}
            className="bg-white w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* 모달 헤더 */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-black text-slate-900">부모님 추가 등록</h3>
              </div>
              <button
                onClick={handleCloseAddSeniorModal}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 모달 본문 폼 */}
            <form onSubmit={handleAddSeniorSubmit} className="p-5 space-y-4 overflow-y-auto">
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                부모님의 6자리 초대코드를 입력하세요. 어르신 스마트폰의 다정이 설정 화면에 표시된 6자리 번호를 입력하시면 실시간 연결됩니다.
              </p>

              {/* 1) 성함 입력창 */}
              <div className="space-y-1.5">
                <label className="text-sm font-black text-slate-800">성함</label>
                <input
                  type="text"
                  value={newSeniorName}
                  onChange={(e) => setNewSeniorName(e.target.value)}
                  onBlur={() => setNameTouched(true)}
                  placeholder="예 : 박순자"
                  style={{ borderRadius: '12px' }}
                  className={`w-full h-[56px] px-4 text-[18px] font-bold border-2 transition outline-none placeholder:text-[18px] placeholder:text-gray-400 placeholder:font-normal placeholder:tracking-normal placeholder:font-sans ${
                    nameTouched && newSeniorName.trim().length === 0
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
                      : 'border-slate-200 focus:border-[#FF8A3D] focus:ring-2 focus:ring-[#FF8A3D]/20'
                  }`}
                  required
                />
              </div>

              {/* 2) 연락처 입력창 (필수, 자동 하이픈 및 국번 검증) */}
              <div className="space-y-1.5">
                <label className="text-sm font-black text-slate-800">연락처</label>
                <input
                  type="tel"
                  value={newSeniorPhone}
                  onChange={(e) => setNewSeniorPhone(formatPhoneNumber(e.target.value))}
                  onBlur={() => setPhoneTouched(true)}
                  placeholder="예 : 010-1234-5678"
                  maxLength={13}
                  style={{ borderRadius: '12px' }}
                  className={`w-full h-[56px] px-4 text-[18px] font-bold font-mono border-2 transition outline-none placeholder:text-[18px] placeholder:text-gray-400 placeholder:font-normal placeholder:tracking-normal placeholder:font-sans ${
                    seniorPhoneError && (phoneTouched || newSeniorPhone.length > 0)
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
                      : 'border-slate-200 focus:border-[#FF8A3D] focus:ring-2 focus:ring-[#FF8A3D]/20'
                  }`}
                  required
                />
                {seniorPhoneError && (phoneTouched || newSeniorPhone.length > 0) && (
                  <p className="text-[13.5px] font-bold text-rose-500 pt-0.5 flex items-center gap-1.5 animate-fade-in">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{seniorPhoneError}</span>
                  </p>
                )}
              </div>

              {/* 3) 어르신 6자리 초대코드 입력창 */}
              <div className="space-y-1.5">
                <label className="text-sm font-black text-slate-800">어르신 6자리 초대코드</label>
                <input
                  type="text"
                  maxLength={6}
                  value={newSeniorCode}
                  onChange={(e) => setNewSeniorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onBlur={() => setCodeTouched(true)}
                  placeholder="예 : 593124"
                  style={{ borderRadius: '12px' }}
                  className={`w-full h-[56px] px-4 text-[18px] font-bold font-mono border-2 transition outline-none tracking-widest placeholder:text-[18px] placeholder:text-gray-400 placeholder:font-normal placeholder:tracking-normal placeholder:font-sans ${
                    seniorCodeError && (codeTouched || newSeniorCode.length > 0)
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
                      : 'border-slate-200 focus:border-[#FF8A3D] focus:ring-2 focus:ring-[#FF8A3D]/20'
                  }`}
                  required
                />
                {seniorCodeError && (codeTouched || newSeniorCode.length > 0) && (
                  <p className="text-[13.5px] font-bold text-rose-500 pt-0.5 flex items-center gap-1.5 animate-fade-in">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{seniorCodeError}</span>
                  </p>
                )}
              </div>

              {/* 하단 액션 버튼 */}
              <div className="pt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseAddSeniorModal}
                  style={{ borderRadius: '12px' }}
                  className="h-[56px] px-4 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 font-bold text-[18px] transition"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={!isAddSeniorFormValid}
                  style={{ borderRadius: '12px' }}
                  className={`h-[56px] px-4 font-bold text-[18px] transition active:scale-95 ${
                    isAddSeniorFormValid
                      ? 'bg-[#FF8A3D] hover:bg-[#e7792f] text-white shadow-md shadow-orange-500/25 cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none active:scale-100'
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
      {/* 7. 시니어 가족 연결 해제 2차 유효성 확인 모달 (실수 방지 세이프가드) */}
      {/* ============================================================== */}
      {isDisconnectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div
            style={{ borderRadius: '16px' }}
            className="bg-white w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden p-6 text-center space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 mx-auto flex items-center justify-center border border-rose-200">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900 leading-snug">
                정말 자녀와의 연결을 끊으시겠어요?
              </h3>
              <p className="text-xs font-bold text-rose-600 leading-relaxed bg-rose-50/80 p-3 rounded-xl border border-rose-200/80">
                연결을 끊으시면 오늘 약 드실 시간에 알림을 받을 수 없게 됩니다.
              </p>
            </div>

            {/* 버튼 배치 (실수 방지 최적화):
                - [네, 연결을 끊겠습니다]: 좌측 연한 회색의 작고 납작한 서브 버튼
                - [아니오, 계속 연결할래요]: 우측 눈에 가장 잘 띄는 오렌지색 크고 통통한 메인 버튼 (기본 포커스) */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmDisconnectSeniorFamily}
                style={{ borderRadius: '12px' }}
                className="w-2/5 py-3 px-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-500 hover:text-slate-700 font-bold text-xs transition"
              >
                네, 연결을 끊겠습니다
              </button>
              <button
                type="button"
                onClick={() => setIsDisconnectModalOpen(false)}
                style={{ borderRadius: '12px' }}
                className="w-3/5 py-3.5 px-4 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-black text-sm shadow-md shadow-orange-500/30 transition"
                autoFocus
              >
                아니오, 계속 연결할래요
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7-2. 자녀 모드 어르신 연결 해제 2차 유효성 확인 모달 (실수 방지 세이프가드) */}
      {/* ============================================================== */}
      {seniorToDisconnect && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div
            style={{ borderRadius: '16px' }}
            className="bg-white w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden p-6 text-center space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 mx-auto flex items-center justify-center border border-rose-200">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900 leading-snug">
                정말 연결을 끊으시겠어요?
              </h3>
              <p className="text-xs font-bold text-rose-600 leading-relaxed bg-rose-50/80 p-3 rounded-xl border border-rose-200/80">
                연결을 끊으시면 오늘 약 드실 시간에 알림을 받을 수 없게 됩니다.
              </p>
            </div>

            {/* 버튼 배치 (실수 방지 최적화):
                - [네, 연결을 끊겠습니다]: 좌측 연한 회색의 작고 납작한 서브 버튼
                - [아니오, 계속 연결할래요]: 우측 눈에 가장 잘 띄는 오렌지색 크고 통통한 메인 버튼 (기본 포커스) */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmDisconnectChildSenior}
                style={{ borderRadius: '12px' }}
                className="w-2/5 py-3 px-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-500 hover:text-slate-700 font-bold text-xs transition"
              >
                네, 연결을 끊겠습니다
              </button>
              <button
                type="button"
                onClick={() => setSeniorToDisconnect(null)}
                style={{ borderRadius: '12px' }}
                className="w-3/5 py-3.5 px-4 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-black text-sm shadow-md shadow-orange-500/30 transition"
                autoFocus
              >
                아니오, 계속 연결할래요
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7-3. 로그아웃 확인 모달 */}
      {/* ============================================================== */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div
            style={{ borderRadius: '16px' }}
            className="bg-white w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden p-6 text-center space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-500 mx-auto flex items-center justify-center border border-orange-200">
              <LogOut className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900 leading-snug">
                로그아웃 하시겠어요?
              </h3>
              <p className="text-xs font-bold text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                언제든 생년월일과 휴대폰 번호로 다시 간편하게 로그인하실 수 있습니다.
              </p>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                style={{ borderRadius: '12px' }}
                className="w-1/2 py-3 px-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-bold text-xs transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutModalOpen(false);
                  if (typeof window !== 'undefined') {
                    localStorage.removeItem('dajeong_auth_session');
                    sessionStorage.removeItem('temp_user_name');
                  }
                  showToast('로그아웃되었습니다. 🧡');
                  setTimeout(() => {
                    if (onLogout) onLogout();
                    else if (onGoBack) onGoBack();
                  }, 600);
                }}
                style={{ borderRadius: '12px' }}
                className="w-1/2 py-3.5 px-4 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-black text-sm shadow-md shadow-orange-500/30 transition"
              >
                로그아웃
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7-4. 회원탈퇴 확인 모달 */}
      {/* ============================================================== */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div
            style={{ borderRadius: '16px' }}
            className="bg-white w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden p-6 text-center space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-500 mx-auto flex items-center justify-center border border-rose-200">
              <UserX className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900 leading-snug">
                정말 회원탈퇴를 진행하시겠어요?
              </h3>
              <p className="text-xs font-bold text-rose-600 leading-relaxed bg-rose-50/80 p-3 rounded-xl border border-rose-200/80">
                탈퇴 시 등록된 모든 약 복용 일정, 병원 방문 기록, 가족 연결 정보가 영구히 삭제되며 복구할 수 없습니다.
              </p>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsWithdrawModalOpen(false)}
                style={{ borderRadius: '12px' }}
                className="w-1/2 py-3 px-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-bold text-xs transition"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsWithdrawModalOpen(false);
                  resetToDefault();
                  if (typeof window !== 'undefined') {
                    localStorage.clear();
                    sessionStorage.clear();
                  }
                  showToast('회원탈퇴가 완료되었습니다.');
                  setTimeout(() => {
                    if (onWithdraw) onWithdraw();
                    else if (onGoBack) onGoBack();
                  }, 800);
                }}
                style={{ borderRadius: '12px' }}
                className="w-1/2 py-3.5 px-4 bg-rose-500 hover:bg-rose-600 active:scale-95 text-white font-black text-sm shadow-md shadow-rose-500/30 transition"
              >
                탈퇴하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 8. 플로팅 다정 토스트 팝업 (모바일 디바이스 프레임 내부 격리) */}
      {/* ============================================================== */}
      {toastMessage && (
        <aside
          role="status"
          aria-live="polite"
          style={{
            borderRadius: '14px',
            width: 'calc(100% - 32px)',
            maxWidth: '398px',
          }}
          className="fixed sm:absolute bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#25201C]/95 text-white px-4 py-3.5 shadow-2xl shadow-orange-950/25 flex items-center justify-center gap-2 border border-[#FF8A3D]/45 text-[15px] font-bold text-center animate-fade-in backdrop-blur-md pointer-events-none"
        >
          <span className="leading-snug text-white tracking-tight">{toastMessage}</span>
        </aside>
      )}
    </div>
  );
};
