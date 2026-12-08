import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  AlertTriangle,
  ClipboardList,
  Volume2,
} from 'lucide-react';
import { playVoiceGuide } from '../../components/AudioGuide';

interface HospitalDetailProps {
  onBack: () => void;
}

export const HospitalDetail: React.FC<HospitalDetailProps> = ({ onBack }) => {
  const { hospitals, selectedHospitalId } = useDajeongStore();

  const hosp = hospitals.find((h) => h.id === selectedHospitalId) || hospitals[0];

  if (!hosp) {
    return (
      <div className="p-6 text-center">
        <p className="text-slate-500">선택된 병원 일정이 없습니다.</p>
        <button onClick={onBack} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl">
          뒤로 가기
        </button>
      </div>
    );
  }

  const handleVoice = () => {
    const text = `${hosp.hospitalName} ${hosp.department} 진료가 ${hosp.date} ${hosp.time}에 예정되어 있습니다. ${hosp.fastingRequired ? hosp.fastingNote : ''}`;
    playVoiceGuide(text);
  };

  return (
    <div className="p-5 space-y-5 animate-fade-in">
      {/* 상단 헤더 */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h2 className="text-lg font-black text-slate-800">병원 진료 상세</h2>
        <button
          onClick={handleVoice}
          className="p-2 text-blue-600 rounded-full hover:bg-blue-50 active:scale-95"
          title="음성으로 듣기"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* D-Day & 병원명 메인 카드 */}
      <div className="bg-gradient-to-tr from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-lg space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black bg-white/20 px-3 py-1 rounded-full">
            병원 방문 D-Day
          </span>
          <span className="text-2xl font-black bg-white text-blue-800 px-3 py-0.5 rounded-2xl shadow">
            D-{hosp.dDay}
          </span>
        </div>

        <div>
          <h3 className="text-2xl font-black tracking-tight">{hosp.hospitalName}</h3>
          <p className="text-sm font-bold text-blue-200 mt-1">
            {hosp.department} {hosp.doctorName && `(${hosp.doctorName})`}
          </p>
        </div>

        <div className="pt-3 border-t border-white/20 flex items-center justify-between text-xs text-blue-100 font-semibold">
          <span className="flex items-center gap-1">
            <Calendar className="w-4 h-4" />
            {hosp.date}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-4 h-4" />
            {hosp.time}
          </span>
        </div>
      </div>

      {/* ★사전 금식 안내 (초대형 경고 카드 - PRD 핵심)★ */}
      {hosp.fastingRequired && (
        <div className="bg-rose-50 border-2 border-rose-300 rounded-3xl p-5 space-y-2 shadow-sm animate-pulse">
          <div className="flex items-center gap-2 text-rose-700 font-black text-sm">
            <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            <span>중요: 채혈 및 검사 사전 금식 지침</span>
          </div>
          <p className="text-sm font-black text-rose-950 leading-relaxed bg-white/80 p-3 rounded-2xl border border-rose-200">
            {hosp.fastingNote}
          </p>
          <p className="text-[11px] text-rose-700 font-semibold">
            ※ 금식을 지키지 않으시면 당일 검사가 취소되어 헛걸음하실 수 있습니다.
          </p>
        </div>
      )}

      {/* 진료실 위치 및 오시는 길 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-2">
        <h4 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-blue-600" />
          <span>진료실 위치 및 안내</span>
        </h4>
        <p className="text-xs font-bold text-slate-700 bg-slate-50 p-3 rounded-2xl border border-slate-100">
          {hosp.location || '원내 안내 데스크 또는 접수처에 문의하세요.'}
        </p>
      </div>

      {/* 보호자 동행 메모 및 준비물 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-2">
        <h4 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
          <ClipboardList className="w-4 h-4 text-blue-600" />
          <span>자녀 동행 메모 & 준비물</span>
        </h4>
        <div className="p-3 bg-blue-50/60 rounded-2xl border border-blue-100 text-xs font-semibold text-slate-700 space-y-1">
          <p>{hosp.memo || '신분증 및 복용 중인 약 처방전을 지참해 주세요.'}</p>
          <p className="text-slate-400 text-[11px]">등록 구분: {hosp.registeredBy === 'SENIOR' ? '어르신 직접 등록' : '자녀 대리 등록'}</p>
        </div>
      </div>

      <div className="pt-2 pb-6">
        <button
          onClick={onBack}
          className="w-full py-3 rounded-2xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 active:scale-95 transition"
        >
          목록으로 돌아가기
        </button>
      </div>
    </div>
  );
};
