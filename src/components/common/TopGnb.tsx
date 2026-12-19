import React, { useState, useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useDajeongStore } from '../../store/dajeongStore';
import { UserRole } from '../../types';

export interface TopGnbProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  titleAlign?: 'center' | 'left';
  showBack?: boolean;
  backText?: string;
  onBack?: () => void;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  className?: string;
}

/**
 * 로그인/회원가입 시 저장된 유저의 실제 이름 조회 함수
 */
function getActualUserName(
  currentRole: UserRole,
  storeSeniorName?: string,
  storeGuardianName?: string
): string {
  if (typeof window === 'undefined') {
    return currentRole === 'SENIOR' ? '어르신' : '보호자';
  }

  let session: any = null;
  let user: any = null;
  try {
    const sessionStr = localStorage.getItem('dajeong_auth_session');
    if (sessionStr) session = JSON.parse(sessionStr);
    const userStr = localStorage.getItem('user_info');
    if (userStr) user = JSON.parse(userStr);
  } catch {}

  if (currentRole === 'SENIOR') {
    // 1. 시니어 역할로 로그인된 세션 정보 우선 확인
    if (session?.role === 'SENIOR' && session?.name && typeof session.name === 'string' && session.name.trim()) {
      return session.name.trim();
    }
    if (user?.role === 'SENIOR' && user?.name && typeof user.name === 'string' && user.name.trim()) {
      return user.name.trim();
    }
    // 2. 현재 스토어에 바인딩된 시니어 이름
    if (storeSeniorName && typeof storeSeniorName === 'string' && storeSeniorName.trim()) {
      return storeSeniorName.trim();
    }
    // 3. 역할 불일치 시 세션/유저의 일반 이름 폴백 (단, 보호자 정보가 아닌 경우)
    if (session?.name && typeof session.name === 'string' && session.name.trim() && session.role !== 'GUARDIAN') {
      return session.name.trim();
    }
    if (user?.name && typeof user.name === 'string' && user.name.trim() && user.role !== 'GUARDIAN') {
      return user.name.trim();
    }
    return '어르신';
  } else {
    // GUARDIAN (보호자) 모드: 보호자 본인 이름 (예: 김자녀)
    // 1. 보호자 역할로 로그인된 세션 정보 우선 확인
    if (session?.role === 'GUARDIAN' && session?.name && typeof session.name === 'string' && session.name.trim()) {
      return session.name.trim();
    }
    if (user?.role === 'GUARDIAN' && user?.name && typeof user.name === 'string' && user.name.trim()) {
      return user.name.trim();
    }
    // 2. 스토어의 guardianName이 유효하게 지정된 경우
    if (storeGuardianName && typeof storeGuardianName === 'string' && storeGuardianName.trim() && storeGuardianName !== '보호자') {
      return storeGuardianName.trim();
    }
    // 3. 보호자 본인 기본 이름: '김자녀'
    return '김자녀';
  }
}

/**
 * [표준 공통 TopGnb 컴포넌트]
 * - 상단 GNB 표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-3 sticky top-0 z-30
 * - 48px 이상 터치 타겟 규격 준수
 * - 18~20px 볼드 타이포그래피 표준화
 * - 홈 화면, 상세 화면, 등록 화면, 설정 화면 등 전 화면 상단 고정(Sticky) 완벽 지원
 */
export const TopGnb: React.FC<TopGnbProps> = ({
  title,
  subtitle,
  icon,
  titleAlign,
  showBack = false,
  backText,
  onBack,
  leftAction,
  rightAction,
  className = '',
}) => {
  const { role, senior } = useDajeongStore();

  const [displayName, setDisplayName] = useState<string>(() => {
    return getActualUserName(role, senior?.name, senior?.guardianName);
  });

  useEffect(() => {
    const syncUserName = () => {
      const actualName = getActualUserName(role, senior?.name, senior?.guardianName);
      setDisplayName(actualName);
    };

    syncUserName();

    window.addEventListener('dajeongi_store_update', syncUserName);
    window.addEventListener('storage', syncUserName);
    return () => {
      window.removeEventListener('dajeongi_store_update', syncUserName);
      window.removeEventListener('storage', syncUserName);
    };
  }, [role, senior?.name, senior?.guardianName]);

  // title이 명시되지 않은 경우(홈 화면 등) 기본 유저 이름 표시
  const isHomeHeader = !title && !showBack && !leftAction;
  const isLeftLayout = titleAlign === 'left' || Boolean(icon) || isHomeHeader;

  // 홈 화면 유저 호칭: "일자녀" -> "일자녀님", "박할매" -> "박할매님" 등 '님' 호칭 보정
  const formattedDisplayName = displayName.endsWith('님') ? displayName : `${displayName}님`;

  return (
    <header className={`top-gnb-container ${className}`}>
      {/* 1. 좌측 영역 */}
      <div className="top-gnb-left">
        {leftAction ? (
          leftAction
        ) : (
          <>
            {showBack && (
              <button
                type="button"
                className="top-gnb-icon-btn"
                onClick={onBack}
                aria-label="이전 화면으로 가기"
                title="홈으로"
              >
                <ChevronLeft className="w-6 h-6 text-slate-800 stroke-[2.5]" />
                {backText && <span className="top-gnb-back-text">{backText}</span>}
              </button>
            )}

            {/* 홈 화면 모드: 다정이 캐릭터(누끼/투명 배경) + "OOO님" + 역할 뱃지 */}
            {isHomeHeader && (
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-orange-100 to-amber-50 border border-orange-200/80 p-0.5 flex items-center justify-center shadow-xs flex-shrink-0">
                  <img
                    src="/static/images/dajeongi_character_transparent.png"
                    alt="다정이 캐릭터"
                    className="w-full h-full object-contain filter drop-shadow-xs"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/static/images/dajeongi_character.png';
                    }}
                  />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-[20px] sm:text-[22px] font-black text-slate-900 tracking-tight leading-tight">
                      {formattedDisplayName}
                    </h1>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10.5px] font-black bg-orange-100 text-orange-700 border border-orange-200/60 leading-none">
                      {role === 'SENIOR' ? '어르신' : '보호자'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 일반 좌측 정렬 모드: 아이콘 및 타이틀 */}
            {!isHomeHeader && isLeftLayout && (
              <div className="flex items-center gap-2.5">
                {icon && <div className="flex-shrink-0">{icon}</div>}
                <div>
                  <h1 className="top-gnb-title">
                    {title || displayName}
                  </h1>
                  {subtitle && <p className="top-gnb-subtitle">{subtitle}</p>}
                </div>
              </div>
            )}

            {/* 중앙 정렬 모드에서 뒤로가기 버튼이 없을 때 좌우 48px 대칭 여백 유지 */}
            {!isHomeHeader && !isLeftLayout && !showBack && (
              <div className="top-gnb-placeholder" />
            )}
          </>
        )}
      </div>

      {/* 2. 중앙 영역 (중앙 정렬 모드인 경우) */}
      <div className="top-gnb-center">
        {!isLeftLayout && title && (
          <div>
            <h1 className="top-gnb-title">{title}</h1>
            {subtitle && <p className="top-gnb-subtitle">{subtitle}</p>}
          </div>
        )}
      </div>

      {/* 3. 우측 액션 영역 */}
      <div className="top-gnb-right">
        {rightAction ? rightAction : <div className="top-gnb-placeholder" />}
      </div>
    </header>
  );
};

export default TopGnb;
