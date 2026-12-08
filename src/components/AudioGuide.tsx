import { Volume2 } from 'lucide-react';

interface AudioGuideProps {
  text: string;
  autoPlay?: boolean;
}

export function playVoiceGuide(message: string) {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel(); // 이전 재생 중단
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = 'ko-KR';
  utterance.rate = 0.9; // 어르신을 위해 약간 느리고 또박또박하게
  utterance.pitch = 1.1; // 친근하고 밝은 톤

  window.speechSynthesis.speak(utterance);
}

export const AudioGuideButton: React.FC<AudioGuideProps> = ({ text }) => {
  return (
    <button
      onClick={() => playVoiceGuide(text)}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-100 hover:bg-orange-200 text-orange-800 text-sm font-semibold transition active:scale-95"
      title="음성으로 듣기"
    >
      <Volume2 className="w-4 h-4 text-orange-600 animate-pulse" />
      <span>소리 듣기</span>
    </button>
  );
};
