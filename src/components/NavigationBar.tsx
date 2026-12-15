import React from 'react';
import { Home, Pill, SquarePlus } from 'lucide-react';

export interface NavigationBarProps {
  currentTab?: string;
  onTabChange?: (tab: string) => void;
  role?: any;
  onOpenRegister?: () => void;
}

/**
 * [후보 1번] 와이어프레임 맞춤 캐릭터 SVG (동글동글 웃는 두 얼굴)
 * - 시니어와 보호자가 정답게 나란히 웃고 있는 아기자기한 캐릭터 아이콘
 * - strokeWidth와 strokeColor를 Lucide 규격(currentColor)에 완벽 동기화
 */
const CuteDuoIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* 왼쪽 친구 (앞머리와 방긋 미소) */}
    <circle cx="8" cy="9.5" r="4" />
    <path d="M5.5 7.5c1.5-1 3.5-1 5 0" />
    <circle cx="6.8" cy="9.5" r="0.4" fill="currentColor" />
    <circle cx="9.2" cy="9.5" r="0.4" fill="currentColor" />
    <path d="M6.8 11.2c.7.8 1.7.8 2.4 0" />
    <path d="M3.5 19.5c0-3 2-4.5 4.5-4.5s4.5 1.5 4.5 4.5" />

    {/* 오른쪽 친구 (양갈래 머리와 방긋 미소) */}
    <circle cx="16" cy="11.5" r="3.8" />
    <path d="M12.2 10.5c-.8.5-1 1.5-.7 2.2" />
    <path d="M19.8 10.5c.8.5 1 1.5.7 2.2" />
    <circle cx="14.8" cy="11.5" r="0.4" fill="currentColor" />
    <circle cx="17.2" cy="11.5" r="0.4" fill="currentColor" />
    <path d="M14.8 13c.7.7 1.7.7 2.4 0" />
    <path d="M12 20c.5-2.2 2-3.5 4-3.5s3.5 1.3 4 3.5" />
  </svg>
);

/**
 * [개발자 A 전담 영역] 시니어 / 보호자 홈 공통 하단 GNB
 * - 순서: 홈 | 약 | 병원 | 계정/설정
 * - fixed bottom-0 w-full md:max-w-[430px] z-20 으로 하단 고정
 * - pb-[max(0.5rem,env(safe-area-inset-bottom))] 적용으로 모바일 툴바 및 홈바 겹침 방지
 */
export const NavigationBar: React.FC<NavigationBarProps> = ({
  currentTab = 'home',
  onTabChange,
}) => {
  const navItems = [
    { id: 'home', label: '홈', icon: Home },
    { id: 'medicine', label: '약', icon: Pill },
    { id: 'hospital', label: '병원', icon: SquarePlus },
    { id: 'settings', label: '계정/설정', icon: CuteDuoIcon },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 mx-auto w-full md:max-w-[430px] z-20 bg-white border-t border-slate-200 px-3 py-2 flex items-center justify-around shadow-lg pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {navItems.map((item) => {
        const IconComponent = item.icon;
        const isActive =
          currentTab === item.id ||
          (item.id === 'settings' && currentTab === 'account_settings');

        return (
          <button
            key={item.id}
            onClick={() => onTabChange?.(item.id)}
            className={`flex-1 flex flex-col items-center justify-center py-1 transition-colors cursor-pointer active:scale-95 ${
              isActive
                ? 'text-slate-900 font-black'
                : 'text-slate-400 hover:text-slate-600 font-semibold'
            }`}
            title={item.label}
          >
            <IconComponent className={`w-7 h-7 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[12px] sm:text-[13px] mt-1 font-bold">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default NavigationBar;
