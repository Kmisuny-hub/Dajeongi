import React from 'react';
import { ClinicAppointment } from '../types';

interface STTCompleteStepProps {
  appointments: ClinicAppointment[];
  onComplete?: (appointments: ClinicAppointment[]) => void;
  onRegisterMore?: () => void;
}

/**
 * YYYY-MM-DD 및 HH:MM 문자열을 시니어 친화적 "YYYY/MM/DD (요일) HH:MM" 포맷으로 변환
 */
function formatAppointmentDateTime(dateStr: string, timeStr?: string | null): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map((v) => parseInt(v, 10));
  if (!y || !m || !d) return dateStr;

  const dateObj = new Date(y, m - 1, d);
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const dayName = weekdays[dateObj.getDay()] || '';

  const formattedDate = `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} (${dayName})`;
  const formattedTime = timeStr && timeStr !== '00:00' ? ` ${timeStr}` : '';

  return `${formattedDate}${formattedTime}`;
}

export const STTCompleteStep: React.FC<STTCompleteStepProps> = ({
  appointments,
  onComplete,
  onRegisterMore,
}) => {
  return (
    <div className="flex flex-col w-full max-w-xl mx-auto p-4 space-y-6">
      {/* 등록 완료 헤더 */}
      <div className="text-center space-y-2 pt-2">
        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-4xl shadow-md">
          ✅
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          병원 일정이 잘 등록되었어요!
        </h1>
        <p className="text-lg text-gray-600">
          말씀하신 일정대로 잊지 않고 다녀오실 수 있게 시간을 꼭 챙겨드릴게요.
        </p>
      </div>

      {/* 등록된 진료 일정 카드 목록 */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <span className="text-lg font-bold text-slate-800">
            등록된 병원 일정 ({appointments.length}건)
          </span>
        </div>

        {appointments.map((item) => {
          const formattedDateTime = formatAppointmentDateTime(item.date, item.time);

          return (
            <div
              key={item.id}
              className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-3 transition-all"
            >
              {formattedDateTime && (
                <div className="flex items-center space-x-2">
                  <span className="text-lg font-semibold text-gray-500">
                    🗓️ {formattedDateTime}
                  </span>
                </div>
              )}

              <div className="text-2xl font-bold text-slate-900">
                {item.hospitalName}
              </div>

              {item.departmentName && (
                <div className="inline-block bg-orange-50 text-orange-800 font-bold text-base px-3 py-1 rounded-xl">
                  {item.departmentName}
                </div>
              )}

              {item.memo && item.memo.length > 0 && (
                <div className="pt-2 border-t border-gray-100 space-y-1">
                  <span className="text-sm font-bold text-gray-500">주의사항:</span>
                  <ul className="list-disc list-inside text-base text-gray-700 space-y-1 pl-1">
                    {item.memo.map((m, idx) => (
                      <li key={idx}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 액션 버튼 그룹 */}
      <div className="space-y-3 pt-2">
        <button
          type="button"
          onClick={() => onComplete?.(appointments)}
          className="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-2xl py-4 rounded-3xl shadow-lg shadow-orange-200 transition-all transform active:scale-98"
        >
          확인 완료 ✨
        </button>

        {onRegisterMore && (
          <button
            type="button"
            onClick={onRegisterMore}
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-lg py-3.5 rounded-2xl transition-all"
          >
            + 다른 병원 일정 더 등록하기
          </button>
        )}
      </div>
    </div>
  );
};
