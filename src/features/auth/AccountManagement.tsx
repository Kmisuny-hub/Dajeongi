import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { User, Users, LogOut, ArrowRight, RefreshCw } from 'lucide-react';

interface AccountManagementProps {
  onGoLogin: () => void;
  onGoPairing: () => void;
}

export const AccountManagement: React.FC<AccountManagementProps> = ({
  onGoLogin,
  onGoPairing,
}) => {
  const { role, setRole, senior, resetToDefault } = useDajeongStore();

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <h2 className="text-xl font-black text-slate-800">계정 및 가족 관리</h2>

      {/* 내 프로필 카드 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center font-black text-lg">
            <User className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-slate-800">{senior.name}</h3>
              <span className="text-[10px] bg-orange-100 text-orange-800 font-bold px-2 py-0.5 rounded-full">
                {role === 'SENIOR' ? '어르신' : '보호자'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              초대코드: <strong className="text-slate-700 font-mono">{senior.pairCode}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* 역할 전환 (테스트/체험 편의) */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <span className="text-xs font-black text-slate-700 block">사용자 역할 전환</span>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setRole('SENIOR')}
            className={`py-3 px-2 rounded-xl text-xs font-bold border transition ${
              role === 'SENIOR'
                ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            어르신 모드로 보기
          </button>
          <button
            onClick={() => setRole('GUARDIAN')}
            className={`py-3 px-2 rounded-xl text-xs font-bold border transition ${
              role === 'GUARDIAN'
                ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            보호자 모드로 보기
          </button>
        </div>
      </div>

      {/* 가족 연동 메뉴 */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm">
        <button
          onClick={onGoPairing}
          className="w-full flex items-center justify-between p-2 text-left hover:bg-slate-50 rounded-xl transition"
        >
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-orange-500" />
            <div>
              <span className="text-sm font-bold text-slate-800 block">가족 초대 및 기기 연동</span>
              <span className="text-[11px] text-slate-400">초대코드 확인 및 자녀 추가</span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* 샘플 데이터 초기화 & 로그아웃 */}
      <div className="space-y-2 pt-4">
        <button
          onClick={resetToDefault}
          className="w-full py-3 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-100 flex items-center justify-center gap-1.5 active:scale-95 transition"
        >
          <RefreshCw className="w-4 h-4" />
          <span>샘플 복약/병원 데이터 기본값 복구</span>
        </button>

        <button
          onClick={onGoLogin}
          className="w-full py-3 px-4 rounded-xl text-rose-600 text-xs font-bold hover:bg-rose-50 flex items-center justify-center gap-1.5 active:scale-95 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>로그아웃</span>
        </button>
      </div>
    </div>
  );
};
