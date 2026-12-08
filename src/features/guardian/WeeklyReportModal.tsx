import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { BarChart3, X, Award, CheckCircle2 } from 'lucide-react';

interface WeeklyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WeeklyReportModal: React.FC<WeeklyReportModalProps> = ({ isOpen, onClose }) => {
  const { weeklyReport, senior } = useDajeongStore();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl p-6 max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-orange-100 text-orange-600 rounded-xl">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-800">주간 안심 복약 리포트</h3>
              <p className="text-xs text-slate-400">{weeklyReport.weekRange}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 상단 성공률 스코어 카드 */}
        <div className="bg-gradient-to-tr from-orange-500 to-amber-500 rounded-3xl p-5 text-white shadow-md text-center">
          <span className="text-xs font-bold bg-white/20 px-3 py-1 rounded-full inline-block mb-2">
            {senior.name} 복약 성공률
          </span>
          <div className="flex items-baseline justify-center gap-1 my-1">
            <span className="text-5xl font-black tracking-tight">{weeklyReport.averageRate}</span>
            <span className="text-2xl font-bold">%</span>
          </div>
          <p className="text-xs text-orange-100 font-medium">
            목표 성공률({weeklyReport.targetRate}%)을 달성하여 건강을 잘 지키고 계세요! 👏
          </p>

          <div className="mt-4 pt-3 border-t border-white/20 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-orange-200">총 복약 완료</span>
              <p className="font-bold text-sm">
                {weeklyReport.totalTaken} / {weeklyReport.totalScheduled}회
              </p>
            </div>
            <div>
              <span className="text-orange-200">연속 성공 일수</span>
              <p className="font-bold text-sm">{weeklyReport.streakDays}일 연속 완벽 복용</p>
            </div>
          </div>
        </div>

        {/* 요일별 복약 그래프 (막대 차트) */}
        <div className="mt-6">
          <h4 className="text-xs font-black text-slate-700 mb-3 flex items-center gap-1">
            <Award className="w-4 h-4 text-orange-500" />
            <span>요일별 복약 이행 현황</span>
          </h4>

          <div className="grid grid-cols-7 gap-1.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-100 items-end h-40">
            {weeklyReport.days.map((day, idx) => {
              const isToday = day.dayName.includes('오늘');
              const heightPercent = Math.max(15, day.rate);

              return (
                <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-bold text-slate-500 font-mono">
                    {day.rate}%
                  </span>
                  <div className="w-full bg-slate-200 rounded-t-lg overflow-hidden h-24 flex items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        day.rate >= 90
                          ? 'bg-emerald-500'
                          : day.rate >= 60
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      isToday ? 'text-orange-600 font-black' : 'text-slate-600'
                    }`}
                  >
                    {day.dayName.slice(0, 1)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 종합 평가 피드백 */}
        <div className="mt-5 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-900 leading-relaxed font-medium">
            <strong>다정이 주간 분석:</strong> 부모님께서 식후 복약 알람을 제시간에 잘 인지하고 계십니다. 이번 주 목요일에는 진료 예정이 있으니, 방문 전날 물 포함 금식 지침을 다시 한번 리마인드해 주세요.
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-3.5 bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm rounded-2xl shadow transition active:scale-95 mt-5"
        >
          확인 완료
        </button>
      </div>
    </div>
  );
};
