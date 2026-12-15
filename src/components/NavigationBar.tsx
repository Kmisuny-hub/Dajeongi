import React from 'react';
import { Home, Camera, Users, Settings, PlusCircle } from 'lucide-react';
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
  return (
    <nav className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-5 py-2 flex items-center justify-between z-20 shadow-lg">
      {/* 1. 홈 대시보드 (개발자 A 영역) */}
      <button
        onClick={() => onTabChange('dashboard')}
        className={`flex flex-col items-center gap-1 transition ${
          currentTab === 'dashboard' ? 'text-orange-600 font-extrabold' : 'text-slate-400 font-medium'
        }`}
      >
        <Home className={`w-6 h-6 ${currentTab === 'dashboard' ? 'stroke-[2.5]' : ''}`} />
        <span className="text-[11px]">{role === 'SENIOR' ? '오늘 할 일' : '케어 홈'}</span>
      </button>

      {/* 2. 등록 버튼 (개발자 C 영역) - 시니어는 대형 카메라 버튼, 보호자는 플러스 버튼 */}
      {role === 'SENIOR' ? (
        <button
          onClick={onOpenRegister}
          className="flex flex-col items-center -mt-6 bg-gradient-to-tr from-orange-500 to-amber-400 text-white p-3 rounded-full shadow-touch active:scale-90 transition border-4 border-white"
          title="사진/말로 일정 등록하기"
        >
          <Camera className="w-6 h-6" />
          <span className="text-[10px] font-bold mt-0.5">일정 등록</span>
        </button>
      ) : (
        <button
          onClick={onOpenRegister}
          className="flex flex-col items-center gap-1 text-slate-500 hover:text-orange-600 transition"
        >
          <PlusCircle className="w-6 h-6 text-orange-500" />
          <span className="text-[11px]">일정 등록</span>
        </button>
      )}

      {/* 3. 가족 연동 (개발자 B 영역) */}
      <button
        onClick={() => onTabChange('pairing')}
        className={`flex flex-col items-center gap-1 transition ${
          currentTab === 'pairing' ? 'text-orange-600 font-extrabold' : 'text-slate-400 font-medium'
        }`}
      >
        <Users className={`w-6 h-6 ${currentTab === 'pairing' ? 'stroke-[2.5]' : ''}`} />
        <span className="text-[11px]">가족 연결</span>
      </button>

      {/* 4. 설정 & 가이드 (공통 영역) */}
      <button
        onClick={() => onTabChange('settings')}
        className={`flex flex-col items-center gap-1 transition ${
          currentTab === 'settings' ? 'text-orange-600 font-extrabold' : 'text-slate-400 font-medium'
        }`}
      >
        <Settings className={`w-6 h-6 ${currentTab === 'settings' ? 'stroke-[2.5]' : ''}`} />
        <span className="text-[11px]">설정·안내</span>
      </button>
    </nav>
  );
};
