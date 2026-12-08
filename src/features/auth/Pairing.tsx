import React, { useState } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { Users, KeyRound, Copy, CheckCircle2, ShieldAlert, Share2 } from 'lucide-react';

export const Pairing: React.FC = () => {
  const { role, senior } = useDajeongStore();
  const [inputCode, setInputCode] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [successMessage, setSuccessMessage] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(senior.pairCode);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputCode.trim().length === 6) {
      setSuccessMessage(true);
      setTimeout(() => setSuccessMessage(false), 3000);
    }
  };

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div className="flex items-center gap-2">
        <Users className="w-6 h-6 text-orange-600" />
        <h2 className="text-xl font-black text-slate-800">가족 기기 연동 (1:N)</h2>
      </div>

      {role === 'SENIOR' ? (
        /* 시니어 모드: 6자리 초대코드 발급 및 안내 */
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-6 border-2 border-orange-200 shadow-sm text-center">
            <span className="text-xs font-bold text-orange-600 bg-orange-100 px-3 py-1 rounded-full">
              어르신 전용 초대코드
            </span>
            <p className="text-slate-600 mt-4 text-sm font-medium">
              자녀의 스마트폰에 아래 <span className="font-bold text-orange-600">6자리 번호</span>를 입력해 주세요.
            </p>

            <div className="my-6 py-4 px-6 bg-orange-50 rounded-2xl border border-orange-200 inline-block">
              <span className="text-4xl font-black text-orange-600 tracking-widest font-mono">
                {senior.pairCode}
              </span>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 active:scale-95 transition"
              >
                {isCopied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{isCopied ? '복사 완료!' : '초대코드 복사하기'}</span>
              </button>
              <button
                onClick={() => alert(`카카오톡으로 초대코드 [${senior.pairCode}]를 전송합니다.`)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FEE500] text-[#191919] text-xs font-black active:scale-95 transition"
              >
                <Share2 className="w-4 h-4" />
                <span>카카오톡 공유</span>
              </button>
            </div>
          </div>

          {/* 현재 연결된 자녀 목록 (1:N 기기 연동) */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-800 flex items-center gap-1">
                <Users className="w-4 h-4 text-orange-500" />
                <span>연결된 가족 목록</span>
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                {senior.guardianList?.length || 1}명 연결 중 (최대 20명)
              </span>
            </div>

            <div className="space-y-2">
              {senior.guardianList?.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-800">{g.name}</span>
                    <span className="text-slate-400 ml-1.5">({g.relation})</span>
                  </div>
                  <span className="font-mono text-slate-500">{g.phone}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* 보호자 모드: 시니어 초대코드 입력하기 */
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 text-slate-800 font-bold mb-2">
              <KeyRound className="w-5 h-5 text-orange-500" />
              <span>부모님 기기 연결하기</span>
            </div>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              부모님의 '다정이' 앱 화면에 표시된 6자리 번호를 입력하시면 부모님의 복약과 병원 일정을 실시간 케어할 수 있습니다.
            </p>

            <form onSubmit={handleConnect} className="space-y-4">
              <div>
                <input
                  type="text"
                  maxLength={6}
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="6자리 숫자 (예: 782914)"
                  className="w-full text-center text-2xl font-mono font-bold tracking-widest py-3 px-4 rounded-2xl border-2 border-slate-200 focus:border-orange-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={inputCode.length !== 6}
                className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold rounded-2xl transition active:scale-95"
              >
                부모님과 연결하기
              </button>
            </form>

            {successMessage && (
              <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-semibold animate-fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{senior.name}님과 성공적으로 연결되었습니다!</span>
              </div>
            )}
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl text-xs text-slate-600 space-y-1.5 border border-slate-100">
            <div className="flex items-center gap-1.5 font-bold text-slate-700">
              <ShieldAlert className="w-3.5 h-3.5 text-orange-500" />
              <span>연동 안내</span>
            </div>
            <p>• 현재 연결된 어르신: <strong>{senior.name} ({senior.age}세)</strong></p>
            <p>• 초대코드는 최초 1회 입력 시 자동 연동 상태가 유지됩니다.</p>
          </div>
        </div>
      )}
    </div>
  );
};
