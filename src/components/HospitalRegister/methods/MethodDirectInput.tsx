import React from 'react';
import { Edit3 } from 'lucide-react';

interface MethodDirectInputProps {
  onSelect: () => void;
}

export const MethodDirectInput: React.FC<MethodDirectInputProps> = ({ onSelect }) => {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full p-5 bg-white border-2 border-gray-200 hover:border-blue-500 rounded-2xl flex items-center gap-4 text-left transition-all active:scale-[0.98] shadow-sm hover:shadow-md"
    >
      <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center flex-shrink-0 text-blue-600">
        <Edit3 className="w-7 h-7" />
      </div>
      <div>
        <h4 className="text-lg font-bold text-gray-900">직접 입력해서 등록</h4>
        <p className="text-sm text-gray-500 mt-0.5">
          병원 이름, 진료과, 예약 날짜를 차례대로 입력해요
        </p>
      </div>
    </button>
  );
};
