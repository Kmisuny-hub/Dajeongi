import React, { useEffect, useState } from 'react';
import { Heart, MessageCircle } from 'lucide-react';

declare global {
  interface Window {
    Kakao: any;
  }
}

interface SplashProps {
  onStartWithKakao?: (nickname?: string) => void;
  onStartWithNormal: () => void;
}

// 카카오 JavaScript 키
const KAKAO_JS_KEY = '2d4ee7a10df45ce9a3e6c44f060f19f7';

export const Splash: React.FC<SplashProps> = ({
  onStartWithKakao: _onStartWithKakao,
  onStartWithNormal,
}) => {
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 카카오 SDK 로딩 상태 관리 (이미 초기화되어 있다면 즉시 false)
  const [isSdkLoading, setIsSdkLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.Kakao && window.Kakao.isInitialized()) {
      return false;
    }
    return true;
  });

  // 카카오 SDK 동적 안전 로딩 및 초기화
  useEffect(() => {
    // 1. 이미 window.Kakao가 존재하고 초기화되어 있다면 즉시 로딩 해제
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

    // 2. window.Kakao 객체가 없을 경우 동적 스크립트 태그 생성 및 주입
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

    const handleError = () => {
      console.warn('카카오 SDK 스크립트 로드 실패');
      setIsSdkLoading(false);
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);

    // 3. 스크립트가 이미 브라우저에 캐시되어 로드 이벤트를 놓쳤을 경우를 대비한 폴링 (100ms, 최대 3초)
    const interval = setInterval(() => {
      if (typeof window !== 'undefined' && window.Kakao) {
        if (!window.Kakao.isInitialized()) {
          try {
            window.Kakao.init(KAKAO_JS_KEY);
          } catch (e) {
            console.error('Kakao init error on interval:', e);
          }
        }
        setIsSdkLoading(false);
        clearInterval(interval);
      }
    }, 100);

    const timeout = setTimeout(() => {
      clearInterval(interval);
      setIsSdkLoading(false);
    }, 3000);

    return () => {
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, []);

  // 토스트 안내 메시지 표시 (3초 후 자동 소멸)
  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  // 카카오 간편 로그인 실행 (카카오 표준 authorize 리디렉션 방식)
  const handleKakaoLogin = () => {
    if (typeof window === 'undefined') {
      return;
    }

    const redirectUri = `${window.location.origin}/signup`;

    // 1. SDK 초기화 방어
    if (window.Kakao && !window.Kakao.isInitialized()) {
      try {
        window.Kakao.init(KAKAO_JS_KEY);
      } catch (e) {
        console.error('Kakao init error:', e);
      }
    }

    // 2. 카카오 표준 authorize 메서드 호출 (팝업 차단 없고 모바일 호환 완벽)
    if (window.Kakao && window.Kakao.Auth && typeof window.Kakao.Auth.authorize === 'function') {
      try {
        window.Kakao.Auth.authorize({
          redirectUri,
        });
        return;
      } catch (err: any) {
        console.error('Kakao.Auth.authorize error:', err);
      }
    }

    // 3. 대체 방어책: SDK 미완료 또는 예외 발생 시 표준 카카오 OAuth URL로 안전하게 직접 이동
    showToast('카카오 로그인 페이지로 이동합니다...');
    const oauthUrl = `https://kauth.kakao.com/oauth/authorize?client_id=${KAKAO_JS_KEY}&redirect_uri=${encodeURIComponent(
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

  return (
    <div className="relative h-full min-h-[720px] bg-[#F8FAFC] flex flex-col justify-between p-6 py-10 select-none animate-fade-in">
      {/* 부드러운 토스트 UI (상단 플로팅 알림) */}
      {toastMessage && (
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 w-max max-w-[90%] px-5 py-3 rounded-2xl bg-slate-900/90 text-white text-xs font-bold shadow-xl backdrop-blur-sm animate-fade-in flex items-center justify-center gap-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 상단 빈 공간 밸런서 */}
      <div className="w-full h-4" />

      {/* 중앙 브랜드 비주얼 */}
      <div className="flex flex-col items-center text-center space-y-6">
        {/* 주황색 하트 가족 케어 그래픽 아이콘 */}
        <div className="relative">
          <div className="w-24 h-24 rounded-3xl bg-orange-100/80 flex items-center justify-center shadow-md border border-orange-200/60 animate-bounce-subtle">
            <Heart className="w-13 h-13 text-[#F97316] fill-[#F97316]" />
          </div>
          {/* 따뜻한 빛 효과 배지 */}
          <div className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-orange-400 text-white flex items-center justify-center text-xs shadow-sm">
            ✨
          </div>
        </div>

        {/* 서비스명 및 슬로건 */}
        <div className="space-y-3">
          <h1 className="text-[32px] font-bold text-[#F97316] tracking-tight leading-tight">
            다정이
          </h1>
          <p className="text-[18px] font-medium text-slate-600 leading-relaxed whitespace-pre-line">
            {'부모님과 자녀를 잇는\n따뜻한 복약 동행'}
          </p>
        </div>
      </div>

      {/* 하단 2가지 시작 버튼 분기 */}
      <div className="w-full space-y-4">
        {/* [메인 버튼] 카카오 1초 간편 시작 */}
        <button
          type="button"
          onClick={handleKakaoLogin}
          disabled={isSdkLoading}
          className={`w-full h-14 bg-[#FEE500] hover:bg-[#FDD835] active:scale-95 text-[#191919] text-[18px] font-bold rounded-2xl shadow-sm transition flex items-center justify-center gap-2.5 ${
            isSdkLoading ? 'opacity-80 cursor-wait' : ''
          }`}
        >
          <MessageCircle className="w-6 h-6 fill-[#191919] text-[#191919]" />
          <span>카카오 1초 간편 시작</span>
        </button>

        {/* [서브 버튼] 일반 정보로 시작하기 */}
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={handleNormalStart}
            className="text-[15px] font-medium text-[#64748B] hover:text-slate-800 underline underline-offset-4 py-1.5 px-3 rounded-lg transition active:opacity-70"
          >
            일반 정보로 시작하기
          </button>
        </div>
      </div>
    </div>
  );
};
