import React, { useState, useEffect } from 'react';
import { ArrowLeft, MessageCircle, AlertCircle, UserPlus } from 'lucide-react';
import {
  useDajeongStore,
  calculateKoreanAge,
  findRegisteredUser,
  getRegisteredUsers,
  RegisteredUser,
} from '../../store/dajeongStore';
import { syncService } from '../../services/syncService';

interface LoginProps {
  onBack?: () => void;
  onSuccess?: () => void;
  onGoSignup?: () => void;
}

// 휴대폰 앞 3자리 허용 유효 접두사 목록
const VALID_PHONE_PREFIXES = ['010', '011', '016', '017', '018', '019'];

// 카카오 API 키 (REST API 키 및 JavaScript 키)
const KAKAO_REST_API_KEY =
  (import.meta as any).env?.VITE_KAKAO_REST_API_KEY || '5a1c31f089c43cc3de68517c4001ff36';
const KAKAO_JS_KEY =
  (import.meta as any).env?.VITE_KAKAO_JS_KEY || '2d4ee7a10df45ce9a3e6c44f060f19f7';

export const Login: React.FC<LoginProps> = ({
  onBack,
  onSuccess,
  onGoSignup,
}) => {
  const { setRole, updateSeniorProfile, connectSeniorByPairCode, setSeniorsList } = useDajeongStore();
  const currentYear = new Date().getFullYear();

  // 무암호 로그인 필드: 생년월일 & 휴대폰 번호
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');

  // 인라인 에러 메시지
  const [birthDateError, setBirthDateError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  // 미가입 회원 안내 모달 상태
  const [showUnregisteredModal, setShowUnregisteredModal] = useState<boolean>(false);

  // 토스트 안내 메시지
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 카카오 SDK 로딩 상태
  const [isSdkLoading, setIsSdkLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.Kakao && window.Kakao.isInitialized()) {
      return false;
    }
    return true;
  });

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  // 카카오 SDK 초기화
  useEffect(() => {
    if (typeof window !== 'undefined' && window.Kakao) {
      if (!window.Kakao.isInitialized()) {
        try {
          window.Kakao.init(KAKAO_JS_KEY);
        } catch (e) {
          console.error('Kakao init error:', e);
        }
      }
      setIsSdkLoading(false);
      return;
    }

    const scriptId = 'kakao-js-sdk';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
      script.async = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => {
      if (typeof window !== 'undefined' && window.Kakao) {
        if (!window.Kakao.isInitialized()) {
          try {
            window.Kakao.init(KAKAO_JS_KEY);
          } catch (e) {
            console.error('Kakao init error on load:', e);
          }
        }
        setIsSdkLoading(false);
      }
    };

    script.addEventListener('load', handleLoad);
    return () => {
      script?.removeEventListener('load', handleLoad);
    };
  }, []);

  useEffect(() => {
    syncService.syncAll().catch(() => {});
  }, []);

  // 생년월일 포맷터 및 에러 검증
  const handleBirthDateChange = (val: string) => {
    const rawNums = val.replace(/\D/g, '').slice(0, 8);
    let error: string | null = null;

    if (rawNums.length >= 4) {
      const year = parseInt(rawNums.slice(0, 4), 10);
      if (year > currentYear) {
        error = `현재 연도(${currentYear}년) 이하로 입력해 주세요.`;
      }
    }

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
    setLoginError(null);

    let formatted = rawNums;
    if (rawNums.length > 4 && rawNums.length <= 6) {
      formatted = `${rawNums.slice(0, 4)}-${rawNums.slice(4)}`;
    } else if (rawNums.length > 6) {
      formatted = `${rawNums.slice(0, 4)}-${rawNums.slice(4, 6)}-${rawNums.slice(6)}`;
    }

    setBirthDate(formatted);
  };

  // 휴대폰 번호 포맷터 및 접두사 검증
  const handlePhoneChange = (val: string) => {
    const rawNums = val.replace(/\D/g, '').slice(0, 11);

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

    let formatted = rawNums;
    if (rawNums.length <= 3) {
      formatted = rawNums;
    } else if (rawNums.length <= 7) {
      formatted = `${rawNums.slice(0, 3)}-${rawNums.slice(3)}`;
    } else {
      formatted = `${rawNums.slice(0, 3)}-${rawNums.slice(3, 7)}-${rawNums.slice(7)}`;
    }

    setPhone(formatted);
    setLoginError(null);
  };

  // 유효성 검사
  const cleanPhone = phone.replace(/\D/g, '');
  const isPhonePrefixValid =
    cleanPhone.length >= 3 && VALID_PHONE_PREFIXES.includes(cleanPhone.slice(0, 3));
  const isPhoneValid = cleanPhone.length >= 10 && isPhonePrefixValid;
  const cleanBirth = birthDate.replace(/\D/g, '');
  const isBirthValid = cleanBirth.length === 8 && !birthDateError;

  const isSubmitDisabled = !isBirthValid || !isPhoneValid || !!phoneError;

  // 무암호 일반 로그인 처리 (회원가입 완료 사용자만 로그인 허용)
  const handleNormalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!isBirthValid) {
      setBirthDateError('생년월일 8자리를 정확히 입력해 주세요. (예 : 1954-10-25)');
      return;
    }

    if (!isPhoneValid) {
      setPhoneError('휴대폰 번호는 010, 011, 016, 017, 018, 019로 시작해야 합니다.');
      return;
    }

    // 1. 회원가입 완료 사용자 여부 엄격 검증 (로컬스토리지 우선 조회)
    let matchedUser: RegisteredUser | null = findRegisteredUser(birthDate, phone);

    // 로컬스토리지에 없으면 웹/모바일 기기 간 동기화를 위해 서버 DB 원격 조회 시도
    if (!matchedUser) {
      try {
        matchedUser = await syncService.findUserOnServer(birthDate, phone);
      } catch (err) {
        console.warn('서버 원격 유저 조회 중 오류:', err);
      }
    }

    if (!matchedUser) {
      // 회원가입되지 않은 사용자: 로그인 차단 및 안내 모달 노출
      const errorMsg = '가입되지 않은 회원 정보입니다. 회원가입을 먼저 진행해 주세요.';
      setLoginError(errorMsg);
      showToast('⚠ 등록된 회원 정보가 없습니다.');
      setShowUnregisteredModal(true);
      return;
    }

    // 2. 가입된 회원인 경우에만 로그인 처리 진행
    const matchedName = matchedUser.name;
    const matchedRole = matchedUser.role || 'SENIOR';
    const matchedCalendarType = matchedUser.calendarType || 'LUNAR';
    const calculatedAge = calculateKoreanAge(matchedUser.birthDate);

    // 로그인 세션 및 사용자 정보 저장
    if (typeof window !== 'undefined') {
      localStorage.setItem('user_info', JSON.stringify(matchedUser));
      localStorage.setItem(
        'dajeong_auth_session',
        JSON.stringify({
          isLoggedIn: true,
          loginType: 'NORMAL',
          name: matchedName,
          role: matchedRole,
          birthDate: matchedUser.birthDate,
          phone: matchedUser.phone,
          calendarType: matchedCalendarType,
          pairCode: matchedUser.pairCode,
          loginAt: new Date().toISOString(),
        })
      );
    }

    // 스토어 상태 동기화
    setRole(matchedRole);
    if (matchedRole === 'GUARDIAN') {
      updateSeniorProfile({
        guardianName: matchedName,
      });
      if (matchedUser.pairCode) {
        connectSeniorByPairCode(matchedUser.pairCode);
      } else {
        setSeniorsList([]);
      }
    } else {
      // 시니어 로그인 시: 매핑된 자녀가 등록되어 있다면 보호자명 자동 연동, 없으면 빈 값 (기본 김자녀 매핑 방지)
      let mappedGuardianName = '';
      let mappedGuardianList: { id: string; name: string; relation: string; phone: string }[] = [];
      if (matchedUser.pairCode) {
        try {
          const regUsers = getRegisteredUsers();
          const cleanPair = matchedUser.pairCode.replace(/\D/g, '');
          const childUser = regUsers.find(
            (u) => u.role === 'GUARDIAN' && u.pairCode && u.pairCode.replace(/\D/g, '') === cleanPair
          );
          if (childUser) {
            mappedGuardianName = childUser.name;
            mappedGuardianList = [
              {
                id: `g_${childUser.id || Date.now()}`,
                name: childUser.name,
                relation: '자녀',
                phone: childUser.phone || '',
              },
            ];
          }
        } catch {}
      }

      const cleanP = matchedUser.phone.replace(/\D/g, '');
      const cleanB = matchedUser.birthDate.replace(/\D/g, '');
      const seniorId = matchedUser.id || (cleanP && cleanB ? `${cleanP}_${cleanB}` : `senior_${Date.now()}`);

      if (typeof window !== 'undefined') {
        localStorage.setItem('dajeongi_active_senior_id', seniorId);
        localStorage.setItem('dajeongi_current_user_id', seniorId);
      }

      updateSeniorProfile({
        id: seniorId,
        name: matchedName,
        birthDate: matchedUser.birthDate,
        calendarType: matchedCalendarType,
        phone: matchedUser.phone,
        age: calculatedAge,
        pairCode: matchedUser.pairCode,
        guardianName: mappedGuardianName,
        guardianList: mappedGuardianList,
      });
    }

    showToast(`${matchedName}님, 로그인되었습니다! 🧡`);
    try {
      syncService.syncAll().catch(() => {});
    } catch {}
    setTimeout(() => {
      if (onSuccess) {
        onSuccess();
      }
    }, 600);
  };

  // 카카오 로그인 처리 (사용자 등록 REST API 키 기반 표준 OAuth 인가 요청)
  const handleKakaoLogin = () => {
    if (typeof window === 'undefined') return;

    const redirectUri = `${window.location.origin}/signup`;

    showToast('카카오 로그인 페이지로 이동합니다...');
    const oauthUrl = `https://kauth.kakao.com/oauth/authorize?client_id=${KAKAO_REST_API_KEY}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&response_type=code`;
    window.location.href = oauthUrl;
  };

  return (
    <form
      onSubmit={handleNormalLogin}
      className="login-container bg-slate-50 animate-fade-in"
    >
      {/* 플로팅 토스트 메시지 */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-max max-w-[90%] px-5 py-3 rounded-2xl bg-slate-900/90 text-white text-xs font-bold shadow-xl backdrop-blur-sm animate-fade-in flex items-center justify-center gap-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 상단 헤더 */}
      <div className="w-full pb-2 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            if (onBack) {
              onBack();
            } else {
              console.log('스플래시 화면으로 이동');
            }
          }}
          className="min-w-[48px] min-h-[48px] flex items-center justify-center -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition cursor-pointer"
          aria-label="이전 화면으로 이동"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>

        <h2 className="text-base font-black text-slate-800">로그인</h2>
        <div className="w-8" />
      </div>

      {/* 상단/중앙 브랜드 & 캐릭터 & 입력 폼 영역 */}
      <div className="login-content py-2">
        <div className="w-full max-w-sm flex flex-col items-center">
          {/* 상단 다정이 캐릭터 & 환영 타이틀 */}
          <div className="text-center mb-4 flex flex-col items-center">
            <div className="relative mb-2">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-orange-100 border-2 border-orange-200 shadow-sm flex items-center justify-center overflow-hidden">
                <img
                  src="/static/images/characters/boy_wave.png"
                  alt="손흔드는 다정이"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/static/images/dajeongi_character.png';
                  }}
                />
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs shadow-sm">
                ✨
              </div>
            </div>

            <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
              다시 만나서 반가워요!
            </h3>
            <p className="text-xs font-bold text-slate-500 mt-1">
              비밀번호 없이 <span className="text-orange-600 font-black">생년월일과 전화번호</span>로 간편하게 로그인하세요.
            </p>
          </div>

          {/* 무암호 로그인 입력 카드 */}
          <div className="w-full bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3.5 text-left">
            {/* 1. 생년월일 (8자리) 필드 */}
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">
                생년월일 (8자리) <span className="text-orange-500">*</span>
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="예 : 1954-10-25"
                value={birthDate}
                onChange={(e) => handleBirthDateChange(e.target.value)}
                className={`w-full px-4 py-3 rounded-2xl border-2 text-sm font-bold focus:outline-none bg-slate-50/50 transition font-sans placeholder:font-sans placeholder:text-sm placeholder:font-bold placeholder:text-slate-400 ${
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

            {/* 2. 휴대폰 번호 필드 */}
            <div>
              <label className="block text-xs font-black text-slate-800 mb-1.5">
                휴대폰 번호 <span className="text-orange-500">*</span>
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={13}
                placeholder="예 : 010-1234-5678"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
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

            {/* 미가입 회원 경고 인라인 배너 */}
            {loginError && (
              <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-2xl flex items-start gap-2.5 animate-shake">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div className="flex-1 text-xs">
                  <p className="font-black text-rose-700">{loginError}</p>
                  <p className="text-rose-500 font-bold mt-0.5 text-[11px]">
                    아직 가입하지 않으셨다면 회원가입을 먼저 진행해 주세요.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 하단 카카오 로그인 버튼 및 둘러보기 영역 */}
      <div className="login-bottom-action shrink-0 pt-2">
        {/* 유의사항 텍스트 */}
        <div className="text-center pb-1">
          <p className="text-[11.5px] font-bold text-slate-400 leading-relaxed">
            로그인하면 <span className="underline underline-offset-2 text-slate-600">이용약관</span>과{' '}
            <span className="underline underline-offset-2 text-slate-600">개인정보처리방침</span>에 동의하게 됩니다.
          </p>
        </div>

        {/* 일반 로그인 버튼 */}
        <button
          type="submit"
          disabled={isSubmitDisabled}
          className={`w-full h-14 rounded-2xl text-base font-black shadow-md transition flex items-center justify-center gap-2 ${
            isSubmitDisabled
              ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
              : 'bg-orange-500 hover:bg-orange-600 active:scale-98 text-white'
          }`}
        >
          <span>일반 로그인</span>
        </button>

        {/* 구분선 */}
        <div className="flex items-center gap-3 my-0.5">
          <div className="flex-1 h-px bg-slate-200" />
          <span className="text-[11px] font-bold text-slate-400">또는</span>
          <div className="flex-1 h-px bg-slate-200" />
        </div>

        {/* 카카오톡 간편 로그인 버튼 */}
        <button
          type="button"
          onClick={handleKakaoLogin}
          disabled={isSdkLoading}
          className={`w-full h-14 bg-[#FEE500] hover:bg-[#FDD835] active:scale-98 text-[#191919] text-base font-black rounded-2xl shadow-sm transition flex items-center justify-center gap-2.5 ${
            isSdkLoading ? 'opacity-80 cursor-wait' : ''
          }`}
        >
          <MessageCircle className="w-5 h-5 fill-[#191919] text-[#191919]" />
          <span>카카오톡 로그인</span>
        </button>

        {/* 회원가입 링크 */}
        <div className="text-center pt-1 pb-1">
          <span className="text-xs font-bold text-slate-500">아직 다정이 회원이 아니신가요? </span>
          <button
            type="button"
            onClick={() => {
              try {
                sessionStorage.removeItem('temp_signup_prefill');
                sessionStorage.removeItem('temp_user_name');
                localStorage.removeItem('kakao_name');
              } catch {}
              if (onGoSignup) {
                onGoSignup();
              } else {
                console.log('회원가입 화면으로 이동');
              }
            }}
            className="text-xs font-black text-orange-600 hover:text-orange-700 underline underline-offset-4 transition active:opacity-70 ml-1"
          >
            회원가입 하기
          </button>
        </div>
      </div>

      {/* 미가입 회원 안내 모달 팝업 */}
      {showUnregisteredModal && (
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
                가입되지 않은 회원입니다
              </h3>
              <p className="text-xs font-bold text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                다정이 서비스를 이용하시려면 먼저 회원가입을 완료해 주세요!
              </p>
            </div>

            {/* 버튼 그룹 */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowUnregisteredModal(false)}
                style={{ borderRadius: '12px' }}
                className="w-2/5 py-3.5 px-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-bold text-xs transition"
              >
                다시 입력하기
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowUnregisteredModal(false);
                  try {
                    sessionStorage.setItem(
                      'temp_signup_prefill',
                      JSON.stringify({ birthDate, phone })
                    );
                  } catch {}
                  if (onGoSignup) {
                    onGoSignup();
                  }
                }}
                style={{ borderRadius: '12px' }}
                className="w-3/5 py-3.5 px-3 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-black text-sm shadow-md shadow-orange-500/30 transition flex items-center justify-center gap-1.5"
                autoFocus
              >
                <UserPlus className="w-4 h-4" />
                <span>회원가입 하러 가기</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
