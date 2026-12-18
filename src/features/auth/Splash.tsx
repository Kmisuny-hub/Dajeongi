import React, { useEffect, useState, useRef } from 'react';
import {
  MessageCircle,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';

declare global {
  interface Window {
    Kakao: any;
  }
}

export interface SplashProps {
  onStartWithKakao?: (nickname?: string) => void;
  onStartWithNormal: () => void;
  onGoLogin?: () => void;
}

// 카카오 API 키 (환경변수 또는 사용자 등록 REST API 키)
const KAKAO_REST_API_KEY =
  (import.meta as any).env?.VITE_KAKAO_REST_API_KEY || '5a1c31f089c43cc3de68517c4001ff36';
const KAKAO_JS_KEY =
  (import.meta as any).env?.VITE_KAKAO_JS_KEY || '2d4ee7a10df45ce9a3e6c44f060f19f7';

interface SplashSlide {
  badge: string;
  badgeColor: string;
  titlePrefix?: string;
  titleHighlight: string;
  titleSuffix?: string;
  description: string;
  characterImg: string;
  characterAlt: string;
  featureTip: string;
  glowColor: string;
  spotlightBg: string;
}

const SPLASH_SLIDES: SplashSlide[] = [
  {
    badge: '어르신의 고민, 자녀의 걱정',
    badgeColor: 'bg-rose-50 text-rose-600 border-rose-200/80',
    titlePrefix: '“',
    titleHighlight: '어르신은 놓치고,\n자녀는 지칩니다.',
    titleSuffix: '”',
    description:
      '작고 빼곡한 안내문 글씨, 헷갈리는 약 복용 시간...\n이제 부모님과 자녀 모두를 위해\n‘다정이’가 매일 따뜻하게 챙겨드릴게요.',
    characterImg: '/static/images/characters/boy_worry.png',
    characterAlt: '걱정하는 다정이',
    featureTip: '고령층 86%가 만성질환으로 평균 2.2개의 약을 복용 중입니다',
    glowColor: 'bg-rose-400/20',
    spotlightBg: 'from-rose-50/50 via-orange-50/30 to-white',
  },
  {
    badge: '스마트한 AI 일정 스캔',
    badgeColor: 'bg-sky-50 text-sky-600 border-sky-200/80',
    titlePrefix: '복잡한 약봉투와 병원 안내문,\n',
    titleHighlight: '사진 한 장으로 끝!',
    titleSuffix: '',
    description:
      '약봉투나 병원 안내문을 찰칵 찍기만 하세요.\n복약 시간과 다음 진료일을 AI가 자동으로 읽어\n달력에 쏙 등록해 드려요.',
    characterImg: '/static/images/characters/boy_surprised.png',
    characterAlt: '놀라워하는 다정이',
    featureTip: '어르신은 복잡한 입력 없이 ‘찍기’만 하시면 됩니다',
    glowColor: 'bg-sky-400/20',
    spotlightBg: 'from-sky-50/50 via-blue-50/30 to-white',
  },
  {
    badge: '다정한 목소리 알림 & 가족 안심',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200/80',
    titlePrefix: '다정한 목소리 알람으로\n',
    titleHighlight: '온 가족 안심',
    titleSuffix: '',
    description:
      '“약 드실 시간이에요!”\n어르신은 큰 버튼 한 번으로 복약 완료,\n자녀는 멀리서도 안심 리포트로 확인할 수 있어요.',
    characterImg: '/static/images/characters/boy_smile.png',
    characterAlt: '활짝 웃는 다정이',
    featureTip: '어르신은 ‘찍고 누르기’만, 자녀는 ‘확인’만 하면 됩니다',
    glowColor: 'bg-orange-400/20',
    spotlightBg: 'from-amber-50/60 via-orange-50/40 to-white',
  },
];

export const Splash: React.FC<SplashProps> = ({
  onStartWithNormal,
  onGoLogin,
}) => {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 터치 스와이프 제스처
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // 카카오 SDK 로딩 상태 관리
  const [isSdkLoading, setIsSdkLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.Kakao && window.Kakao.isInitialized()) {
      return false;
    }
    return true;
  });

  // 카카오 SDK 동적 안전 로딩 및 초기화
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

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  // 카카오 간편 로그인 (사용자 콘솔에 등록된 REST API 키 기반 표준 OAuth 인가 요청)
  const handleKakaoLogin = () => {
    if (typeof window === 'undefined') return;

    const redirectUri = `${window.location.origin}/signup`;

    showToast('카카오 로그인 페이지로 이동합니다...');
    const oauthUrl = `https://kauth.kakao.com/oauth/authorize?client_id=${KAKAO_REST_API_KEY}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&response_type=code`;
    window.location.href = oauthUrl;
  };

  const handleNormalStart = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('temp_user_name');
      localStorage.removeItem('kakao_name');
    }
    onStartWithNormal();
  };

  // 스와이프 핸들러
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const diff = touchStartX.current - touchEndX.current;
    if (diff > 45 && currentStep < SPLASH_SLIDES.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else if (diff < -45 && currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const currentSlide = SPLASH_SLIDES[currentStep];

  return (
    <div
      className="relative h-full min-h-[720px] bg-white flex flex-col justify-between p-5 py-6 select-none transition-colors duration-500 overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* 최신 앱스토어 트렌드: 은은한 앰비언트 글로우 블러 백그라운드 */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        <div
          className={`absolute -top-20 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full blur-3xl opacity-60 transition-all duration-700 ${currentSlide.glowColor}`}
        />
        <div className="absolute bottom-10 -right-10 w-80 h-80 rounded-full bg-orange-200/30 blur-3xl pointer-events-none" />
      </div>

      {/* 플로팅 토스트 UI */}
      {toastMessage && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 w-max max-w-[90%] px-5 py-3 rounded-2xl bg-slate-900/90 text-white text-xs font-bold shadow-xl backdrop-blur-sm animate-fade-in flex items-center justify-center gap-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* =========================================================
          [1. 상단 내비게이션: 정제된 브랜드 로고 & 미니멀 스킵 버튼]
          ========================================================= */}
      <div className="w-full flex items-center justify-between pt-1 z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-orange-500 text-white flex items-center justify-center font-black text-sm shadow-sm shadow-orange-500/20">
            🧡
          </div>
          <span className="text-lg font-black text-slate-900 tracking-tight">다정이</span>
        </div>

        {currentStep < SPLASH_SLIDES.length - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentStep(SPLASH_SLIDES.length - 1)}
            className="text-xs font-bold text-slate-400 hover:text-slate-700 px-3 py-1.5 rounded-full hover:bg-slate-100 transition active:scale-95"
          >
            건너뛰기
          </button>
        ) : (
          <div className="text-[11px] font-black text-orange-600 bg-orange-50 border border-orange-200/60 px-2.5 py-1 rounded-full">
            시니어 맞춤 케어
          </div>
        )}
      </div>

      {/* =========================================================
          [2. 중앙 히어로 비주얼: 얼굴 중심으로 크게 줌인된 다정이 캐릭터]
          ========================================================= */}
      <div className="flex-1 flex flex-col items-center justify-center text-center my-3 z-10">
        {/* 상단 트렌디 마이크로 뱃지 */}
        <div className="mb-3 animate-fade-in">
          <span
            className={`text-[11.5px] font-black px-3.5 py-1.5 rounded-full border shadow-2xs backdrop-blur-sm transition-all duration-300 ${currentSlide.badgeColor}`}
          >
            {currentSlide.badge}
          </span>
        </div>

        {/* 대형 캐릭터 뷰포트 (얼굴 중심 대폭 확대) */}
        <div className="relative my-2 flex items-center justify-center">
          {/* 캐릭터 백드롭 팟 (처음 크기 대비 1/4 수준의 최적 확대 비율 적용) */}
          <div
            className={`w-48 h-48 sm:w-52 sm:h-52 rounded-[32px] bg-gradient-to-b ${currentSlide.spotlightBg} p-3 shadow-lg shadow-slate-200/60 border border-white/90 flex items-center justify-center overflow-hidden relative backdrop-blur-md transition-all duration-500`}
          >
            {/* 내부 미세 은은한 조명 */}
            <div className="absolute inset-0 bg-radial from-white/80 via-transparent to-transparent pointer-events-none" />

            {/* 
              [다정이 캐릭터 확대 비율 조정]:
              처음 크기 대비 1/4 수준의 확대(약 12~14% 확대: scale-[1.13])를 적용하여
              얼굴과 표정이 한눈에 들어오면서도 캐릭터의 상반신과 명찰이 자연스럽고 균형감 있게 보이도록 세팅
            */}
            <img
              src={currentSlide.characterImg}
              alt={currentSlide.characterAlt}
              className="w-full h-full object-contain object-top scale-[1.14] translate-y-1 transition-transform duration-500 ease-out drop-shadow-sm select-none pointer-events-none"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/static/images/dajeongi_character.png';
              }}
            />

            {/* 하단 글래스 미니 태그 */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-md px-3 py-0.5 rounded-full border border-slate-200/60 shadow-2xs flex items-center gap-1 text-[11px] font-black text-slate-800">
              <Sparkles className="w-3 h-3 text-orange-500 fill-orange-500" />
              <span>다정이</span>
            </div>
          </div>
        </div>

        {/* 메인 타이틀 (최신 볼드 타이포그래피) */}
        <div className="mt-3.5 mb-2 px-2">
          <h2 className="text-[22px] sm:text-[24px] font-black text-slate-900 leading-[1.3] whitespace-pre-line tracking-tight">
            {currentSlide.titlePrefix}
            <span className="text-orange-500">{currentSlide.titleHighlight}</span>
            {currentSlide.titleSuffix}
          </h2>
        </div>

        {/* 설명 서브텍스트 */}
        <p className="text-[13px] sm:text-[14px] font-bold text-slate-500 leading-relaxed whitespace-pre-line max-w-xs mb-3.5">
          {currentSlide.description}
        </p>

        {/* 최신 인포 칩 카드 */}
        <div className="bg-slate-50/80 backdrop-blur-xs border border-slate-200/60 rounded-2xl px-3.5 py-2 max-w-xs shadow-2xs">
          <p className="text-[11px] font-black text-slate-700 flex items-center justify-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span>{currentSlide.featureTip}</span>
          </p>
        </div>
      </div>

      {/* =========================================================
          [3. 하단 도크: iOS 스타일 알약 인디케이터 + 56px 규격 통일 버튼]
          ========================================================= */}
      <div className="w-full space-y-3.5 z-10">
        {/* 알약형 프로그레스 인디케이터 */}
        <div className="flex justify-center items-center gap-1.5">
          {SPLASH_SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentStep(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                currentStep === idx ? 'w-7 bg-orange-500 shadow-xs' : 'w-1.5 bg-slate-200'
              }`}
              aria-label={`페이지 ${idx + 1}`}
            />
          ))}
        </div>

        {/* 
          버튼 영역:
          Signup.tsx 및 Login.tsx와 완벽히 동일한 'h-14 (56px) rounded-2xl' 규격 적용
        */}
        {currentStep < SPLASH_SLIDES.length - 1 ? (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={currentStep === 0}
              onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
              className={`h-14 w-14 rounded-2xl border-2 border-slate-200 bg-white flex items-center justify-center text-slate-600 transition shrink-0 ${
                currentStep === 0 ? 'opacity-30 cursor-not-allowed' : 'active:scale-95 hover:bg-slate-50'
              }`}
              aria-label="이전"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentStep((prev) => prev + 1)}
              className="flex-1 h-14 bg-orange-500 hover:bg-orange-600 active:scale-[0.98] text-white font-black text-base rounded-2xl shadow-md shadow-orange-500/20 transition flex items-center justify-center gap-2"
            >
              <span>다음으로</span>
              <ChevronRight className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 pt-1 animate-fade-in">
            {/* [메인 1] 카카오 1초 간편 시작 (h-14 규격 통일) */}
            <button
              type="button"
              onClick={handleKakaoLogin}
              disabled={isSdkLoading}
              className={`w-full h-14 bg-[#FEE500] hover:bg-[#FDD835] active:scale-[0.98] text-[#191919] text-base font-black rounded-2xl shadow-sm transition flex items-center justify-center gap-2.5 ${
                isSdkLoading ? 'opacity-80 cursor-wait' : ''
              }`}
            >
              <MessageCircle className="w-5 h-5 fill-[#191919] text-[#191919]" />
              <span>카카오 1초 간편 시작</span>
            </button>

            {/* [메인 2] 회원가입 시작하기 (h-14 규격 통일) */}
            <button
              type="button"
              onClick={handleNormalStart}
              className="w-full h-14 bg-orange-500 hover:bg-orange-600 active:scale-[0.98] text-white text-base font-black rounded-2xl shadow-md shadow-orange-500/20 transition flex items-center justify-center gap-2"
            >
              <span>회원가입 시작하기</span>
              <ArrowRight className="w-5 h-5 stroke-[2.5]" />
            </button>

            {/* [보조] 로그인하기 링크 */}
            <div className="text-center pt-1 pb-0.5">
              <span className="text-xs font-bold text-slate-400">이미 계정이 있으신가요? </span>
              <button
                type="button"
                onClick={() => {
                  if (onGoLogin) {
                    onGoLogin();
                  } else {
                    alert('로그인 화면으로 이동합니다');
                  }
                }}
                className="text-xs font-black text-orange-600 hover:text-orange-700 underline underline-offset-4 transition active:opacity-70 ml-1"
              >
                로그인하기
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
