import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { UserRole } from '../../types';
import { Heart, Sparkles, UserCheck, ShieldCheck } from 'lucide-react';

interface RoleSelectorProps {
  onSelectRole?: (role: UserRole) => void;
}

export const RoleSelector: React.FC<RoleSelectorProps> = ({ onSelectRole }) => {
  const { role, setRole } = useDajeongStore();

  const handleRoleChange = (selected: UserRole) => {
    setRole(selected);
    if (onSelectRole) onSelectRole(selected);
  };

  return (
    <div className="p-6 flex flex-col justify-center min-h-[700px] text-center">
      {/* 로고 & 타이틀 */}
      <div className="mb-8">
        <div className="inline-flex p-4 rounded-full bg-orange-100 text-orange-600 mb-4 shadow-sm animate-bounce">
          <Heart className="w-12 h-12 fill-orange-500" />
        </div>
        <h1 className="text-2xl font-black text-slate-800 tracking-tight">
          따뜻한 복약 파트너, <span className="text-orange-600">다정이</span>
        </h1>
        <p className="text-sm text-slate-500 mt-2">
          부모님과 자녀의 마음을 잇는 안심 건강 케어
        </p>
      </div>

      {/* 역할 선택 카드 2종 (SA-01 정책 반영) */}
      <div className="space-y-4 max-w-sm mx-auto w-full">
        {/* 1. 시니어 (어르신) 모드 */}
        <button
          onClick={() => handleRoleChange('SENIOR')}
          className={`w-full p-5 rounded-3xl border-2 text-left transition-all active:scale-95 shadow-sm relative overflow-hidden ${
            role === 'SENIOR'
              ? 'border-orange-500 bg-orange-50/80 shadow-md ring-2 ring-orange-400'
              : 'border-slate-200 bg-white hover:border-orange-200'
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="p-3 bg-orange-500 text-white rounded-2xl shadow-md">
              <UserCheck className="w-8 h-8" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black text-slate-800">어르신 (부모님)</span>
                <span className="text-[10px] bg-orange-200 text-orange-800 font-bold px-1.5 py-0.5 rounded-full">
                  큰글씨 모드
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                큰 글씨와 말소리로 약 먹을 시간과 병원 날짜를 친절하게 알려드려요.
              </p>
            </div>
          </div>
          {role === 'SENIOR' && (
            <div className="absolute top-2 right-2">
              <Sparkles className="w-4 h-4 text-orange-500" />
            </div>
          )}
        </button>

        {/* 2. 자녀 (보호자) 모드 */}
        <button
          onClick={() => handleRoleChange('GUARDIAN')}
          className={`w-full p-5 rounded-3xl border-2 text-left transition-all active:scale-95 shadow-sm relative overflow-hidden ${
            role === 'GUARDIAN'
              ? 'border-orange-500 bg-orange-50/80 shadow-md ring-2 ring-orange-400'
              : 'border-slate-200 bg-white hover:border-orange-200'
          }`}
        >
          <div className="flex items-start gap-4">
            <div className="p-3 bg-slate-800 text-white rounded-2xl shadow-md">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black text-slate-800">보호자 (자녀)</span>
                <span className="text-[10px] bg-slate-200 text-slate-700 font-bold px-1.5 py-0.5 rounded-full">
                  원격 케어
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                부모님 복약 여부를 실시간 확인하고 병원 일정을 대신 챙겨드려요.
              </p>
            </div>
          </div>
          {role === 'GUARDIAN' && (
            <div className="absolute top-2 right-2">
              <Sparkles className="w-4 h-4 text-orange-500" />
            </div>
          )}
        </button>
      </div>

      {/* 카카오 간편 로그인 안내 문구 (PRD R-7) */}
      <div className="mt-8 text-xs text-slate-400">
        <p>복잡한 가입 없이 카카오 간편 연동을 지원합니다.</p>
        <p className="mt-1 text-slate-300">
          (화면 상단에서 언제든 역할을 전환해 볼 수 있습니다)
        </p>
      </div>
    </div>
  );
};
