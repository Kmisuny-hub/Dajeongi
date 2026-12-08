import React, { useEffect } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { Volume2, X, Sparkles, Heart } from 'lucide-react';
import confetti from 'canvas-confetti';
import { playVoiceGuide } from '../../components/AudioGuide';

export const MedicineAlarmModal: React.FC = () => {
  const { activeAlarmId, medicines, toggleMedicineTaken, closeAlarm } = useDajeongStore();

  const currentMed = medicines.find((m) => m.id === activeAlarmId);

  useEffect(() => {
    if (currentMed) {
      // 알람 오픈 시 친절한 어린이/다정이 음성 가이드 재생
      playVoiceGuide(`할머니, 할아버지! 지금 ${currentMed.name} 드실 시간이에요!`);
    }
  }, [currentMed]);

  if (!currentMed) return null;

  const handleTakePill = () => {
    // 축하 폭죽 효과 (canvas-confetti)
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#F97316', '#10B981', '#3B82F6', '#F59E0B'],
    });

    toggleMedicineTaken(currentMed.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-sm rounded-[36px] overflow-hidden shadow-2xl border-4 border-orange-400 p-6 flex flex-col items-center text-center relative animate-soft-pulse">
        {/* 우측 상단 닫기 */}
        <button
          onClick={closeAlarm}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100"
          title="닫기"
        >
          <X className="w-6 h-6" />
        </button>

        {/* 상단 알람 뱃지 */}
        <div className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-orange-100 text-orange-700 font-black rounded-full text-sm mb-3">
          <Sparkles className="w-4 h-4 text-orange-500" />
          <span>지금 약 드실 시간이에요!</span>
        </div>

        {/* 약 사진 (크게 표시) */}
        {currentMed.imageUrl && (
          <div className="w-40 h-40 my-3 rounded-3xl overflow-hidden shadow-lg border-2 border-orange-200">
            <img
              src={currentMed.imageUrl}
              alt={currentMed.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* 약 정보 */}
        <h3 className="text-2xl font-black text-slate-800 tracking-tight mt-1">
          {currentMed.name}
        </h3>
        <p className="text-sm font-bold text-orange-600 mt-1">
          {currentMed.hospitalName}
        </p>

        {/* 알약 및 주의사항 */}
        <div className="my-4 w-full bg-orange-50 p-4 rounded-2xl border border-orange-100 text-left">
          <p className="text-xs font-bold text-orange-800">
            💊 드실 알약: {currentMed.pills.join(', ')}
          </p>
          <p className="text-xs text-slate-600 mt-1.5 font-medium">
            💡 {currentMed.precautions}
          </p>
        </div>

        {/* 음성 다시 듣기 */}
        <button
          onClick={() =>
            playVoiceGuide(`지금 ${currentMed.name} 드실 시간이에요! ${currentMed.precautions}`)
          }
          className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700 mb-5 hover:underline"
        >
          <Volume2 className="w-4 h-4" />
          <span>다시 소리로 듣기</span>
        </button>

        {/* 초대형 복약 완료 버튼 (60px 이상) */}
        <button
          onClick={handleTakePill}
          className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xl shadow-lg shadow-emerald-200 active:scale-95 transition flex items-center justify-center gap-2"
        >
          <Heart className="w-6 h-6 fill-white" />
          <span>약 먹었어요! (완료)</span>
        </button>
      </div>
    </div>
  );
};
