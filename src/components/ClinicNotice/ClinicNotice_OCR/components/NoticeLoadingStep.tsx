import React from 'react';

interface NoticeLoadingStepProps {
  onCancel?: () => void;
}

export const NoticeLoadingStep: React.FC<NoticeLoadingStepProps> = ({ onCancel }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] w-full max-w-xl mx-auto p-6 space-y-8">
      {/* 애니메이션 원형 인디케이터 */}
      <div className="relative flex items-center justify-center">
        <div className="w-24 h-24 border-4 border-green-100 border-t-[#137333] rounded-full animate-spin" />
        <div className="absolute text-3xl">🔍</div>
      </div>

      {/* 텍스트 안내 */}
      <div className="text-center space-y-3">
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
          안내문을 꼼꼼히 읽고 있어요...
        </h2>
        <p className="text-lg text-gray-600 leading-relaxed">
          병원 이름, 진료받은 날짜와<br />
          다음 예약 일정을 확인하고 있습니다.
        </p>
        <p className="text-base text-gray-400">
          잠시만 기다려 주세요 (약 3~5초 소요)
        </p>
      </div>

      {/* 취소 버튼 */}
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-3 text-lg font-medium text-gray-500 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-xl transition-all"
        >
          취소하고 다시 찍기
        </button>
      )}
    </div>
  );
};
