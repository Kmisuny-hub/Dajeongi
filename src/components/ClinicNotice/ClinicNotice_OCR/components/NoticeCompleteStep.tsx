import React from 'react';
import { ClinicAppointment } from '../../types';

interface NoticeCompleteStepProps {
  appointments: ClinicAppointment[];
  onComplete?: (appointments: ClinicAppointment[]) => void;
  onRegisterMore?: () => void;
}

/**
 * YYYY-MM-DD 문자열을 시니어 친화적 "YYYY/MM/DD (요일)" 포맷으로 변환
 */
function formatDateWithWeekday(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map((v) => parseInt(v, 10));
  if (!y || !m || !d) return dateStr;

  const dateObj = new Date(y, m - 1, d);
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const dayName = weekdays[dateObj.getDay()] || '';

  return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} (${dayName})`;
}

/**
 * 완료 화면에서 보여줄 날짜별 그룹 구조
 */
interface DateGroupSummary {
  date: string;
  formattedDate: string;
  hospitalName: string;
  departmentName: string;
  items: { time: string; content: string }[];
  generalMemos: string[];
}

export const NoticeCompleteStep: React.FC<NoticeCompleteStepProps> = ({
  appointments,
  onComplete,
  onRegisterMore,
}) => {
  // appointments 목록을 날짜(date) 기준으로 그룹화
  const dateGroups: DateGroupSummary[] = React.useMemo(() => {
    const map = new Map<string, DateGroupSummary>();

    appointments.forEach((appt) => {
      const d = appt.date || '';
      if (!map.has(d)) {
        map.set(d, {
          date: d,
          formattedDate: formatDateWithWeekday(d),
          hospitalName: appt.hospitalName || '',
          departmentName: appt.departmentName || appt.department || '',
          items: [],
          generalMemos: [],
        });
      }

      const group = map.get(d)!;
      const apptTime = appt.time && appt.time !== '00:00' ? appt.time : '';
      const firstMemo = appt.memo && appt.memo.length > 0 ? appt.memo[0] : '';

      // 첫 번째 메모가 일정 내용인 경우 아이템으로 추가
      if (apptTime || firstMemo) {
        group.items.push({
          time: apptTime,
          content: firstMemo,
        });
      }

      // 나머지 메모들은 공통 주의사항에 누적 (중복 제거)
      if (appt.memo && appt.memo.length > 1) {
        appt.memo.slice(1).forEach((m) => {
          if (m.trim() && !group.generalMemos.includes(m.trim())) {
            group.generalMemos.push(m.trim());
          }
        });
      } else if (appt.memo && appt.memo.length === 1 && !apptTime) {
        // 시간이 없는 단독 메모
        if (!group.generalMemos.includes(appt.memo[0])) {
          group.generalMemos.push(appt.memo[0]);
        }
      }
    });

    return Array.from(map.values());
  }, [appointments]);

  return (
    <div className="flex flex-col w-full max-w-xl mx-auto p-4 space-y-6">
      {/* 등록 완료 헤더 */}
      <div className="text-center space-y-3 pt-2">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#e6f4ea] text-[#137333] text-4xl mb-1 shadow-sm">
          ✓
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          병원 일정이 잘 등록되었어요!
        </h1>
        <p className="text-lg text-gray-600">
          잊지 않고 다녀오실 수 있도록 시간을 꼭 챙겨드릴게요.
        </p>
      </div>

      {/* 날짜별 일정 카드 목록 (동일 날짜는 1개 카드 내 번호순 배치) */}
      <div className="space-y-5">
        <div className="flex items-center justify-between px-1">
          <span className="text-lg font-bold text-slate-800">
            등록된 병원 일정 (총 {dateGroups.length}개 날짜)
          </span>
        </div>

        {dateGroups.map((group, gIdx) => (
          <div
            key={group.date || gIdx}
            className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm space-y-4 transition-all"
          >
            {/* 날짜 배지 */}
            <div className="flex items-center space-x-2">
              <span className="text-lg font-bold text-gray-600 bg-gray-100 px-3 py-1 rounded-xl">
                🗓️ {group.formattedDate || group.date}
              </span>
            </div>

            {/* 병원명 및 진료과 헤드라인 */}
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                {group.hospitalName} {group.departmentName}
              </h2>
            </div>

            {/* 해당 날짜의 세부 일정 목록 (1. [시간] [내용], 2. [시간] [내용]) */}
            {group.items.length > 0 && (
              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-2.5">
                <p className="text-sm font-bold text-[#137333]">진료 및 검사 일정</p>
                <div className="space-y-2">
                  {group.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start space-x-2.5 text-lg text-slate-900 leading-relaxed"
                    >
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#e6f4ea] text-[#137333] text-sm font-bold shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-2">
                        {item.time && (
                          <span className="font-bold text-[#137333] bg-white px-2 py-0.5 rounded-lg border border-gray-200 text-base">
                            ⏰ {item.time}
                          </span>
                        )}
                        <span className="font-semibold">{item.content || '예약 진료'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 주의사항 / 메모 리스트 */}
            {group.generalMemos.length > 0 && (
              <div className="pt-2 border-t border-gray-100 space-y-1.5">
                <p className="text-sm font-semibold text-gray-500">안내 및 주의사항</p>
                <ul className="space-y-1">
                  {group.generalMemos.map((memoText, mIdx) => (
                    <li
                      key={mIdx}
                      className="text-lg text-gray-700 leading-relaxed flex items-start space-x-1.5"
                    >
                      <span className="text-[#137333] font-bold">•</span>
                      <span>{memoText}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 액션 버튼 영역 */}
      <div className="pt-2 space-y-3">
        {/* [병원 일정 보기] 버튼 */}
        <button
          type="button"
          onClick={() => onComplete?.(appointments)}
          className="w-full h-16 bg-[#e6f4ea] hover:bg-green-100 active:bg-green-200 text-[#137333] font-bold text-xl rounded-xl transition-all flex items-center justify-center space-x-2 shadow-sm"
        >
          <span>병원 일정 보기</span>
        </button>

        {/* 추가 등록하기 버튼 */}
        {onRegisterMore && (
          <button
            type="button"
            onClick={onRegisterMore}
            className="w-full h-14 bg-white hover:bg-gray-50 active:bg-gray-100 text-gray-700 font-semibold text-lg rounded-xl border border-gray-200 transition-all flex items-center justify-center"
          >
            <span>다른 안내문 더 등록하기</span>
          </button>
        )}
      </div>
    </div>
  );
};
