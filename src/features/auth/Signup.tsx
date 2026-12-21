import React, { useState, useEffect } from 'react';
import {
  useDajeongStore,
  calculateKoreanAge,
  registerSeniorToPool,
  saveRegisteredUser,
  findRegisteredUserByPhone,
  RegisteredUser,
} from '../../store/dajeongStore';
import { syncService } from '../../services/syncService';
import { UserRole, CalendarType } from '../../types';
import {
  ArrowLeft,
  Check,
  UserCheck,
  ShieldCheck,
  Copy,
  CheckCircle2,
  Share2,
  Heart,
  AlertCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface SignupProps {
  initialName?: string;
  onBack?: () => void;
  onSuccess?: () => void;
  onGoLogin?: () => void;
}

// 휴대폰 앞 3자리 허용 유효 접두사 목록
const VALID_PHONE_PREFIXES = ['010', '011', '016', '017', '018', '019'];

// =====================================================================
// 회원가입 컴포넌트 (B 영역 단독 전담 - 1단계 원스톱 통합)
// =====================================================================
export const Signup: React.FC<SignupProps> = ({
  initialName,
  onBack,
  onSuccess,
}) => {
  const { setRole, updateSeniorProfile, connectSeniorByPairCode, setSeniorsList } = useDajeongStore();

  // 현재 연도 (미래 연도 검증용: 2026)
  const currentYear = new Date().getFullYear();

  // 역할 선택 (시니어: 부모님 전용, 자녀: 보호자 전용)
  const [selectedRole, setSelectedRole] = useState<UserRole>('SENIOR');

  // 공통 필수 입력 필드 (카카오 로그인 닉네임 temp_user_name 또는 인가 코드 바인딩)
  const [name, setName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.has('code')) {
        return sessionStorage.getItem('temp_user_name') || '카카오 사용자';
      }
      return (
        sessionStorage.getItem('temp_user_name') ||
        initialName ||
        localStorage.getItem('kakao_name') ||
        ''
      );
    }
    return initialName || '';
  });

  // 카카오 인가 코드(?code=...) 감지 시 프로필 조회 또는 우회 바인딩
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const searchParams = new URLSearchParams(window.location.search);
    const authCode = searchParams.get('code');

    if (authCode) {
      const existingName = sessionStorage.getItem('temp_user_name');
      if (existingName) {
        setName(existingName);
        return;
      }

      // 인가 코드가 있으면 카카오 토큰 발급 및 사용자 프로필 조회 시도
      const fetchKakaoUser = async () => {
        try {
          const redirectUri = `${window.location.origin}/signup`;
          const clientId =
            (import.meta as any).env?.VITE_KAKAO_REST_API_KEY || '5a1c31f089c43cc3de68517c4001ff36';
          const clientSecret =
            (import.meta as any).env?.VITE_KAKAO_CLIENT_SECRET || 'gcx5bQ0yPowYTf1PekomzerhATwWiMIT';

          const bodyParams = new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: clientId,
            redirect_uri: redirectUri,
            code: authCode,
            client_secret: clientSecret,
          });

          const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
            },
            body: bodyParams.toString(),
          });

          if (tokenRes.ok) {
            const tokenData = await tokenRes.json();
            if (tokenData.access_token) {
              // 1. 카카오 사용자 정보 직접 API 요청 (CORS 지원)
              try {
                const userRes = await fetch('https://kapi.kakao.com/v2/user/me', {
                  headers: {
                    Authorization: `Bearer ${tokenData.access_token}`,
                    'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
                  },
                });
                if (userRes.ok) {
                  const userData = await userRes.json();
                  const nickname =
                    userData?.kakao_account?.profile?.nickname ||
                    userData?.properties?.nickname ||
                    '카카오 사용자';
                  sessionStorage.setItem('temp_user_name', nickname);
                  setName(nickname);
                  try {
                    window.history.replaceState({}, '', window.location.pathname);
                  } catch {}
                  return;
                }
              } catch (userErr) {
                console.warn('카카오 사용자 정보 직접 조회 실패, SDK 시도:', userErr);
              }

              // 2. 카카오 JavaScript SDK 폴백
              if (window.Kakao) {
                const jsKey =
                  (import.meta as any).env?.VITE_KAKAO_JS_KEY || '2d4ee7a10df45ce9a3e6c44f060f19f7';
                if (!window.Kakao.isInitialized()) {
                  window.Kakao.init(jsKey);
                }
                if (window.Kakao.Auth && typeof window.Kakao.Auth.setAccessToken === 'function') {
                  window.Kakao.Auth.setAccessToken(tokenData.access_token);
                }
                if (window.Kakao.API && typeof window.Kakao.API.request === 'function') {
                  window.Kakao.API.request({
                    url: '/v2/user/me',
                    success: (res: any) => {
                      const nickname = res?.kakao_account?.profile?.nickname || '카카오 사용자';
                      sessionStorage.setItem('temp_user_name', nickname);
                      setName(nickname);
                      try {
                        window.history.replaceState({}, '', window.location.pathname);
                      } catch {}
                    },
                    fail: () => {
                      const fallback = '카카오 사용자';
                      sessionStorage.setItem('temp_user_name', fallback);
                      setName(fallback);
                    },
                  });
                  return;
                }
              }
            }
          }
        } catch (e) {
          console.warn('카카오 인가 코드 처리 중 예외 발생, 우회 세팅을 적용합니다:', e);
        }

        // 백엔드 프록시가 없는 단독 프론트엔드 환경 시 우회 닉네임 자동 세팅
        const fallbackName = sessionStorage.getItem('temp_user_name') || '카카오 사용자';
        sessionStorage.setItem('temp_user_name', fallbackName);
        setName(fallbackName);
      };

      fetchKakaoUser();
    } else {
      const savedName =
        sessionStorage.getItem('temp_user_name') ||
        initialName ||
        localStorage.getItem('kakao_name');
      if (savedName) {
        setName(savedName);
      }
    }
  }, [initialName]);
  // 로그인 미가입 모달 등에서 전달된 1회성 임시 입력값 (소진 후 즉시 세션스토리지에서 제거하여 재진입 시 잔여 방지)
  const initialPrefill = (() => {
    try {
      if (typeof window !== 'undefined') {
        const raw = sessionStorage.getItem('temp_signup_prefill');
        if (raw) {
          sessionStorage.removeItem('temp_signup_prefill');
          return JSON.parse(raw);
        }
      }
    } catch {}
    return null;
  })();

  const [birthDate, setBirthDate] = useState<string>(initialPrefill?.birthDate || '');
  const [calendarType, setCalendarType] = useState<CalendarType>('SOLAR'); // 'SOLAR'(양력) | 'LUNAR'(음력)
  const [phone, setPhone] = useState<string>(initialPrefill?.phone || '');

  // 인라인 에러 상태 (생년월일 & 휴대폰 번호)
  const [birthDateError, setBirthDateError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // 시니어 전용 발급 초대코드 (페이지 진입 시 6자리 난수 자동 생성)
  const [seniorPairCode, setSeniorPairCode] = useState('482910');
  const [isCopied, setIsCopied] = useState(false);

  // 자녀 전용: 부모님 6자리 초대코드 입력 필드
  const [parentInviteCode, setParentInviteCode] = useState('');

  // 가입 완료 팝업 모달 상태
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  // 이미 가입된 휴대폰 번호 중복 방지 모달 상태 (1인 1번호 제한 정책)
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);

  // 다정한 토스트 안내 메시지 상태
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  // [초대코드 자동 생성 규칙]: 페이지 진입 시 고유한 6자리 난수 즉시 생성
  useEffect(() => {
    const randomCode = Math.floor(100000 + Math.random() * 900000).toString();
    setSeniorPairCode(randomCode);
  }, []);

  // 축하 폭죽 연출 및 완료 팝업 노출
  const triggerSuccessPopup = () => {
    setShowCompleteModal(true);
    try {
      confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.6 },
      });
    } catch {
      // confetti fallback
    }
  };

  // =====================================================================
  // [1 & 2. 생년월일 인라인 에러 검증 및 자동 포맷터 (alert 제거)]
  // - 년도(앞 4자리): 미래 날짜 시 "현재 연도(2026년) 이하로 입력해 주세요."
  // - 월(5~6자리): 01 ~ 12 범위 제어
  // - 일(7~8자리): 01 ~ 31 범위 제어
  // =====================================================================
  const handleBirthDateChange = (val: string) => {
    const rawNums = val.replace(/\D/g, '').slice(0, 8);
    let error: string | null = null;

    // 년도 검증 (4자리 이상 입력 시)
    if (rawNums.length >= 4) {
      const year = parseInt(rawNums.slice(0, 4), 10);
      if (year > currentYear) {
        error = `현재 연도(${currentYear}년) 이하로 입력해 주세요.`;
      }
    }

    // 월 검증 (5~6자리 입력 시)
    if (!error && rawNums.length >= 5) {
      const firstMonthDigit = rawNums[4];
      if (firstMonthDigit !== '0' && firstMonthDigit !== '1') {
        error = '월은 01부터 12 사이의 숫자만 입력 가능합니다.';
      }
    }
    if (!error && rawNums.length >= 6) {
      const month = parseInt(rawNums.slice(4, 6), 10);
      if (month < 1 || month > 12) {
        error = '월은 01부터 12 사이의 숫자만 입력 가능합니다.';
      }
    }

    // 일 검증 (7~8자리 입력 시)
    if (!error && rawNums.length >= 7) {
      const firstDayDigit = rawNums[6];
      if (!['0', '1', '2', '3'].includes(firstDayDigit)) {
        error = '일은 01부터 31 사이의 숫자만 입력 가능합니다.';
      }
    }
    if (!error && rawNums.length === 8) {
      const day = parseInt(rawNums.slice(6, 8), 10);
      if (day < 1 || day > 31) {
        error = '일은 01부터 31 사이의 숫자만 입력 가능합니다.';
      }
    }

    setBirthDateError(error);

    // 자동 하이픈 포맷팅 (YYYY-MM-DD)
    let formatted = rawNums;
    if (rawNums.length > 4 && rawNums.length <= 6) {
      formatted = `${rawNums.slice(0, 4)}-${rawNums.slice(4)}`;
    } else if (rawNums.length > 6) {
      formatted = `${rawNums.slice(0, 4)}-${rawNums.slice(4, 6)}-${rawNums.slice(6)}`;
    }

    setBirthDate(formatted);
  };

  // =====================================================================
  // [휴대폰 번호 인라인 에러 검증 및 자동 포맷터]
  // - 맨 앞 3자리: 010, 011, 016, 017, 018, 019 강제 체크
  // - 자동 하이픈: 010-XXXX-XXXX 포맷팅
  // - 중복 가입 방지: 1개 번호당 1회만 가입 가능 정책 검증
  // =====================================================================
  const handlePhoneChange = (val: string) => {
    const rawNums = val.replace(/\D/g, '').slice(0, 11);

    // 3자리 이상 입력되었을 때 앞 3자리 접두사 검증
    if (rawNums.length >= 3) {
      const prefix = rawNums.slice(0, 3);
      if (!VALID_PHONE_PREFIXES.includes(prefix)) {
        setPhoneError('휴대폰 번호는 010, 011, 016, 017, 018, 019로 시작해야 합니다.');
      } else {
        setPhoneError(null);
      }
    } else {
      setPhoneError(null);
    }

    // 자동 하이픈 포맷팅
    let formatted = rawNums;
    if (rawNums.length <= 3) {
      formatted = rawNums;
    } else if (rawNums.length <= 7) {
      formatted = `${rawNums.slice(0, 3)}-${rawNums.slice(3)}`;
    } else {
      formatted = `${rawNums.slice(0, 3)}-${rawNums.slice(3, 7)}-${rawNums.slice(7)}`;
    }

    // 10자리 이상 입력 시 이미 등록된 휴대폰 번호인지 실시간 검증
    if (rawNums.length >= 10 && rawNums.length <= 11) {
      const existingUser = findRegisteredUserByPhone(rawNums);
      if (existingUser) {
        setPhoneError('이미 가입된 휴대폰 번호입니다. 기존 계정으로 로그인해 주세요.');
      }
    }

    setPhone(formatted);
  };

  // 포커스 아웃 시 중복 가입 재검증
  const handlePhoneBlur = () => {
    const rawNums = phone.replace(/\D/g, '');
    if (rawNums.length >= 10) {
      const existingUser = findRegisteredUserByPhone(rawNums);
      if (existingUser) {
        setPhoneError('이미 가입된 휴대폰 번호입니다. 기존 계정으로 로그인해 주세요.');
      }
    }
  };

  // =====================================================================
  // 유효성 상태 검증 (버튼 활성화/비활성화 판단용)
  // =====================================================================
  const cleanPhone = phone.replace(/\D/g, '');
  const isPhonePrefixValid =
    cleanPhone.length >= 3 && VALID_PHONE_PREFIXES.includes(cleanPhone.slice(0, 3));
  const isPhoneValid = cleanPhone.length >= 10 && isPhonePrefixValid;

  // 전체 제출 버튼 비활성화 여부:
  // 휴대폰 번호 접두사 오류 또는 생년월일 에러가 존재할 경우 비활성화
  const isSubmitDisabled =
    (cleanPhone.length > 0 && !isPhonePrefixValid) || !!birthDateError || !!phoneError;

  // =====================================================================
  // 폼 제출 핸들러 (1페이지 원스톱 처리)
  // =====================================================================
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // 1. 이름 검증
    if (!name.trim()) {
      alert('이름을 입력해 주세요.');
      return;
    }

    // 2. 생년월일 8자리 완성 및 유효성 검증
    const cleanBirth = birthDate.replace(/\D/g, '');
    if (cleanBirth.length !== 8) {
      setBirthDateError('생년월일 8자리를 정확히 입력해 주세요. (예 : 1954-10-25)');
      return;
    }
    if (birthDateError) {
      return;
    }

    // 3. 휴대폰 번호 유효성 및 1인 1번호 중복 가입 차단 검증
    if (!isPhoneValid) {
      setPhoneError('휴대폰 번호는 010, 011, 016, 017, 018, 019로 시작해야 합니다.');
      return;
    }

    const existingUser = findRegisteredUserByPhone(phone);
    if (existingUser) {
      setPhoneError('이미 가입된 휴대폰 번호입니다. 기존 계정으로 로그인해 주세요.');
      setShowDuplicateModal(true);
      return;
    }

    // 4. 역할별 분기 처리
    if (selectedRole === 'SENIOR') {
      // [시니어 모드]: 1페이지에서 즉시 완료
      setRole('SENIOR');
      const cleanP = phone.replace(/\D/g, '');
      const cleanB = birthDate.replace(/\D/g, '');
      const seniorId = cleanP && cleanB ? `${cleanP}_${cleanB}` : `senior_${Date.now()}`;
      const seniorAge = calculateKoreanAge(birthDate);
      const seniorObj = {
        id: seniorId,
        name: name.trim(),
        age: seniorAge,
        batteryLevel: 80,
        isCharging: false,
        lastActiveTime: '방금 전 활동',
        pairCode: seniorPairCode,
        emergencyPhone: phone,
        guardianName: '',
        birthDate: birthDate,
        calendarType: calendarType,
        phone: phone,
        guardianList: [],
      };
      registerSeniorToPool(seniorObj);

      updateSeniorProfile({
        id: seniorId,
        name: name.trim(),
        pairCode: seniorPairCode,
        birthDate: birthDate,
        calendarType: calendarType,
        phone: phone,
        age: seniorAge,
        guardianName: '',
        guardianList: [],
      });
      setSeniorsList([seniorObj]);

      try {
        const userInfo: RegisteredUser = {
          id: seniorId,
          name: name.trim(),
          birthDate: birthDate,
          calendarType: calendarType,
          phone: phone,
          role: 'SENIOR',
          pairCode: seniorPairCode,
          createdAt: new Date().toISOString(),
        };
        saveRegisteredUser(userInfo);
        syncService.syncAll().catch(() => {});
        localStorage.setItem('user_info', JSON.stringify(userInfo));
        localStorage.setItem(
          'dajeong_auth_session',
          JSON.stringify({
            isLoggedIn: true,
            loginType: 'NORMAL',
            name: name.trim(),
            role: 'SENIOR',
            birthDate,
            phone,
            calendarType,
            pairCode: seniorPairCode,
            loginAt: new Date().toISOString(),
          })
        );
      } catch {}
      triggerSuccessPopup();
    } else {
      // [자녀 모드]: 부모님 6자리 초대코드 입력 또는 건너뛰기 처리
      const cleanCode = parentInviteCode.replace(/\D/g, '');
      if (cleanCode.length > 0 && cleanCode.length !== 6) {
        alert('부모님의 초대코드는 6자리 숫자입니다. 나중에 등록하시려면 비워두실 수 있습니다.');
        return;
      }

      setRole('GUARDIAN');
      updateSeniorProfile({
        guardianName: name.trim(),
      });

      if (cleanCode.length === 6) {
        connectSeniorByPairCode(cleanCode);
      } else {
        setSeniorsList([]);
      }

      try {
        const userInfo: RegisteredUser = {
          name: name.trim(),
          birthDate: birthDate,
          calendarType: calendarType,
          phone: phone,
          role: 'GUARDIAN',
          pairCode: cleanCode || undefined,
          createdAt: new Date().toISOString(),
        };
        saveRegisteredUser(userInfo);
        syncService.syncAll().catch(() => {});
        localStorage.setItem('user_info', JSON.stringify(userInfo));
        localStorage.setItem(
          'dajeong_auth_session',
          JSON.stringify({
            isLoggedIn: true,
            loginType: 'NORMAL',
            name: name.trim(),
            role: 'GUARDIAN',
            birthDate,
            phone,
            calendarType,
            pairCode: cleanCode || undefined,
            loginAt: new Date().toISOString(),
          })
        );
      } catch {}
      triggerSuccessPopup();
    }
  };

  // 초대코드 복사 핸들러 (클립보드 API 및 fallback textarea 지원으로 모바일/웹뷰 어디서나 완벽 동작)
  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(seniorPairCode);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = seniorPairCode;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setIsCopied(true);
      showToast('초대코드가 복사되었습니다! 자녀분에게 전달해 주세요. 🧡');
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = seniorPairCode;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        setIsCopied(true);
        showToast('초대코드가 복사되었습니다! 자녀분에게 전달해 주세요. 🧡');
        setTimeout(() => setIsCopied(false), 2000);
      } catch (fallbackErr) {
        console.error('초대코드 복사 실패:', fallbackErr);
      }
    }
  };

  // 자녀 전용: [부모님께 코드 요청] 클릭 시 클립보드 자동 복사 및 다정한 토스트 안내
  const handleRequestInviteCode = async () => {
    const templateMessage =
      "[다정이] 엄마/아빠, 다정이 앱 화면에 보이는 '6자리 초대코드'를 나한테 알려줘! 바로 연동해 줄게 🧡";

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(templateMessage);
      } else {
        // 클립보드 API 미지원 환경 fallback
        const textArea = document.createElement('textarea');
        textArea.value = templateMessage;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }

      showToast(
        '요청 문구가 복사되었습니다! 카카오톡이나 문자메시지에 붙여넣어 부모님께 보내보세요. 🧡'
      );
    } catch (err) {
      console.error('클립보드 복사 실패:', err);
      showToast(
        '요청 문구가 복사되었습니다! 카카오톡이나 문자메시지에 붙여넣어 부모님께 보내보세요. 🧡'
      );
    }
  };

  // 가입 완료 팝업 "시작하기" 버튼 클릭 시 (사용자 데이터 최종 저장 후 홈 이동)
  const handleFinishModal = () => {
    const cleanParentCode = parentInviteCode.replace(/\D/g, '');
    const finalPairCode = selectedRole === 'SENIOR' ? seniorPairCode : (cleanParentCode || undefined);

    const userInfo: RegisteredUser = {
      name: name.trim(),
      birthDate: birthDate,
      calendarType: calendarType,
      phone: phone,
      role: selectedRole,
      pairCode: finalPairCode,
      createdAt: new Date().toISOString(),
    };

    if (typeof window !== 'undefined') {
      saveRegisteredUser(userInfo);
      localStorage.setItem('user_info', JSON.stringify(userInfo));
      localStorage.setItem(
        'dajeong_auth_session',
        JSON.stringify({
          isLoggedIn: true,
          loginType: 'NORMAL',
          name: name.trim(),
          role: selectedRole,
          birthDate,
          phone,
          calendarType,
          pairCode: finalPairCode,
          loginAt: new Date().toISOString(),
        })
      );
      sessionStorage.removeItem('temp_user_name');
      sessionStorage.removeItem('temp_signup_prefill');
      localStorage.removeItem('kakao_name');
    }

    // 다음 신규 회원가입을 위해 입력 필드 클린 리셋
    setName('');
    setBirthDate('');
    setPhone('');
    setParentInviteCode('');
    setSelectedRole('SENIOR');
    setCalendarType('SOLAR');

    setShowCompleteModal(false);
    console.log('회원가입 완료 -> 홈 화면으로 이동', userInfo);
    if (onSuccess) {
      onSuccess();
    }
  };

  return (
    <div className="min-h-full bg-slate-50 flex flex-col justify-between animate-fade-in relative pb-8">
      {/* ========================================================
          [헤더 영역: 뒤로가기 화살표(←)와 "회원가입" 타이틀 상단 고정]
          ======================================================== */}
      <div className="p-4 bg-white border-b border-slate-200 sticky top-0 z-20 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            if (onBack) {
              onBack();
            } else {
              console.log('로그인 화면으로 이동');
            }
          }}
          className="min-w-[48px] min-h-[48px] flex items-center justify-center -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition cursor-pointer"
          aria-label="이전 화면으로 이동"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>

        <h2 className="text-base font-black text-slate-800">회원가입</h2>
        <div className="w-8" />
      </div>

      {/* 메인 콘텐츠 영역 (1페이지 원스톱 통합 화면) */}
      <div className="flex-1 p-5 space-y-6">
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-6 animate-fade-in">
          {/* 상단 타이틀 */}
          <div className="text-center pt-1">
            <h3 className="text-xl font-black text-slate-900 leading-tight">
              어떤 분이 사용하시나요?
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              역할을 선택하고 가입 정보를 입력해 주세요.
            </p>
          </div>

          {/* 역할 선택 카드 (시니어 / 자녀) */}
          <div className="grid grid-cols-2 gap-3">
            {/* 좌측: 시니어 (부모님 전용) */}
            <button
              type="button"
              onClick={() => setSelectedRole('SENIOR')}
              className={`p-4 rounded-3xl border-2 text-center transition active:scale-95 relative flex flex-col items-center justify-center gap-2 ${
                selectedRole === 'SENIOR'
                  ? 'border-orange-500 bg-orange-50/90 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div
                className={`p-3 rounded-2xl ${
                  selectedRole === 'SENIOR'
                    ? 'bg-orange-500 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <UserCheck className="w-7 h-7" />
              </div>
              <div>
                <span className="text-sm font-black text-slate-900 block">
                  시니어
                </span>
                <span className="text-[11px] text-orange-600 font-bold">
                  부모님 전용
                </span>
              </div>
              {selectedRole === 'SENIOR' && (
                <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </div>
              )}
            </button>

            {/* 우측: 자녀 (보호자 전용) */}
            <button
              type="button"
              onClick={() => setSelectedRole('GUARDIAN')}
              className={`p-4 rounded-3xl border-2 text-center transition active:scale-95 relative flex flex-col items-center justify-center gap-2 ${
                selectedRole === 'GUARDIAN'
                  ? 'border-orange-500 bg-orange-50/90 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div
                className={`p-3 rounded-2xl ${
                  selectedRole === 'GUARDIAN'
                    ? 'bg-orange-500 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <span className="text-sm font-black text-slate-900 block">
                  자녀
                </span>
                <span className="text-[11px] text-orange-600 font-bold">
                  보호자 전용
                </span>
              </div>
              {selectedRole === 'GUARDIAN' && (
                <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-orange-500 text-white flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </div>
              )}
            </button>
          </div>

          {/* ========================================================
              [입력 폼 영역: 플레이스홀더 스타일 100% 통일]
              순서: [이름 *] ➔ [생년월일 *] ➔ [휴대폰 번호 *] ➔ [초대코드]
              ======================================================== */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
            {/* 1. 이름 필드 */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-black text-slate-800">
                  이름 <span className="text-orange-500">*</span>
                </label>
                {typeof window !== 'undefined' &&
                  (sessionStorage.getItem('temp_user_name') ||
                    localStorage.getItem('kakao_name') ||
                    new URLSearchParams(window.location.search).has('code')) && (
                  <span className="text-[10px] font-black text-[#191919] bg-[#FEE500] px-2 py-0.5 rounded-full">
                    카카오 연동됨
                  </span>
                )}
              </div>
              <input
                type="text"
                name="signup_user_name"
                autoComplete="off"
                placeholder={
                  selectedRole === 'SENIOR'
                    ? '부모님 성함 (예: 박길순)'
                    : '자녀분 성함 (예: 김민수)'
                }
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-sm font-bold focus:border-orange-500 focus:outline-none bg-slate-50/50 font-sans placeholder:font-sans placeholder:text-sm placeholder:font-bold placeholder:text-slate-400"
              />
            </div>

            {/* 2. 생년월일 (8자리) 필드 - 라벨 우측 양력/음력 토글 및 100% 가로폭 인풋 */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-black text-slate-800">
                  생년월일 (8자리) <span className="text-orange-500">*</span>
                </label>
                {/* 양력 / 음력 선택 세그먼트 버튼 */}
                <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCalendarType('SOLAR')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition active:scale-95 flex items-center justify-center whitespace-nowrap ${
                      calendarType === 'SOLAR'
                        ? 'bg-orange-500 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    양력
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarType('LUNAR')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition active:scale-95 flex items-center justify-center whitespace-nowrap ${
                      calendarType === 'LUNAR'
                        ? 'bg-orange-500 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    음력
                  </button>
                </div>
              </div>
              <input
                type="tel"
                name="signup_birth_date"
                autoComplete="off"
                inputMode="numeric"
                maxLength={10}
                placeholder="예 : 1954-10-25"
                value={birthDate}
                onChange={(e) => handleBirthDateChange(e.target.value)}
                className={`w-full h-12 px-4 rounded-2xl border-2 text-sm font-bold focus:outline-none bg-slate-50/50 transition font-sans placeholder:font-sans placeholder:text-sm placeholder:font-bold placeholder:text-slate-400 ${
                  birthDateError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-200 focus:border-orange-500'
                }`}
              />
              {birthDateError && (
                <p className="text-[11px] font-bold text-rose-500 mt-1.5 pl-1">
                  ⚠ {birthDateError}
                </p>
              )}
            </div>

            {/* 3. 휴대폰 번호 필드 - 인라인 에러 및 통일된 플레이스홀더 */}
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">
                휴대폰 번호 <span className="text-orange-500">*</span>
              </label>
              <input
                type="tel"
                name="signup_phone_number"
                autoComplete="off"
                inputMode="numeric"
                maxLength={13}
                placeholder="예 : 010-1234-5678"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                onBlur={handlePhoneBlur}
                className={`w-full px-4 py-3 rounded-2xl border-2 text-sm font-bold focus:outline-none bg-slate-50/50 transition font-sans placeholder:font-sans placeholder:text-sm placeholder:font-bold placeholder:text-slate-400 ${
                  phoneError
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-slate-200 focus:border-orange-500'
                }`}
              />
              {phoneError && (
                <p className="text-[11px] font-bold text-rose-500 mt-1.5 pl-1">
                  ⚠ {phoneError}
                </p>
              )}
            </div>

            {/* 4-A. [시니어 모드]: 어르신 전용 초대코드 발급 상자 (1페이지 통합 수직 배치) */}
            {selectedRole === 'SENIOR' && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-slate-800">
                    어르신 전용 초대코드
                  </label>
                  <span className="text-[11px] font-bold text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full">
                    자동 발급
                  </span>
                </div>

                {/* 6자리 초대코드 전용 상자 */}
                <div className="py-4 px-4 bg-orange-50/90 rounded-2xl border-2 border-dashed border-orange-300 text-center">
                  <span className="text-3xl font-black text-orange-600 tracking-widest font-mono select-all">
                    {seniorPairCode}
                  </span>
                </div>

                {/* 복사 및 카카오톡 공유 버튼 */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="py-2.5 px-3 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 active:scale-95 transition flex items-center justify-center gap-1.5"
                  >
                    {isCopied ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{isCopied ? '복사 완료' : '코드 복사'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      alert(
                        `[다정이 가족 연동]\n부모님의 초대코드 [${seniorPairCode}]가 생성되었습니다.\n자녀 앱에서 코드를 입력해주세요!`
                      )
                    }
                    className="py-2.5 px-3 rounded-xl bg-[#FEE500] text-[#191919] text-xs font-black active:scale-95 transition flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>카카오톡 공유</span>
                  </button>
                </div>
              </div>
            )}

            {/* 4-B. [자녀 모드]: 부모님 6자리 초대코드 입력란 (규격 1:1 통일 & 초대코드 요청하기) */}
            {selectedRole === 'GUARDIAN' && (
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div>
                  <div className="mb-1.5">
                    <label className="block text-xs font-black text-slate-800">
                      부모님 6자리 초대코드
                    </label>
                  </div>
                  <input
                    type="tel"
                    name="signup_parent_invite_code"
                    autoComplete="off"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="782914"
                    value={parentInviteCode}
                    onChange={(e) =>
                      setParentInviteCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 text-sm font-mono font-bold tracking-wider focus:border-orange-500 focus:outline-none bg-slate-50/50 placeholder:font-sans placeholder:text-sm placeholder:font-bold placeholder:text-slate-400"
                  />
                </div>

                {/* [부모님께 코드 요청] 버튼: 터치 시 클립보드 복사 및 다정한 토스트 안내 */}
                <button
                  type="button"
                  onClick={handleRequestInviteCode}
                  className="w-full py-2.5 px-3 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 text-xs font-black active:scale-95 transition flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Copy className="w-4 h-4 text-orange-500" />
                  <span>부모님께 코드 요청</span>
                </button>
              </div>
            )}
          </div>

          {/* ========================================================
              [하단 메인 동작 버튼: 56px 대형 오렌지 버튼]
              - 시니어: [가입하기]
              - 자녀: [연결하고 시작하기]
              - 에러 존재 시 버튼 비활성화
              - 하단 GNB와 겹치거나 잘리지 않도록 넉넉한 하단 여백(pb-14) 확보
              ======================================================== */}
          <div className="pt-2 pb-14">
            <button
              type="submit"
              disabled={isSubmitDisabled}
              className={`w-full h-14 font-black text-base rounded-2xl shadow-md transition active:scale-95 flex items-center justify-center ${
                isSubmitDisabled
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-orange-500 hover:bg-orange-600 text-white'
              }`}
            >
              {selectedRole === 'SENIOR'
                ? '가입하기'
                : '연결하고 시작하기'}
            </button>
          </div>
        </form>
      </div>

      {/* ========================================================
          [다정한 토스트 알림: 부모님께 코드 요청 시 노출 - 모바일 프레임 내부 고정]
          ======================================================== */}
      {toastMessage && (
        <div
          className="absolute z-50 bg-orange-500 text-white animate-fade-in flex items-center justify-center pointer-events-none"
          style={{
            position: 'absolute',
            bottom: '24px',
            left: '16px',
            right: '16px',
            borderRadius: '12px',
            padding: '12px 16px',
            backgroundColor: '#F97316',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          }}
        >
          <p
            className="font-bold text-white break-keep m-0"
            style={{
              fontSize: '13px',
              textAlign: 'center',
              lineHeight: '1.4',
            }}
          >
            {toastMessage}
          </p>
        </div>
      )}

      {/* ========================================================
          [완료 팝업: 다정이 브랜드 통합 테마 "다정이와 건강한 일상 시작!"]
          ======================================================== */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-5 animate-fade-in">
          <div className="bg-white rounded-[32px] max-w-sm w-full p-7 text-center shadow-2xl space-y-6 animate-scale-up">
            {/* 1. 다정이 대표 브랜드 로고 (따뜻한 주황색 하트 심볼) */}
            <div className="inline-flex p-4 rounded-3xl bg-orange-100/80 text-orange-500 shadow-md border border-orange-200/60 animate-bounce-subtle">
              <Heart className="w-12 h-12 fill-[#F97316] text-[#F97316]" />
            </div>

            {/* 2 & 3. 안내 텍스트/카카오 연동 삭제 & 메인 카피 문구 변경 */}
            <div className="space-y-1">
              <h4 className="text-2xl font-black text-slate-900 leading-snug">
                다정이와 건강한 일상 시작!
              </h4>
            </div>

            {/* 4. 최하단 CTA 버튼: "시작하기" (56px 대형 주황색 버튼) */}
            <button
              type="button"
              onClick={handleFinishModal}
              className="w-full h-14 bg-orange-500 hover:bg-orange-600 text-white font-black text-base rounded-2xl shadow transition active:scale-95 flex items-center justify-center"
            >
              시작하기
            </button>
          </div>
        </div>
      )}
      {/* ========================================================
          [이미 가입된 휴대폰 번호 중복 방지 모달 (1인 1번호 제한 정책)]
          ======================================================== */}
      {showDuplicateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div
            style={{ borderRadius: '16px' }}
            className="bg-white w-full max-w-sm border border-slate-200 shadow-2xl overflow-hidden p-6 text-center space-y-4 animate-scale-up"
          >
            <div className="w-12 h-12 rounded-full bg-orange-50 text-orange-500 mx-auto flex items-center justify-center border border-orange-200">
              <AlertCircle className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-slate-900 leading-snug">
                이미 가입된 번호입니다
              </h3>
              <p className="text-xs font-bold text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                입력하신 휴대폰 번호(<span className="text-slate-800 font-black">{phone}</span>)로 가입된 계정이 이미 존재합니다.
                <br />
                <span className="text-orange-600 font-black mt-1 inline-block">
                  (1개의 휴대폰 번호당 1회만 가입 가능)
                </span>
              </p>
            </div>

            {/* 버튼 그룹 */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDuplicateModal(false)}
                style={{ borderRadius: '12px' }}
                className="w-2/5 py-3.5 px-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-bold text-xs transition"
              >
                다시 입력하기
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDuplicateModal(false);
                  if (onBack) {
                    onBack();
                  }
                }}
                style={{ borderRadius: '12px' }}
                className="w-3/5 py-3.5 px-3 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-black text-sm shadow-md shadow-orange-500/30 transition flex items-center justify-center gap-1.5"
                autoFocus
              >
                <span>로그인 하러 가기</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
