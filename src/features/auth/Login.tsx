import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { Heart, UserCheck, ShieldCheck, Sparkles, MessageCircle } from 'lucide-react';

interface LoginProps {
  onSuccess: () => void;
  onGoSignup: () => void;
}

export const Login: React.FC<LoginProps> = ({ onSuccess, onGoSignup }) => {
  const { setRole, senior } = useDajeongStore();

  const handleQuickLogin = (role: 'SENIOR' | 'GUARDIAN') => {
    setRole(role);
    onSuccess();
  };

  return (
    <div className="p-6 flex flex-col justify-center min-h-[700px] text-center animate-fade-in">
      {/* 로고 & 슬로건 */}
      <div className="mb-8">
        <div className="inline-flex p-4 rounded-full bg-orange-100 text-orange-600 mb-4 shadow-sm animate-bounce">
          <Heart className="w-12 h-12 fill-orange-500" />
        </div>
        <h1 className="text-2xl font-black text-slate-800 tracking-tight">
          따뜻한 복약 파트너, <span className="text-orange-600">다정이</span>
        </h1>
        <p className="text-sm text-slate-500 mt-2 font-medium">
          부모님과 자녀의 마음을 잇는 안심 건강 케어
        </p>
      </div>

      {/* 로그인 방식 선택 (PRD R-7 반영) */}
      <div className="space-y-3.5 max-w-sm mx-auto w-full">
        {/* 카카오 간편 로그인 */}
        <button
          onClick={() => handleQuickLogin('SENIOR')}
          className="w-full py-4 px-5 rounded-2xl bg-[#FEE500] hover:bg-[#FADA0A] text-[#191919] font-black text-sm flex items-center justify-center gap-2.5 shadow-sm active:scale-95 transition"
        >
          <MessageCircle className="w-5 h-5 fill-[#191919]" />
          <span>카카오로 3초 만에 시작하기</span>
        </button>

        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-slate-50 px-3 text-slate-400 font-medium">또는 역할별 바로 체험</span>
          </div>
        </div>

        {/* 시니어 빠른 로그인 */}
        <button
          onClick={() => handleQuickLogin('SENIOR')}
          className="w-full p-4 rounded-2xl border-2 border-orange-200 bg-white hover:bg-orange-50 text-left transition active:scale-95 flex items-center gap-3 shadow-sm"
        >
          <div className="p-2.5 bg-orange-500 text-white rounded-xl">
            <UserCheck className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black text-slate-800">어르신 모드로 시작</span>
              <span className="text-[10px] bg-orange-100 text-orange-700 font-bold px-1.5 py-0.2 rounded-md">
                큰글씨
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              현재 로그인: {senior.name}
            </p>
          </div>
          <Sparkles className="w-4 h-4 text-orange-400" />
        </button>

        {/* 보호자 빠른 로그인 */}
        <button
          onClick={() => handleQuickLogin('GUARDIAN')}
          className="w-full p-4 rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-left transition active:scale-95 flex items-center gap-3 shadow-sm"
        >
          <div className="p-2.5 bg-slate-800 text-white rounded-xl">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black text-slate-800">보호자(자녀) 모드로 시작</span>
              <span className="text-[10px] bg-slate-200 text-slate-700 font-bold px-1.5 py-0.2 rounded-md">
                원격케어
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              부모님 복약 실시간 확인
            </p>
          </div>
        </button>
      </div>

      <div className="mt-8 text-xs text-slate-400">
        <span>처음 오셨나요? </span>
        <button onClick={onGoSignup} className="font-bold text-orange-600 underline">
          회원가입 하기
        </button>
      </div>
    </div>
  );
};
