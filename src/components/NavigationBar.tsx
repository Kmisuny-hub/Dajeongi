import React from 'react';
import { Home, Camera, BarChart3, Users, PlusCircle } from 'lucide-react';
import { UserRole } from '../types';

interface NavigationBarProps {
  role: UserRole;
  currentTab: string;
  onTabChange: (tab: string) => void;
  onOpenRegister: () => void;
}

export const NavigationBar: React.FC<NavigationBarProps> = ({
  role,
  currentTab,
  onTabChange,
  onOpenRegister,
}) => {
  if (role === 'SENIOR') {
    return (
      <nav className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-6 py-2.5 flex items-center justify-between z-20 shadow-lg">
        <button
          onClick={() => onTabChange('home')}
          className={`flex flex-col items-center gap-1 transition ${
            currentTab === 'home' ? 'text-orange-600 font-extrabold' : 'text-slate-400 font-medium'
          }`}
        >
          <Home className={`w-7 h-7 ${currentTab === 'home' ? 'stroke-[2.5]' : ''}`} />
          <span className="text-xs">오늘 할 일</span>
        </button>

        {/* 시니어용 초대형 촬영 등록 버튼 */}
        <button
          onClick={onOpenRegister}
          className="flex flex-col items-center -mt-6 bg-gradient-to-tr from-orange-500 to-amber-400 text-white p-3 rounded-full shadow-touch active:scale-90 transition border-4 border-white"
          title="사진 찍어서 약 등록하기"
        >
          <Camera className="w-7 h-7" />
          <span className="text-[10px] font-bold mt-0.5">촬영 등록</span>
        </button>

        <button
          onClick={() => onTabChange('family')}
          className={`flex flex-col items-center gap-1 transition ${
            currentTab === 'family' ? 'text-orange-600 font-extrabold' : 'text-slate-400 font-medium'
          }`}
        >
          <Users className={`w-7 h-7 ${currentTab === 'family' ? 'stroke-[2.5]' : ''}`} />
          <span className="text-xs">가족 연결</span>
        </button>
      </nav>
    );
  }

  // 자녀(보호자) 모드
  return (
    <nav className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-4 py-2 flex items-center justify-around z-20 shadow-lg">
      <button
        onClick={() => onTabChange('home')}
        className={`flex flex-col items-center gap-1 transition ${
          currentTab === 'home' ? 'text-orange-600 font-bold' : 'text-slate-400'
        }`}
      >
        <Home className="w-6 h-6" />
        <span className="text-[11px]">케어 홈</span>
      </button>

      <button
        onClick={onOpenRegister}
        className="flex flex-col items-center gap-1 text-slate-600 hover:text-orange-600 transition"
      >
        <PlusCircle className="w-6 h-6 text-orange-500" />
        <span className="text-[11px]">일정 대리등록</span>
      </button>

      <button
        onClick={() => onTabChange('report')}
        className={`flex flex-col items-center gap-1 transition ${
          currentTab === 'report' ? 'text-orange-600 font-bold' : 'text-slate-400'
        }`}
      >
        <BarChart3 className="w-6 h-6" />
        <span className="text-[11px]">안심 리포트</span>
      </button>

      <button
        onClick={() => onTabChange('family')}
        className={`flex flex-col items-center gap-1 transition ${
          currentTab === 'family' ? 'text-orange-600 font-bold' : 'text-slate-400'
        }`}
      >
        <Users className="w-6 h-6" />
        <span className="text-[11px]">가족 연동</span>
      </button>
    </nav>
  );
};
