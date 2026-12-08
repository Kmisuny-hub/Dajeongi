import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import {
  ArrowLeft,
  Building2,
  AlertCircle,
  Pill,
  CheckCircle2,
  CalendarCheck,
  Volume2,
} from 'lucide-react';
import { playVoiceGuide } from '../../components/AudioGuide';

interface MedicineDetailProps {
  onBack: () => void;
}

export const MedicineDetail: React.FC<MedicineDetailProps> = ({ onBack }) => {
  const { medicines, selectedMedicineId, toggleMedicineTaken } = useDajeongStore();

  const med = medicines.find((m) => m.id === selectedMedicineId) || medicines[0];

  if (!med) {
    return (
      <div className="p-6 text-center">
        <p className="text-slate-500">선택된 약 정보가 없습니다.</p>
        <button onClick={onBack} className="mt-4 px-4 py-2 bg-orange-500 text-white rounded-xl">
          뒤로 가기
        </button>
      </div>
    );
  }

  const timeSlotLabel =
    med.timeSlot === 'MORNING' ? '아침' :
    med.timeSlot === 'LUNCH' ? '점심' :
    med.timeSlot === 'DINNER' ? '저녁' : '취침전';

  const handleVoice = () => {
    playVoiceGuide(`${med.name}. 복약 시간은 ${timeSlotLabel} ${med.scheduledTime}입니다. ${med.precautions}`);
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
        <h2 className="text-lg font-black text-slate-800">약 상세 정보</h2>
        <button
          onClick={handleVoice}
          className="p-2 text-orange-600 rounded-full hover:bg-orange-50 active:scale-95"
          title="음성으로 듣기"
        >
          <Volume2 className="w-6 h-6" />
        </button>
      </div>

      {/* 약 사진 & 메인 타이틀 카드 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        {med.imageUrl && (
          <div className="w-full h-44 rounded-2xl overflow-hidden border border-slate-100 shadow-inner">
            <img src={med.imageUrl} alt={med.name} className="w-full h-full object-cover" />
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-orange-100 text-orange-700">
              {timeSlotLabel} 복용 • {med.scheduledTime}
            </span>
            {med.isTaken && (
              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                오늘 복약 완료 ({med.takenAt})
              </span>
            )}
          </div>
          <h3 className="text-2xl font-black text-slate-800">{med.name}</h3>
          <p className="text-xs text-slate-500 font-semibold mt-1 flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            {med.hospitalName}
          </p>
        </div>

        {/* 원터치 완료 토글 */}
        <button
          onClick={() => toggleMedicineTaken(med.id)}
          className={`w-full py-3.5 rounded-2xl font-black text-base flex items-center justify-center gap-2 transition active:scale-95 shadow ${
            med.isTaken
              ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>{med.isTaken ? '오늘 복약 완료됨 (취소하기)' : '약 먹었어요 (완료 체크)'}</span>
        </button>
      </div>

      {/* 알약 구성 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-2">
        <h4 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
          <Pill className="w-4 h-4 text-orange-500" />
          <span>포함된 알약 구성 ({med.pills.length}정)</span>
        </h4>
        <ul className="space-y-1.5 pt-1">
          {med.pills.map((pill, idx) => (
            <li
              key={idx}
              className="text-xs font-bold text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex items-center gap-2"
            >
              <span className="w-2 h-2 rounded-full bg-orange-400" />
              <span>{pill}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* 주의사항 */}
      <div className="bg-orange-50 rounded-3xl p-5 border border-orange-200 space-y-1.5">
        <h4 className="text-xs font-black text-orange-900 flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4 text-orange-600" />
          <span>복용 시 주의사항</span>
        </h4>
        <p className="text-xs text-orange-950 font-bold leading-relaxed pt-1">
          {med.precautions}
        </p>
      </div>

      {/* 최근 복약 이력 로그 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <h4 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
          <CalendarCheck className="w-4 h-4 text-orange-500" />
          <span>최근 복약 이력</span>
        </h4>

        {med.history && med.history.length > 0 ? (
          <div className="space-y-2">
            {med.history.map((hist, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-xs py-2 px-3 bg-slate-50 rounded-xl"
              >
                <span className="font-semibold text-slate-600">{hist.date}</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {hist.time} 복용 완료
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">아직 기록된 과거 복약 이력이 없습니다.</p>
        )}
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
