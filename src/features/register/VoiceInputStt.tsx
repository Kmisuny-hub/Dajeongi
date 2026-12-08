import React, { useState } from 'react';
import { Mic, MicOff, Sparkles, Loader2, Volume2 } from 'lucide-react';

interface VoiceInputSttProps {
  onParsedResult: (parsed: {
    hospitalName: string;
    department: string;
    date: string;
    time: string;
    fastingRequired: boolean;
    memo: string;
  }) => void;
}

export const VoiceInputStt: React.FC<VoiceInputSttProps> = ({ onParsedResult }) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');

  const handleSimulateVoice = () => {
    setIsListening(true);
    setTranscript('말씀해 주세요... (예: "다음 주 수요일 11시 한국병원 안과 검진 예약해줘")');

    setTimeout(() => {
      setIsListening(false);
      const recognized = '다음 주 수요일 오전 11시 한국병원 안과 검진 예약해줘';
      setTranscript(`"${recognized}"`);

      // 파싱된 결과 전달
      onParsedResult({
        hospitalName: '한국병원 본원',
        department: '안과 (백내장 정기 검진)',
        date: '2026-12-17',
        time: '11:00',
        fastingRequired: false,
        memo: '음성 명령으로 등록됨: 안압 및 시력 검사',
      });
    }, 2500);
  };

  return (
    <div className="bg-blue-900 rounded-3xl p-5 text-white text-center border-2 border-blue-700 shadow-inner space-y-4">
      <div className="flex items-center justify-between text-xs text-blue-300">
        <span className="flex items-center gap-1 font-bold">
          <Volume2 className="w-4 h-4 text-blue-400" />
          음성 STT 말로 등록
        </span>
        <span className="text-amber-300 font-bold">인공지능 음성 인식</span>
      </div>

      <div className="p-4 bg-blue-950/80 rounded-2xl border border-blue-800 min-h-[80px] flex flex-col items-center justify-center">
        {isListening ? (
          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>음성을 듣고 있어요... 말씀해 주세요!</span>
          </div>
        ) : (
          <p className="text-xs text-blue-200 font-medium">
            {transcript || '마이크 버튼을 누르고 병원 이름과 시간을 말씀해 주세요'}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={handleSimulateVoice}
        disabled={isListening}
        className={`w-full py-4 px-4 font-black text-sm rounded-2xl shadow transition active:scale-95 flex items-center justify-center gap-2 ${
          isListening
            ? 'bg-rose-500 text-white animate-pulse'
            : 'bg-blue-500 hover:bg-blue-600 text-white'
        }`}
      >
        {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        <span>{isListening ? '음성 분석 중...' : '마이크 누르고 말로 등록하기'}</span>
      </button>

      {transcript && !isListening && (
        <p className="text-xs text-emerald-400 font-bold flex items-center justify-center gap-1 animate-fade-in">
          <Sparkles className="w-3.5 h-3.5" />
          <span>말씀하신 내용으로 병원 일정 항목을 채웠어요!</span>
        </p>
      )}
    </div>
  );
};
