import React, { useState } from 'react';
import { MobileContainer } from './components/MobileContainer';
import { NavigationBar } from './components/NavigationBar';
import { Settings, SETTINGS_ROUTE } from './features/settings/Settings';
import { useDajeongStore } from './store/dajeongStore';
import { UserRole } from './types';

export const App: React.FC = () => {
  const { role, setRole } = useDajeongStore();
  const [currentTab, setCurrentTab] = useState<string>(SETTINGS_ROUTE);

  return (
    <MobileContainer>
      <div className="flex-1 w-full relative">
        {currentTab === SETTINGS_ROUTE ? (
          <Settings
            currentRole={role}
            onRoleChange={(newRole: UserRole) => setRole(newRole)}
            onNavigateTab={(tab: string) => setCurrentTab(tab)}
          />
        ) : (
          <div className="flex flex-col items-center justify-center p-8 text-center text-slate-500 min-h-[400px]">
            <p className="text-base font-bold mb-2">선택된 탭: {currentTab}</p>
            <p className="text-xs text-slate-400 mb-4">메인 브랜치 통합 시 각 탭별 화면이 연결됩니다.</p>
            <button
              onClick={() => setCurrentTab(SETTINGS_ROUTE)}
              className="px-4 py-2 bg-orange-500 text-white rounded-xl text-xs font-bold shadow-sm hover:bg-orange-600 transition"
            >
              설정으로 돌아가기
            </button>
          </div>
        )}
      </div>

      {/* 메인 브랜치 공통 하단 네비게이션 바 */}
      <NavigationBar
        role={role}
        currentTab={currentTab}
        onTabChange={(tab) => setCurrentTab(tab)}
        onOpenRegister={() => {
          console.log('일정 등록 모달 오픈 트리거');
        }}
      />
    </MobileContainer>
  );
};

export default App;
