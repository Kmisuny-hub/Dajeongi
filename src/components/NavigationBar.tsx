import React from 'react';
import { Home, Pill, SquarePlus, User } from 'lucide-react';

export interface NavigationBarProps {
  currentTab?: string;
  onTabChange?: (tab: string) => void;
  role?: any;
  onOpenRegister?: () => void;
}

/**
 * 시니어 / 보호자 홈 공통 하단 GNB
 * - 하단 GNB 표준 규격: h-[76px] min-h-[76px] max-h-[76px] px-3
 * - 순서: 홈 | 약 | 병원 | 계정/설정
 * - flex-shrink-0 w-full z-20 으로 화면 최하단에 자연스럽게 고정
 */
export const NavigationBar: React.FC<NavigationBarProps> = ({
  currentTab = 'home',
  onTabChange,
}) => {
  const navItems = [
    { id: 'home', label: '홈', icon: Home },
    { id: 'medicine', label: '약', icon: Pill },
    { id: 'hospital', label: '병원', icon: SquarePlus },
    { id: 'settings', label: '계정/설정', icon: User },
  ];

  return (
    <nav className="flex-shrink-0 w-full z-20 bg-white border-t border-slate-200 px-3 h-[calc(76px+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] flex items-center justify-around shadow-lg">
      {navItems.map((item) => {
        const IconComponent = item.icon;
        const isActive =
          currentTab === item.id ||
          (item.id === 'settings' && currentTab === 'account_settings');

        return (
          <button
            key={item.id}
            onClick={() => onTabChange?.(item.id)}
            className={`flex-1 h-full flex flex-col items-center justify-center transition-colors cursor-pointer active:scale-95 ${
              isActive
                ? 'text-slate-900 font-black'
                : 'text-slate-400 hover:text-slate-600 font-semibold'
            }`}
            title={item.label}
          >
            <IconComponent className={`w-7 h-7 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className={`text-[12px] sm:text-[13px] mt-1 ${isActive ? 'font-black' : 'font-semibold'}`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

export default NavigationBar;
