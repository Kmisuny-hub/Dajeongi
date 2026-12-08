import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import {
  Battery,
  BatteryCharging,
  Clock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  PhoneCall,
  PlusCircle,
  ChevronRight,
} from 'lucide-react';

interface GuardianDashboardProps {
  onOpenMedicineDetail: (id: string) => void;
  onOpenHospitalDetail: (id: string) => void;
  onOpenRegister: () => void;
}

export const GuardianDashboard: React.FC<GuardianDashboardProps> = ({
  onOpenMedicineDetail,
  onOpenHospitalDetail,
  onOpenRegister,
}) => {
  const { senior, medicines, hospitals, toggleMedicineTaken, selectMedicine, selectHospital } =
    useDajeongStore();

  const nextHospital = hospitals[0];
  const takenCount = medicines.filter((m) => m.isTaken).length;
  const totalCount = medicines.length;
  const progressPercent = Math.round((takenCount / (totalCount || 1)) * 100);

  const handleClickMed = (id: string) => {
    selectMedicine(id);
    onOpenMedicineDetail(id);
  };

  const handleClickHospital = (id: string) => {
    selectHospital(id);
    onOpenHospitalDetail(id);
  };

  return (
    <div className="p-5 space-y-6">
      {/* 1. 상단 부모님 상태 모니터링 카드 */}
      <section className="bg-slate-800 text-white rounded-3xl p-5 shadow-lg relative overflow-hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 font-black text-xl">
              {senior.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-white">{senior.name}</h2>
                <span className="text-[11px] bg-slate-700 text-slate-300 font-bold px-2 py-0.5 rounded-full">
                  {senior.age}세
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                최근 접속: <span className="text-emerald-400 font-bold">{senior.lastActiveTime}</span>
              </p>
            </div>
          </div>

          {/* 배터리 상태 */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-700/80 border border-slate-600">
            {senior.isCharging ? (
              <BatteryCharging className="w-4 h-4 text-emerald-400" />
            ) : (
              <Battery
                className={`w-4 h-4 ${
                  senior.batteryLevel <= 20 ? 'text-rose-400 animate-pulse' : 'text-slate-300'
                }`}
              />
            )}
            <span
              className={`text-xs font-mono font-bold ${
                senior.batteryLevel <= 20 ? 'text-rose-400' : 'text-slate-200'
              }`}
            >
              {senior.batteryLevel}%
            </span>
          </div>
        </div>

        {/* 오늘 복약 진행 바 */}
        <div className="mt-5 pt-4 border-t border-slate-700">
          <div className="flex justify-between items-center text-xs mb-1.5 font-bold">
            <span className="text-slate-300">오늘 복약 진행도</span>
            <span className="text-orange-400 font-mono">
              {takenCount} / {totalCount} 완료 ({progressPercent}%)
            </span>
          </div>
          <div className="w-full bg-slate-700 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-orange-500 to-amber-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* 2. 오늘 부모님 복약 타임라인 */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-slate-800 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-orange-500" />
            <span>오늘 복약 타임라인</span>
          </h3>
          <button
            onClick={onOpenRegister}
            className="text-xs font-bold text-orange-600 flex items-center gap-1 hover:underline"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>일정 대리 등록</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {medicines.map((med) => {
            const timeSlotLabel =
              med.timeSlot === 'MORNING' ? '아침' :
              med.timeSlot === 'LUNCH' ? '점심' :
              med.timeSlot === 'DINNER' ? '저녁' : '취침전';

            return (
              <div
                key={med.id}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between gap-3"
              >
                <div
                  onClick={() => handleClickMed(med.id)}
                  className="flex items-start gap-3 flex-1 cursor-pointer active:opacity-80"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMedicineTaken(med.id);
                    }}
                    className={`mt-0.5 p-1 rounded-full transition ${
                      med.isTaken ? 'text-emerald-600' : 'text-slate-300 hover:text-slate-400'
                    }`}
                    title="원격 복약 상태 확인 / 토글"
                  >
                    <CheckCircle2 className="w-6 h-6" />
                  </button>

                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-500">
                        {timeSlotLabel} • {med.scheduledTime}
                      </span>
                      {med.isTaken ? (
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded-md">
                          {med.takenAt} 복용 완료
                        </span>
                      ) : (
                        <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded-md">
                          미복용
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-black text-slate-800 mt-0.5 flex items-center justify-between">
                      <span>{med.name}</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </h4>
                    <p className="text-[11px] text-slate-400">{med.hospitalName}</p>
                  </div>
                </div>

                {med.imageUrl && (
                  <img
                    src={med.imageUrl}
                    alt={med.name}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-100 flex-shrink-0"
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. 다음 병원 방문 예정 모니터링 */}
      {nextHospital && (
        <section
          onClick={() => handleClickHospital(nextHospital.id)}
          className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3 cursor-pointer hover:border-blue-300 transition active:scale-98"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-600 font-black text-sm">
              <Calendar className="w-4 h-4" />
              <span>부모님 병원 방문 예정</span>
            </div>
            <span className="text-xs font-black bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
              D-{nextHospital.dDay}
            </span>
          </div>

          <div>
            <h4 className="text-base font-black text-slate-800 flex items-center justify-between">
              <span>{nextHospital.hospitalName}</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </h4>
            <p className="text-xs font-bold text-slate-600 mt-0.5">
              {nextHospital.department} ({nextHospital.doctorName})
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              🗓️ {nextHospital.date} {nextHospital.time}
            </p>
          </div>

          {nextHospital.fastingRequired && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-rose-800">보호자 필독 (금식 안내):</span>
                <p className="text-rose-900 mt-0.5 font-medium">{nextHospital.fastingNote}</p>
              </div>
            </div>
          )}

          <p className="text-right text-[11px] text-blue-500 font-bold">
            상세 일정 및 동행 메모 확인 &gt;
          </p>
        </section>
      )}

      {/* 4. 부모님께 안부 전화 */}
      <section className="pt-2">
        <a
          href={`tel:${senior.emergencyPhone}`}
          className="w-full py-3.5 px-4 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-95 transition"
        >
          <PhoneCall className="w-4 h-4" />
          <span>부모님께 안부 전화 걸기 ({senior.emergencyPhone})</span>
        </a>
      </section>
    </div>
  );
};
