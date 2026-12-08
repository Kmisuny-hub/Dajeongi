import React, { useState } from 'react';
import { useDajeongStore } from './store/dajeongStore';
import { MobileContainer } from './components/MobileContainer';
import { NavigationBar } from './components/NavigationBar';

// Feature Components
import { SeniorHome } from './features/senior/SeniorHome';
import { MedicineAlarmModal } from './features/senior/MedicineAlarmModal';
import { MedicineRegisterModal } from './features/senior/MedicineRegisterModal';
import { HospitalRegisterModal } from './features/senior/HospitalRegisterModal';

import { GuardianHome } from './features/guardian/GuardianHome';
import { GuardianScheduleModal } from './features/guardian/GuardianScheduleModal';
import { WeeklyReportModal } from './features/guardian/WeeklyReportModal';

import { RoleSelector } from './features/common/RoleSelector';
import { PairCodeModal } from './features/common/PairCodeModal';

export const App: React.FC = () => {
  const { role } = useDajeongStore();

  // 탭 상태 ('home' | 'family' | 'report' | 'role_select')
  const [currentTab, setCurrentTab] = useState('home');

  // 모달 제어 상태
  const [isRegisterMedOpen, setIsRegisterMedOpen] = useState(false);
  const [isRegisterHospOpen, setIsRegisterHospOpen] = useState(false);
  const [isGuardianScheduleOpen, setIsGuardianScheduleOpen] = useState(false);
  const [isWeeklyReportOpen, setIsWeeklyReportOpen] = useState(false);

  // 등록 버튼 클릭 시 역할에 맞는 모달 띄우기
  const handleOpenRegister = () => {
    if (role === 'SENIOR') {
      setIsRegisterMedOpen(true);
    } else {
      setIsGuardianScheduleOpen(true);
    }
  };

  return (
    <MobileContainer>
      {/* 탭 분기 렌더링 */}
      {currentTab === 'home' && (
        <>
          {role === 'SENIOR' ? (
            <SeniorHome
              onOpenRegisterMedicine={() => setIsRegisterMedOpen(true)}
              onOpenRegisterHospital={() => setIsRegisterHospOpen(true)}
            />
          ) : (
            <GuardianHome
              onOpenSchedule={() => setIsGuardianScheduleOpen(true)}
              onOpenReport={() => setIsWeeklyReportOpen(true)}
            />
          )}
        </>
      )}

      {currentTab === 'family' && <PairCodeModal />}

      {currentTab === 'report' && (
        <div className="p-5">
          <WeeklyReportModal isOpen={true} onClose={() => setCurrentTab('home')} />
        </div>
      )}

      {currentTab === 'role_select' && (
        <RoleSelector onSelectRole={() => setCurrentTab('home')} />
      )}

      {/* 하단 고정 내비게이션 바 */}
      <NavigationBar
        role={role}
        currentTab={currentTab}
        onTabChange={(tab) => setCurrentTab(tab)}
        onOpenRegister={handleOpenRegister}
      />

      {/* [시니어 모드 전용 모달] */}
      <MedicineAlarmModal />
      <MedicineRegisterModal
        isOpen={isRegisterMedOpen}
        onClose={() => setIsRegisterMedOpen(false)}
      />
      <HospitalRegisterModal
        isOpen={isRegisterHospOpen}
        onClose={() => setIsRegisterHospOpen(false)}
      />

      {/* [자녀 모드 전용 모달] */}
      <GuardianScheduleModal
        isOpen={isGuardianScheduleOpen}
        onClose={() => setIsGuardianScheduleOpen(false)}
      />
      <WeeklyReportModal
        isOpen={isWeeklyReportOpen}
        onClose={() => setIsWeeklyReportOpen(false)}
      />
    </MobileContainer>
  );
};

export default App;
