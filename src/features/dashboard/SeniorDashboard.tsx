import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import {
  Clock,
  Calendar,
  AlertCircle,
  PhoneCall,
  Volume2,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  PlusCircle,
} from 'lucide-react';
import { playVoiceGuide } from '../../components/AudioGuide';

interface SeniorDashboardProps {
  onOpenMedicineDetail: (id: string) => void;
  onOpenHospitalDetail: (id: string) => void;
  onOpenRegister: () => void;
}

export const SeniorDashboard: React.FC<SeniorDashboardProps> = ({
  onOpenMedicineDetail,
  onOpenHospitalDetail,
  onOpenRegister,
}) => {
  const { senior, medicines, hospitals, toggleMedicineTaken, selectMedicine, selectHospital } =
    useDajeongStore();

  const nextHospital = hospitals[0];
  const pendingMeds = medicines.filter((m) => !m.isTaken);
  const takenMeds = medicines.filter((m) => m.isTaken);

  const handleVoiceSummary = () => {
    const text = `안녕하세요 ${senior.name}. 오늘 드실 약 ${medicines.length}가지 중 ${takenMeds.length}가지를 드셨습니다. 다음 병원 진료는 ${nextHospital?.hospitalName || '없습니다'}이며, ${nextHospital ? nextHospital.dDay + '일 남았습니다.' : ''}`;
    playVoiceGuide(text);
  };

  const handleClickMedCard = (id: string) => {
    selectMedicine(id);
    onOpenMedicineDetail(id);
  };

  const handleClickHospitalCard = (id: string) => {
    selectHospital(id);
    onOpenHospitalDetail(id);
  };

  return (
    <div className="p-5 space-y-6">
      {/* 1. 상단 환영 & 음성 안내 요약 배너 */}
      <section className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-3xl p-5 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full">
              오늘도 다정하고 건강하게 🧡
            </span>
            <button
              onClick={handleVoiceSummary}
              className="flex items-center gap-1.5 bg-white text-orange-600 px-3 py-1.5 rounded-full text-xs font-black shadow active:scale-90 transition"
              title="오늘 일정 음성 요약"
            >
              <Volume2 className="w-4 h-4" />
              <span>소리 안내</span>
            </button>
          </div>

          <h2 className="text-2xl font-black mt-3 leading-tight tracking-tight">
            {senior.name}님,<br />
            {pendingMeds.length > 0 ? (
              <span className="text-amber-100">
                챙겨 드실 약이 <strong className="text-white underline underline-offset-4">{pendingMeds.length}개</strong> 남았어요!
              </span>
            ) : (
              <span className="text-white flex items-center gap-2 mt-1">
                오늘 약을 모두 드셨어요! <Sparkles className="w-5 h-5 text-yellow-200" />
              </span>
            )}
          </h2>

          <div className="mt-4 pt-3 border-t border-white/20 flex items-center justify-between text-xs text-orange-100 font-semibold">
            <span>자녀 연결: {senior.guardianName}</span>
            <span>배터리: {senior.batteryLevel}%</span>
          </div>
        </div>
      </section>

      {/* 2. 오늘 먹을 약 대시보드 목록 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-slate-800 flex items-center gap-1.5">
            <Clock className="w-5 h-5 text-orange-500" />
            <span>오늘의 복약 시간표</span>
          </h3>
          <button
            onClick={onOpenRegister}
            className="text-xs font-bold text-orange-600 flex items-center gap-1 hover:underline"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>새 약 등록</span>
          </button>
        </div>

        <div className="space-y-3">
          {medicines.map((med) => {
            const timeSlotLabel =
              med.timeSlot === 'MORNING' ? '아침' :
              med.timeSlot === 'LUNCH' ? '점심' :
              med.timeSlot === 'DINNER' ? '저녁' : '취침전';

            return (
              <div
                key={med.id}
                className={`p-4 rounded-3xl border-2 transition-all shadow-sm ${
                  med.isTaken
                    ? 'bg-slate-50 border-slate-200 opacity-80'
                    : 'bg-white border-orange-200 shadow-md'
                }`}
              >
                {/* 상단 클릭 영역 -> 약 상세 페이지로 이동 */}
                <div
                  onClick={() => handleClickMedCard(med.id)}
                  className="flex items-start justify-between gap-2 cursor-pointer active:opacity-80"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-xs font-black px-2.5 py-0.5 rounded-lg ${
                          med.isTaken
                            ? 'bg-slate-200 text-slate-600'
                            : 'bg-orange-100 text-orange-700'
                        }`}
                      >
                        {timeSlotLabel} • {med.scheduledTime}
                      </span>
                      {med.isTaken && (
                        <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {med.takenAt} 복용 완료
                        </span>
                      )}
                    </div>

                    <h4 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-1">
                      <span>{med.name}</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </h4>

                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      {med.hospitalName}
                    </p>

                    <p className="text-xs text-orange-800/80 mt-2 bg-orange-50/70 p-2 rounded-xl font-medium">
                      💡 {med.precautions}
                    </p>
                  </div>

                  {med.imageUrl && (
                    <img
                      src={med.imageUrl}
                      alt={med.name}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-100 shadow-sm flex-shrink-0"
                    />
                  )}
                </div>

                {/* 원터치 완료 버튼 */}
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => toggleMedicineTaken(med.id)}
                    className={`flex-1 py-3.5 px-4 rounded-2xl text-base font-black flex items-center justify-center gap-2 transition active:scale-95 shadow ${
                      med.isTaken
                        ? 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>{med.isTaken ? '복용 취소하기' : '약 먹었어요 (완료)'}</span>
                  </button>

                  <button
                    onClick={() => playVoiceGuide(`${med.name}, ${med.precautions}`)}
                    className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl active:scale-90 transition"
                    title="약 정보 소리 듣기"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. 다음 병원 방문 D-Day 대시보드 카드 */}
      {nextHospital && (
        <section
          onClick={() => handleClickHospitalCard(nextHospital.id)}
          className="bg-white rounded-3xl p-5 border-2 border-blue-100 shadow-sm cursor-pointer hover:border-blue-300 transition active:scale-98"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-blue-700 font-black">
              <Calendar className="w-5 h-5" />
              <span>다음 병원 방문 일정</span>
            </div>
            <span className="text-xs font-black bg-blue-600 text-white px-2.5 py-1 rounded-full">
              D-{nextHospital.dDay}
            </span>
          </div>

          <h4 className="text-xl font-black text-slate-800 flex items-center justify-between">
            <span>{nextHospital.hospitalName}</span>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </h4>
          <p className="text-sm font-bold text-blue-600 mt-0.5">
            {nextHospital.department} ({nextHospital.doctorName})
          </p>
          <p className="text-xs text-slate-500 mt-1 font-semibold">
            🗓️ {nextHospital.date} {nextHospital.time}
          </p>

          {/* 사전 금식 지침 경고 */}
          {nextHospital.fastingRequired && (
            <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-black text-rose-700">채혈 검사 금식 안내</span>
                <p className="text-xs text-rose-900 font-bold mt-0.5 leading-snug">
                  {nextHospital.fastingNote}
                </p>
              </div>
            </div>
          )}

          <p className="text-right text-[11px] text-blue-500 font-bold mt-2">
            상세 안내 및 위치 보기 &gt;
          </p>
        </section>
      )}

      {/* 4. 긴급 SOS 전화 연결 */}
      <section className="pt-2">
        <a
          href={`tel:${senior.emergencyPhone}`}
          className="w-full py-4 px-5 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-black text-base flex items-center justify-center gap-2.5 shadow-md active:scale-95 transition"
        >
          <PhoneCall className="w-5 h-5 animate-pulse" />
          <span>긴급 도움 요청 (자녀에게 바로 전화)</span>
        </a>
      </section>
    </div>
  );
};
