import React from 'react';
import { RegisterStep } from '../types';

interface StepProgressBarProps {
  currentStep: RegisterStep;
  totalSteps?: number;
}

const STEP_LABELS = ['병원 선택', '날짜·시간', '상세 정보', '등록 완료'];

export const StepProgressBar: React.FC<StepProgressBarProps> = ({
  currentStep,
  totalSteps = 4,
}) => {
  return (
    <div className="w-full py-3 px-4 bg-white border-b border-gray-100">
      <div className="flex items-center justify-between relative">
        {/* Progress Background Line */}
        <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-1 bg-gray-200 z-0" />
        
        {/* Active Progress Line */}
        <div
          className="absolute left-4 top-1/2 -translate-y-1/2 h-1 bg-blue-600 transition-all duration-300 z-0"
          style={{
            width: `${((currentStep - 1) / (totalSteps - 1)) * 100}%`,
          }}
        />

        {/* Step Circles */}
        {STEP_LABELS.map((label, index) => {
          const stepNum = index + 1;
          const isCompleted = stepNum < currentStep;
          const isCurrent = stepNum === currentStep;

          return (
            <div key={label} className="relative z-10 flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200 ${
                  isCompleted
                    ? 'bg-blue-600 text-white ring-4 ring-blue-50'
                    : isCurrent
                    ? 'bg-blue-600 text-white ring-4 ring-blue-100 shadow-sm'
                    : 'bg-gray-200 text-gray-500'
                }`}
              >
                {stepNum}
              </div>
              <span
                className={`text-[11px] mt-1 font-medium ${
                  isCurrent ? 'text-blue-600 font-bold' : isCompleted ? 'text-gray-700' : 'text-gray-400'
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
