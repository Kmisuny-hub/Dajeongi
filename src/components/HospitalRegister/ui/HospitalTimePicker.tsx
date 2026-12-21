import React from 'react';
import { Clock } from 'lucide-react';

interface HospitalTimePickerProps {
  value: string; // HH:mm
  onChange: (time: string) => void;
}

const FREQUENT_TIMES = ['09:00', '10:00', '11:00', '14:00', '15:30', '16:30'];

export const HospitalTimePicker: React.FC<HospitalTimePickerProps> = ({
  value,
  onChange,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-gray-700 font-medium text-sm">
        <Clock className="w-4 h-4 text-blue-600" />
        <span>진료 예약 시간 선택</span>
      </div>

      {/* 직접 입력 인풋 */}
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full text-xl font-bold p-3 text-center border-2 border-blue-200 rounded-xl bg-blue-50/50 focus:outline-none focus:border-blue-600"
      />

      {/* 자주 선택하는 시간 퀵 버튼 (시니어 친화적) */}
      <div className="grid grid-cols-3 gap-2">
        {FREQUENT_TIMES.map((time) => (
          <button
            key={time}
            type="button"
            onClick={() => onChange(time)}
            className={`py-2 text-sm rounded-lg font-medium border transition-colors ${
              value === time
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {time}
          </button>
        ))}
      </div>
    </div>
  );
};
