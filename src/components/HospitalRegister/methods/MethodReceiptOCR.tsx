import React from 'react';
import { Camera, Sparkles } from 'lucide-react';

interface MethodReceiptOCRProps {
  onSelect: () => void;
}

export const MethodReceiptOCR: React.FC<MethodReceiptOCRProps> = ({ onSelect }) => {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full p-5 bg-white border-2 border-gray-200 hover:border-emerald-500 rounded-2xl flex items-center gap-4 text-left transition-all active:scale-[0.98] shadow-sm hover:shadow-md relative overflow-hidden"
    >
      <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center flex-shrink-0 text-emerald-600">
        <Camera className="w-7 h-7" />
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-1.5">
          <h4 className="text-lg font-bold text-gray-900">진료비 영수증 / 예약증 촬영</h4>
          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5">
            <Sparkles className="w-3 h-3" /> AI 자동인식
          </span>
        </div>
        <p className="text-sm text-gray-500 mt-0.5">
          영수증이나 예약표를 찍으면 일정을 자동으로 채워줘요
        </p>
      </div>
    </button>
  );
};
