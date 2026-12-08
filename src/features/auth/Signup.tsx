import React, { useState } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { UserRole } from '../../types';
import { ArrowLeft, Check, UserCheck, ShieldCheck } from 'lucide-react';

interface SignupProps {
  onBack: () => void;
  onSuccess: () => void;
}

export const Signup: React.FC<SignupProps> = ({ onBack, onSuccess }) => {
  const { setRole, updateSeniorProfile } = useDajeongStore();

  const [role, setSelectedRole] = useState<UserRole>('SENIOR');
  const [name, setName] = useState('');
  const [age, setAge] = useState('72');
  const [phone, setPhone] = useState('010-1234-5678');
  const [guardianName, setGuardianName] = useState('김민수 (아들)');
  const [emergencyPhone, setEmergencyPhone] = useState('010-8765-4321');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setRole(role);
    if (role === 'SENIOR') {
      updateSeniorProfile({
        name,
        age: parseInt(age) || 72,
        guardianName,
        emergencyPhone,
      });
    }
    onSuccess();
  };

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h2 className="text-lg font-black text-slate-800">다정이 회원가입</h2>
        <div className="w-6" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. 역할 선택 (SA-01) */}
        <div>
          <label className="block text-xs font-black text-slate-700 mb-2">
            본인의 역할을 선택해 주세요
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedRole('SENIOR')}
              className={`p-3.5 rounded-2xl border-2 text-center transition active:scale-95 ${
                role === 'SENIOR'
                  ? 'border-orange-500 bg-orange-50 font-black text-orange-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <UserCheck className="w-6 h-6 mx-auto mb-1 text-orange-500" />
              <span className="text-xs">어르신 (시니어)</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole('GUARDIAN')}
              className={`p-3.5 rounded-2xl border-2 text-center transition active:scale-95 ${
                role === 'GUARDIAN'
                  ? 'border-orange-500 bg-orange-50 font-black text-orange-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <ShieldCheck className="w-6 h-6 mx-auto mb-1 text-slate-700" />
              <span className="text-xs">보호자 (자녀)</span>
            </button>
          </div>
        </div>

        {/* 2. 기본 정보 입력 */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">성함</label>
          <input
            type="text"
            placeholder="예: 박길순"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:border-orange-500 focus:outline-none"
          />
        </div>

        {role === 'SENIOR' && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">연령</label>
            <input
              type="number"
              placeholder="예: 72"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:border-orange-500 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">휴대폰 번호</label>
          <input
            type="tel"
            placeholder="010-0000-0000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-orange-500 focus:outline-none"
          />
        </div>

        {role === 'SENIOR' && (
          <div className="p-4 bg-orange-50/70 rounded-2xl border border-orange-200 space-y-3">
            <span className="text-xs font-black text-orange-900 block">
              보호자(자녀) 및 비상연락처 설정
            </span>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                보호자 성함 (관계)
              </label>
              <input
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                긴급 SOS 통화 번호
              </label>
              <input
                type="tel"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-black text-sm rounded-2xl shadow transition active:scale-95 flex items-center justify-center gap-1.5 mt-4"
        >
          <Check className="w-4 h-4" />
          <span>가입 완료하고 시작하기</span>
        </button>
      </form>
    </div>
  );
};
