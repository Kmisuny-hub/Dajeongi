import React from 'react';
import { Mic } from 'lucide-react';

interface MethodVoiceInputProps {
  onSelect: () => void;
}

export const MethodVoiceInput: React.FC<MethodVoiceInputProps> = ({ onSelect }) => {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full p-5 bg-white border-2 border-gray-200 hover:border-purple-500 rounded-2xl flex items-center gap-4 text-left transition-all active:scale-[0.98] shadow-sm hover:shadow-md"
    >
      <div className="w-14 h-14 bg-purple-50 rounded-2xl flex items-center justify-center flex-shrink-0 text-purple-600">
        <Mic className="w-7 h-7" />
      </div>
      <div>
        <h4 className="text-lg font-bold text-gray-900">말(음성)로 등록하기</h4>
        <p className="text-sm text-gray-500 mt-0.5">
          "다음 주 화요일 오전 10시 내과 예약해줘"처럼 말씀하세요
        </p>
      </div>
    </button>
  );
};
