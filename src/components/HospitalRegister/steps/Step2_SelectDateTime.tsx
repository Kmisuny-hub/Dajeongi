import React from 'react';
import { Calendar as CalendarIcon, Bell } from 'lucide-react';
import { HospitalFormData } from '../types';
import { HospitalTimePicker } from '../ui/HospitalTimePicker';

interface Step2Props {
  formData: HospitalFormData;
  updateFormData: (fields: Partial<HospitalFormData>) => void;
  onNext: () => void;
  onPrev: () => void;
}

const ALARM_OPTIONS = [
  { label: '당일 1시간 전', value: 60 },
  { label: '당일 2시간 전', value: 120 },
  { label: '하루 전(오전 9시)', value: 1440 },
];

export const Step2_SelectDateTime: React.FC<Step2Props> = ({
  formData,
  updateFormData,
  onNext,
  onPrev,
}) => {
  return (
    <div className="space-y-6 pb-24">
      {/* 타이틀 안내 */}
      <div>
        <h2 className="text-xl font-bold text-gray-900">방문 일정을 알려주세요</h2>
        <p className="text-sm text-gray-500 mt-1">
          예약된 날짜와 시간을 입력하면 잊지 않게 미리 알려드려요.
        </p>
      </div>

      {/* 날짜 선택 */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
          <CalendarIcon className="w-4 h-4 text-blue-600" />
          <span>방문 날짜</span>
        </label>
        <input
          type="date"
          value={formData.visitDate}
          onChange={(e) => updateFormData({ visitDate: e.target.value })}
          className="w-full text-lg font-bold p-3.5 border border-gray-300 rounded-2xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* 시간 선택 */}
      <div className="pt-2">
        <HospitalTimePicker
          value={formData.visitTime}
          onChange={(time) => updateFormData({ visitTime: time })}
        />
      </div>

      {/* 정기 진료 및 알림 설정 */}
      <div className="pt-4 border-t border-gray-100 space-y-4">
        {/* 정기 진료 여부 토글 */}
        <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl">
          <div>
            <div className="font-semibold text-gray-900 text-sm">정기 방문 일정</div>
            <div className="text-xs text-gray-500 mt-0.5">매월 또는 주기적으로 방문하는 병원인가요?</div>
          </div>
          <input
            type="checkbox"
            checked={formData.isRoutine}
            onChange={(e) => updateFormData({ isRoutine: e.target.checked })}
            className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
          />
        </div>

        {/* 알림 시간 선택 */}
        <div>
          <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
            <Bell className="w-4 h-4 text-blue-600" />
            <span>일정 미리 알림</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {ALARM_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateFormData({ alarmMinutesBefore: opt.value })}
                className={`py-2 px-1 text-xs rounded-xl font-medium border text-center transition-colors ${
                  formData.alarmMinutesBefore === opt.value
                    ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-sm'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 하단 버튼 바 */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/90 backdrop-blur border-t border-gray-100 max-w-md mx-auto flex gap-3">
        <button
          type="button"
          onClick={onPrev}
          className="w-1/3 py-4 rounded-2xl text-base font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
        >
          이전
        </button>
        <button
          type="button"
          onClick={onNext}
          className="w-2/3 py-4 rounded-2xl text-base font-bold bg-blue-600 text-white shadow-md active:scale-[0.98] transition-all"
        >
          다음 단계로 (2/3)
        </button>
      </div>
    </div>
  );
};
