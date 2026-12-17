import React, { useEffect, useRef } from 'react';

export interface InAppPushBannerProps {
  isOpen: boolean;
  onClose: () => void;
  onBannerClick: () => void;
  title?: string;
  body?: string;
  autoCloseMs?: number;
}

/**
 * [iOS 사파리 대응 가상 인앱 푸시 배너 컴포넌트]
 * - iOS Safari 등 Notification API 미지원 환경에서도
 *   "푸시 도착 -> 푸시 터치 -> 전체화면 알람 모달 오픈" 흐름을 실감나게 시연
 * - 5초 후 자동 퇴장, 터치 시 전체화면 알람 모달 실행
 */
export const InAppPushBanner: React.FC<InAppPushBannerProps> = ({
  isOpen,
  onClose,
  onBannerClick,
  title = '[복약 알림] 어머님 복용 알림 시간',
  body = '약 드실 시간이에요! 터치하여 확인해 주세요.',
  autoCloseMs = 5000,
}) => {
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        onClose();
      }, autoCloseMs);
    } else {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [isOpen, onClose, autoCloseMs]);

  const handleClick = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    onClose();
    onBannerClick();
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleClick();
        }
      }}
      style={{
        position: 'fixed',
        top: '12px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '92%',
        maxWidth: '380px',
        zIndex: 10001,
        background: 'rgba(30, 41, 59, 0.95)',
        backdropFilter: 'blur(12px)',
        borderRadius: '16px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)',
      }}
      className="p-3.5 text-slate-100 cursor-pointer select-none transition-all duration-300 active:scale-[0.98] animate-in fade-in slide-in-from-top-4"
    >
      {/* 상단 앱 정보 및 시간 */}
      <div className="flex items-center justify-between pb-1.5">
        <div className="flex items-center gap-1.5">
          <span className="flex items-center justify-center w-5 h-5 rounded-md bg-orange-500 text-white text-xs">
            💊
          </span>
          <span className="text-xs font-bold text-slate-200 tracking-tight">다정이</span>
        </div>
        <span className="text-[11px] text-slate-400 font-medium">지금</span>
      </div>

      {/* 푸시 본문 */}
      <div className="space-y-0.5">
        <h4 className="text-[13px] font-black text-white leading-snug">{title}</h4>
        <p className="text-xs text-slate-300 leading-normal">{body}</p>
      </div>

      {/* 하단 제스처 인디케이터 바 */}
      <div className="flex justify-center pt-2">
        <div className="w-10 h-1 rounded-full bg-slate-600/70" />
      </div>
    </div>
  );
};

export default InAppPushBanner;
