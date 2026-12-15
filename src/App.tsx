import React, { useState } from 'react';
import { MobileContainer } from './components/MobileContainer';
import { NavigationBar } from './components/NavigationBar';
import { Settings, SETTINGS_ROUTE } from './features/settings/Settings';
import { useDajeongStore } from './store/dajeongStore';
import { UserRole } from './types';
import { RegisterPillView } from './components/PillRegister/RegisterPillView';
import { ClinicNoticeView } from './components/ClinicNotice/ClinicNoticeView';

export const App: React.FC = () => {
  const { role, setRole } = useDajeongStore();
  const [currentTab, setCurrentTab] = useState<string>('register');
  const [registerTab, setRegisterTab] = useState<'notice' | 'pill'>('pill');

  return (
    <MobileContainer>
      <div className="flex-1 w-full relative flex flex-col min-h-0 overflow-hidden">
        {currentTab === SETTINGS_ROUTE ? (
          <div className="flex-1 overflow-y-auto pb-16">
            <Settings
              currentRole={role}
              onRoleChange={(newRole: UserRole) => setRole(newRole)}
              onNavigateTab={(tab: string) => setCurrentTab(tab)}
            />
          </div>
        ) : currentTab === 'register' ? (
          <div className="flex-1 flex flex-col min-h-0 pb-16">
            {/* C담당자 등록 상단 전환 탭 */}
            <div className="bg-white border-b border-gray-200 px-4 py-2.5 flex items-center justify-center space-x-2 z-30 sticky top-0 shadow-sm">
              <button
                type="button"
                onClick={() => setRegisterTab('notice')}
                className={`flex-1 py-2 px-3 text-base font-bold rounded-xl transition-all ${
                  registerTab === 'notice'
                    ? 'bg-[#e6f4ea] text-[#137333] shadow-sm'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                📋 병원 안내문 등록
              </button>
              <button
                type="button"
                onClick={() => setRegisterTab('pill')}
                className={`flex-1 py-2 px-3 text-base font-bold rounded-xl transition-all ${
                  registerTab === 'pill'
                    ? 'bg-amber-50 text-amber-700 shadow-sm'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                💊 약 봉투 등록
              </button>
            </div>

            {/* 등록 메인 뷰 영역 */}
            <div className="flex-1 overflow-y-auto">
              {registerTab === 'notice' ? (
                <ClinicNoticeView
                  onComplete={(saved) => {
                    console.log('병원 일정 등록 완료:', saved);
                    alert(`병원 일정이 정상적으로 저장되었습니다! (총 ${saved.length}건)`);
                  }}
                  onCancel={() => setRegisterTab('pill')}
                />
              ) : (
                <RegisterPillView
                  onBack={() => setCurrentTab(SETTINGS_ROUTE)}
                  onSuccess={() => setCurrentTab(SETTINGS_ROUTE)}
                />
              )}
            </div>
          </div>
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
          setCurrentTab('register');
        }}
      />
    </MobileContainer>
  );
};

export default App;
