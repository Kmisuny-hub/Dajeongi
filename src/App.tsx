import React, { useState } from 'react';
import { MobileContainer } from './components/MobileContainer';
import { RegisterPillView } from './components/PillRegister/RegisterPillView';
import { ClinicNoticeView } from './components/ClinicNotice/ClinicNoticeView';
import { Home, Camera, Users, Settings } from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'notice' | 'pill'>('notice');

  const handleLockedClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    alert('준비 중인 기능입니다.');
  };

  return (
    <MobileContainer>
      {/* C담당자 테스트용 상단 전환 탭 */}
      <div className="bg-white border-b border-gray-200 px-4 py-2.5 flex items-center justify-center space-x-2 z-30 sticky top-0 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab('notice')}
          className={`flex-1 py-2 px-3 text-base font-bold rounded-xl transition-all ${
            activeTab === 'notice'
              ? 'bg-[#e6f4ea] text-[#137333] shadow-sm'
              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}
        >
          📋 병원 안내문 등록
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pill')}
          className={`flex-1 py-2 px-3 text-base font-bold rounded-xl transition-all ${
            activeTab === 'pill'
              ? 'bg-amber-50 text-amber-700 shadow-sm'
              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}
        >
          💊 약 봉투 등록
        </button>
      </div>

      {/* 메인 뷰 영역 */}
      <div className="flex-1 pb-16">
        {activeTab === 'notice' ? (
          <ClinicNoticeView
            onComplete={(saved) => {
              console.log('병원 일정 등록 완료:', saved);
              alert(`병원 일정이 정상적으로 저장되었습니다! (총 ${saved.length}건)`);
            }}
            onCancel={() => setActiveTab('pill')}
          />
        ) : (
          <RegisterPillView
            onBack={() => alert('준비 중인 기능입니다.')}
            onSuccess={() => alert('준비 중인 기능입니다.')}
          />
        )}
      </div>

      {/* 이벤트 락(Lock)이 걸린 하단 GNB 네비게이션 바 */}
      <nav className="absolute bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-5 py-2 flex items-center justify-between z-20 shadow-lg">
        {/* 1. 홈 / 오늘 할 일 (Lock) */}
        <button
          type="button"
          onClick={(e) => handleLockedClick(e)}
          className="flex flex-col items-center gap-1 text-slate-400 font-medium hover:text-slate-600 transition"
        >
          <Home className="w-6 h-6" />
          <span className="text-[11px]">오늘 할 일</span>
        </button>

        {/* 2. C담당자 전용 일정 등록 (활성) */}
        <button
          type="button"
          className="flex flex-col items-center -mt-6 bg-gradient-to-tr from-orange-500 to-amber-400 text-white p-3 rounded-full shadow-touch active:scale-90 transition border-4 border-white"
          title="사진으로 약 등록하기"
        >
          <Camera className="w-6 h-6" />
          <span className="text-[10px] font-bold mt-0.5">일정 등록</span>
        </button>

        {/* 3. 가족 연결 (Lock) */}
        <button
          type="button"
          onClick={(e) => handleLockedClick(e)}
          className="flex flex-col items-center gap-1 text-slate-400 font-medium hover:text-slate-600 transition"
        >
          <Users className="w-6 h-6" />
          <span className="text-[11px]">가족 연결</span>
        </button>

        {/* 4. 설정·안내 (Lock) */}
        <button
          type="button"
          onClick={(e) => handleLockedClick(e)}
          className="flex flex-col items-center gap-1 text-slate-400 font-medium hover:text-slate-600 transition"
        >
          <Settings className="w-6 h-6" />
          <span className="text-[11px]">설정·안내</span>
        </button>
      </nav>
    </MobileContainer>
  );
};

export default App;
