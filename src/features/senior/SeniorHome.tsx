import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { CheckCircle2, Clock, Calendar, AlertCircle, PhoneCall, Volume2, BellRing, Sparkles } from 'lucide-react';
import { playVoiceGuide } from '../../components/AudioGuide';

interface SeniorHomeProps {
  onOpenRegisterMedicine: () => void;
  onOpenRegisterHospital: () => void;
}

export const SeniorHome: React.FC<SeniorHomeProps> = ({
  onOpenRegisterMedicine,
  onOpenRegisterHospital,
}) => {
  const { senior, medicines, hospitals, toggleMedicineTaken, triggerAlarm } = useDajeongStore();

  const nextHospital = hospitals[0];
  const pendingMedicines = medicines.filter((m) => !m.isTaken);
  const takenMedicines = medicines.filter((m) => m.isTaken);

  const handleVoiceSummary = () => {
    const text = `안녕하세요 ${senior.name}. 오늘 드실 약 ${medicines.length}가지 중 ${takenMedicines.length}가지를 드셨습니다. 다음 병원 진료는 ${nextHospital?.hospitalName || '없습니다'}이며, ${nextHospital ? nextHospital.dDay + '일 남았습니다.' : ''}`;
    playVoiceGuide(text);
  };

  return (
    <div className="p-5 space-y-6">
      {/* 1. 상단 환영 및 음성 요약 바 */}
      <section className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-3xl p-5 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full">
              오늘도 건강하고 다정하게 🧡
            </span>
            <button
              onClick={handleVoiceSummary}
              className="flex items-center gap-1.5 bg-white text-orange-600 px-3 py-1.5 rounded-full text-xs font-black shadow active:scale-90 transition"
              title="오늘 일정 음성으로 듣기"
            >
              <Volume2 className="w-4 h-4" />
              <span>소리 안내</span>
            </button>
          </div>

          <h2 className="text-2xl font-black mt-3 leading-tight tracking-tight">
            {senior.name}님,<br />
            {pendingMedicines.length > 0 ? (
              <span className="text-amber-100">
                챙겨 드실 약이 <strong className="text-white underline underline-offset-4">{pendingMedicines.length}개</strong> 남았어요!
              </span>
            ) : (
              <span className="text-white flex items-center gap-2 mt-1">
                오늘 약을 모두 드셨어요! <Sparkles className="w-5 h-5 text-yellow-200" />
              </span>
            )}
          </h2>

          <div className="mt-4 pt-3 border-t border-white/20 flex items-center justify-between text-xs text-orange-100">
            <span>자녀 연결: {senior.guardianName}</span>
            <span>배터리: {senior.batteryLevel}%</span>
          </div>
        </div>
      </section>

      {/* 2. 복약 알람 테스트 (체험 버튼) */}
      {pendingMedicines.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
            <BellRing className="w-4 h-4 text-amber-600 animate-bounce" />
            <span>약 먹을 시간 알림 미리보기</span>
          </div>
          <button
            onClick={() => triggerAlarm(pendingMedicines[0].id)}
            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white text-xs font-black rounded-xl shadow-sm transition"
          >
            알람 울리기
          </button>
        </div>
      )}

      {/* 3. 오늘 먹을 약 목록 (SS-00 메인) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-slate-800 flex items-center gap-1.5">
            <Clock className="w-5 h-5 text-orange-500" />
            <span>오늘의 복약 시간표</span>
          </h3>
          <button
            onClick={onOpenRegisterMedicine}
            className="text-xs font-bold text-orange-600 hover:underline"
          >
            + 약 추가하기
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
                <div className="flex items-start justify-between gap-2">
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

                    <h4 className="text-xl font-black text-slate-800 tracking-tight">
                      {med.name}
                    </h4>

                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      {med.hospitalName}
                    </p>

                    <p className="text-xs text-orange-800/80 mt-2 bg-orange-50/60 p-2 rounded-xl font-medium">
                      💡 {med.precautions}
                    </p>
                  </div>

                  {/* 약 알약 사진 썸네일 */}
                  {med.imageUrl && (
                    <img
                      src={med.imageUrl}
                      alt={med.name}
                      className="w-16 h-16 rounded-2xl object-cover border border-slate-100 shadow-sm flex-shrink-0"
                    />
                  )}
                </div>

                {/* 원터치 완료 버튼 (크고 누르기 쉽게 - 60px 타겟) */}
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
                    title="약 정보 읽어주기"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. 다음 병원 방문 일정 (SS-02) */}
      {nextHospital && (
        <section className="bg-white rounded-3xl p-5 border-2 border-blue-100 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-blue-700 font-black">
              <Calendar className="w-5 h-5" />
              <span>다음 병원 방문 약속</span>
            </div>
            <span className="text-xs font-black bg-blue-600 text-white px-2.5 py-1 rounded-full">
              D-{nextHospital.dDay}
            </span>
          </div>

          <h4 className="text-xl font-black text-slate-800">
            {nextHospital.hospitalName}
          </h4>
          <p className="text-sm font-bold text-blue-600 mt-0.5">
            {nextHospital.department} ({nextHospital.doctorName})
          </p>
          <p className="text-xs text-slate-500 mt-1 font-semibold">
            🗓️ {nextHospital.date} {nextHospital.time}
          </p>

          {/* 금식 지침 경고 카드 (기획서 핵심) */}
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

          <div className="mt-3 flex justify-end">
            <button
              onClick={onOpenRegisterHospital}
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              + 다른 병원 추가
            </button>
          </div>
        </section>
      )}

      {/* 5. 긴급 SOS 전화 연결 (R-8 정책 반영) */}
      <section className="pt-2">
        <a
          href={`tel:${senior.emergencyPhone}`}
          className="w-full py-4 px-5 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-black text-base flex items-center justify-center gap-2.5 shadow-md active:scale-95 transition"
        >
          <PhoneCall className="w-5 h-5 animate-pulse" />
          <span>긴급 도움 요청 (자녀에게 바로 전화)</span>
        </a>
        <p className="text-center text-[11px] text-slate-400 mt-2">
          누르면 보호자({senior.guardianName})에게 바로 연결됩니다.
        </p>
      </section>
    </div>
  );
};
