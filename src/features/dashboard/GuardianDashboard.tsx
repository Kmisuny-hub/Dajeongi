import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  useDajeongStore,
  calculateKoreanAge,
  getRegisteredSeniorsPool,
  isMedicineForSenior,
  isHospitalForSenior,
} from '../../store/dajeongStore';
import { useActiveSenior } from '../../context/ActiveSeniorContext';
import { TodayMedicineDashboard } from './TodayMedicineDashboard';
import { WeeklyHospitalDashboard } from './WeeklyHospitalDashboard';
import { SafeReportCard } from '../../components/SafeReport';
import { UserPlus, X, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { subscribeSeniorBatteryStatus, SeniorBatteryStatus } from '../../services/batteryService';
import { storageService } from '../../services/storageService';

import { MedicineTimeSlot } from '../../types';

interface GuardianDashboardProps {
  onOpenMedicineDetail?: (id: string) => void;
  onOpenHospitalDetail?: (id: string) => void;
  onOpenRegisterMedicine: () => void;
  onOpenRegisterHospital: () => void;
  onOpenPairing?: () => void;
  onOpenMedicineSlotDetail?: (slot: MedicineTimeSlot) => void;
}

/**
 * [개발자 A 전담 영역] 보호자 홈 대시보드 화면
 * 1. 1:N 시니어 연동 탭: 로그인 정보가 '자녀'이면서 '연동된 어르신 목록'이 존재할 경우에만 노출 (최대 10명)
 * 2. 연동된 어르신이 0명일 경우 전용 0명 화면 제공 (초대코드 연동 모달 연동)
 * 3. 약 대시보드: 회원가입/로그인 시 입력한 이름 및 생년월일 기반 한국식 나이 자동 계산 바인딩
 */
export const GuardianDashboard: React.FC<GuardianDashboardProps> = ({
  onOpenMedicineDetail: _onOpenMedicineDetail,
  onOpenHospitalDetail,
  onOpenRegisterMedicine,
  onOpenRegisterHospital,
  onOpenPairing,
  onOpenMedicineSlotDetail,
}) => {
  const {
    senior,
    seniors,
    switchSenior,
    medicines,
    allMedicines,
    hospitals,
    connectSeniorByPairCode,
  } = useDajeongStore();

  const { activeSeniorId, setActiveSeniorId, targetSeniorId } = useActiveSenior();

  // 브라우저 탭 간 또는 다른 화면에서 바뀐 activeSeniorId 동기화
  useEffect(() => {
    if (activeSeniorId && senior?.id !== activeSeniorId) {
      switchSenior(activeSeniorId);
    }
  }, [activeSeniorId, senior?.id]);

  // 초대코드 연동 모달 상태
  const [isPairingModalOpen, setIsPairingModalOpen] = useState(false);
  const [inputPairCode, setInputPairCode] = useState('');
  const [inputSeniorName, setInputSeniorName] = useState('');
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleOpenInviteModal = () => {
    if (onOpenPairing) {
      onOpenPairing();
    } else {
      setInputPairCode('');
      setInputSeniorName('');
      setPairingError(null);
      setIsPairingModalOpen(true);
    }
  };

  const handlePairSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputPairCode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setPairingError('6자리 초대코드를 정확히 입력해 주세요.');
      return;
    }

    const res = connectSeniorByPairCode(clean, inputSeniorName.trim() || undefined);
    if (!res.success) {
      setPairingError(res.message);
      return;
    }

    setIsPairingModalOpen(false);
    showToast(res.message);
  };

  // 등록 풀에 있는 샘플 코드 목록
  const samplePool = getRegisteredSeniorsPool();

  const visibleSeniors = (seniors || []).slice(0, 10);
  const hasConnectedSeniors = visibleSeniors.length > 0;
  // 자녀에게 매핑된 시니어 (현재 선택된 시니어가 연동 목록에 있으면 그것, 없으면 첫 번째 연동 시니어)
  const mappedSenior = visibleSeniors.find((s) => s.id === senior?.id) || visibleSeniors[0] || null;

  const effectiveSeniorId = mappedSenior?.id || senior?.id || activeSeniorId || targetSeniorId || 'senior_01';
  const sourceMedicines = allMedicines && allMedicines.length > 0 ? allMedicines : medicines;

  // 실시간 스토리지 변경 이벤트 구독
  const [storageUpdateTrigger, setStorageUpdateTrigger] = useState(0);
  useEffect(() => {
    const handleUpdate = () => setStorageUpdateTrigger((prev) => prev + 1);
    window.addEventListener('dajeongi_store_update', handleUpdate);
    window.addEventListener('dajeongi_storage_updated', handleUpdate);
    return () => {
      window.removeEventListener('dajeongi_store_update', handleUpdate);
      window.removeEventListener('dajeongi_storage_updated', handleUpdate);
    };
  }, []);

  const guardianDisplayMedicines = useMemo(() => {
    const fromStorage = storageService.getMedications(effectiveSeniorId);
    if (fromStorage && fromStorage.length > 0) {
      return fromStorage;
    }
    return sourceMedicines.filter((m) => isMedicineForSenior(m, effectiveSeniorId));
  }, [sourceMedicines, effectiveSeniorId, storageUpdateTrigger]);

  const guardianDisplayHospitals = useMemo(() => {
    const fromStorage = storageService.getHospitals(effectiveSeniorId);
    const defaultFromStorage = storageService.getHospitals();
    const storeHospitals = hospitals || [];

    const mergedMap = new Map<string, any>();

    storeHospitals.forEach((h: any) => {
      if (h && h.id && (!h.seniorId || isHospitalForSenior(h, effectiveSeniorId))) {
        mergedMap.set(h.id, h);
      }
    });

    try {
      const raw = localStorage.getItem('clinic_appointments');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((a: any) => {
            if (a && a.id) {
              mergedMap.set(a.id, {
                id: a.id,
                seniorId: effectiveSeniorId,
                hospitalName: a.hospitalName || a.hospital_name || '병원',
                department: a.departmentName || a.department || '일반진료',
                date: a.date,
                time: a.time || '',
                dDay: 0,
                fastingRequired: false,
                memo: Array.isArray(a.memo) ? a.memo.join(' ') : (a.memo || a.title || '진료 및 검사'),
                registeredBy: 'SENIOR' as const,
              });
            }
          });
        }
      }
    } catch {}

    defaultFromStorage.forEach((h) => {
      if (h && h.id) {
        mergedMap.set(h.id, h);
      }
    });

    fromStorage.forEach((h) => {
      if (h && h.id) {
        mergedMap.set(h.id, h);
      }
    });

    return Array.from(mergedMap.values());
  }, [hospitals, effectiveSeniorId, storageUpdateTrigger]);

  // 실시간 Firestore/로컬 배터리 상태 리스너 구독 (배터리 %, 충전 아이콘, 마지막 확인 N분 전)
  const [liveBattery, setLiveBattery] = useState<SeniorBatteryStatus | null>(null);
  const prevBatteryLevelRef = useRef<number | null>(null);

  useEffect(() => {
    if (!mappedSenior) return;

    const unsubscribe = subscribeSeniorBatteryStatus(
      mappedSenior.id,
      {
        batteryLevel: mappedSenior.batteryLevel ?? 80,
        isCharging: mappedSenior.isCharging ?? false,
        lastActiveTime: mappedSenior.lastActiveTime ?? '방금 전 확인',
      },
      (status) => {
        setLiveBattery(status);

        // 푸시 발송 조건: 상태 영역에서 배터리 20% 미만일 때 자녀에게 푸시 발송하는 로직
        const prevLevel = prevBatteryLevelRef.current;
        const currentLevel = status.batteryLevel;

        if (currentLevel < 20 && (prevLevel === null || prevLevel >= 20)) {
          const seniorName = mappedSenior.name || '어르신';
          const pushTitle = '🚨 [다정이] 부모님 배터리 부족 알림';
          const pushBody = `[${seniorName}] 어르신의 휴대폰 배터리가 ${currentLevel}%입니다. 충전을 확인해 주세요!`;

          // 시스템 웹 브라우저 푸시 알림 (클릭 시 홈화면 이동)
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              const n = new Notification(pushTitle, {
                body: pushBody,
                icon: '/images/medicines/morning_pills.png',
              });
              n.onclick = () => {
                window.focus();
                window.dispatchEvent(
                  new CustomEvent('dajeong_push_click', {
                    detail: { target: 'home' },
                  })
                );
                n.close();
              };
            } catch (err) {
              console.error('배터리 부족 시스템 푸시 전송 에러:', err);
            }
          }

          // 인앱 가상 푸시 배너 트리거 (다른 푸시 배너와 동일한 크기 및 3초 노출 후 종료)
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('dajeong_trigger_inapp_push', {
                detail: {
                  title: pushTitle,
                  body: pushBody,
                },
              })
            );
          }
        }

        prevBatteryLevelRef.current = currentLevel;
      }
    );

    return () => {
      unsubscribe();
    };
  }, [mappedSenior?.id, mappedSenior?.name]);

  return (
    <div className="p-4 sm:p-5 space-y-6 animate-fade-in pb-12 relative">
      {/* 알림 토스트 */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white text-xs font-black px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* =========================================================================
          1. GNB영역 바로 밑 영역
          - 로그인 정보가 "자녀"이면서 "연동된 어르신 목록"이 존재할 경우에만 노출
          ========================================================================= */}
      {hasConnectedSeniors ? (
        <section>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {visibleSeniors.map((s) => {
              const isSelected = mappedSenior ? s.id === mappedSenior.id : false;
              const currentAge = calculateKoreanAge(s.birthDate, s.age);
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    switchSenior(s.id);
                    setActiveSeniorId(s.id);
                  }}
                  className={`px-4 py-2 rounded-2xl text-xs font-black flex items-center gap-1.5 transition active:scale-95 flex-shrink-0 ${
                    isSelected
                      ? 'bg-slate-900 text-white shadow-md'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>{s.name}</span>
                  <span className="text-[10px] opacity-75 font-normal">({currentAge}세)</span>
                </button>
              );
            })}

            {/* 연동된 어르신 목록은 최대 10개까지 가능: 10개 미만일 때만 초대하기 버튼 노출 */}
            {visibleSeniors.length < 10 && (
              <button
                onClick={handleOpenInviteModal}
                className="px-3 py-2 rounded-2xl text-xs font-bold text-blue-600 bg-blue-50 border border-blue-200 hover:bg-blue-100 flex items-center gap-1 flex-shrink-0 active:scale-95 transition"
                title="새 부모님 계정 연동 초대코드 (최대 10명)"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ 초대하기</span>
              </button>
            )}
          </div>
        </section>
      ) : null}

      {/* =========================================================================
          2. 연동된 어르신 목록이 0일 경우 전용 화면 노출
          ========================================================================= */}
      {!hasConnectedSeniors ? (
        <section className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 text-center space-y-6 shadow-xs max-w-lg mx-auto my-2 animate-fade-in">
          <div className="w-20 h-20 rounded-full bg-orange-100 mx-auto flex items-center justify-center text-4xl shadow-inner select-none">
            👵👴
          </div>

          <div className="space-y-2">
            <span className="inline-block px-3 py-1 bg-orange-50 border border-orange-200 text-orange-600 rounded-full text-xs font-black">
              보호자(자녀) 모드
            </span>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              아직 연동된 어르신이 없어요
            </h2>
            <p className="text-sm font-bold text-slate-600 leading-relaxed">
              어르신의 회원가입 시 생성된 <strong className="text-orange-600">‘어르신 전용 초대코드’</strong>를 입력하여 연동해 보세요.<br />
              부모님의 복약 현황과 병원 일정을 한눈에 케어할 수 있습니다.
            </p>
          </div>

          {/* 안내 가이드 박스 */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left space-y-2.5 text-xs text-slate-700">
            <div className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-black flex items-center justify-center flex-shrink-0 text-[11px]">
                1
              </span>
              <p className="font-bold leading-snug">
                부모님 스마트폰의 ‘다정이’ 회원가입 화면에서 발급된 <strong>6자리 전용 초대코드</strong>를 확인합니다.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-orange-500 text-white font-black flex items-center justify-center flex-shrink-0 text-[11px]">
                2
              </span>
              <p className="font-bold leading-snug">
                아래 버튼을 눌러 6자리 코드를 입력하면 즉시 연결됩니다. (최대 10명까지 등록 가능)
              </p>
            </div>
          </div>

          {/* 대형 초대코드 연동 버튼 */}
          <button
            type="button"
            onClick={handleOpenInviteModal}
            className="w-full py-4 px-6 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-2xl font-black text-base shadow-lg shadow-orange-500/25 active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-5 h-5" />
            <span>+ 6자리 초대코드로 어르신 연결하기</span>
          </button>
        </section>
      ) : (
        <>
          {/* =========================================================================
              3. 연동된 어르신이 있을 때: 오늘 먹을 약 대시보드 + 병원 일정 대시보드
              ========================================================================= */}
          <section>
            <TodayMedicineDashboard
              medicines={guardianDisplayMedicines}
              onOpenRegister={onOpenRegisterMedicine}
              onSlotClick={onOpenMedicineSlotDetail}
              seniorInfo={
                mappedSenior
                  ? {
                      name: mappedSenior.name,
                      age: calculateKoreanAge(mappedSenior.birthDate, mappedSenior.age),
                      batteryLevel: liveBattery?.batteryLevel ?? mappedSenior.batteryLevel ?? 80,
                      isCharging: liveBattery?.isCharging ?? mappedSenior.isCharging ?? false,
                      lastActiveTime: mappedSenior.lastActiveTime ?? '방금 전 활동',
                      lastCheckedTime: liveBattery?.lastCheckedText || mappedSenior.lastActiveTime || '방금 전 확인',
                    }
                  : undefined
              }
            />
          </section>

          <section>
            <WeeklyHospitalDashboard
              hospitals={guardianDisplayHospitals}
              onOpenRegister={onOpenRegisterHospital}
              onOpenHospitalDetail={onOpenHospitalDetail}
              isSeniorView={false}
            />
          </section>

          {/* 안심리포트 대시보드 (복약 캘린더 히트맵) */}
          <section>
            <SafeReportCard />
          </section>
        </>
      )}

      {/* =========================================================================
          4. 어르신 전용 초대코드 연동 모달 (최대 10명 제한 적용)
          ========================================================================= */}
      {isPairingModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-scale-up">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-orange-100 text-orange-600 rounded-xl">
                  <UserPlus className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-black text-slate-900">어르신 연결하기</h3>
              </div>
              <button
                onClick={() => setIsPairingModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs font-bold text-slate-500 leading-relaxed">
              어르신 화면에 발급된 <strong className="text-slate-800">6자리 초대코드</strong>를 입력해 주세요. (최대 10명까지 연동 가능)
            </p>

            <form onSubmit={handlePairSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">
                  어르신 전용 초대코드 (6자리 숫자)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  autoFocus
                  placeholder="예: 782914"
                  value={inputPairCode}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setInputPairCode(raw);
                    setPairingError(null);
                  }}
                  className="w-full py-3.5 px-4 text-center font-mono text-2xl font-black tracking-widest border-2 border-slate-300 rounded-2xl focus:border-orange-500 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">
                  어르신 호칭 / 성함 <span className="text-slate-400 font-normal">(선택)</span>
                </label>
                <input
                  type="text"
                  maxLength={10}
                  placeholder="미입력 시 어르신 가입 정보로 연동"
                  value={inputSeniorName}
                  onChange={(e) => setInputSeniorName(e.target.value)}
                  className="w-full py-3 px-4 text-sm font-bold border-2 border-slate-200 rounded-2xl focus:border-orange-500 focus:outline-none transition"
                />
              </div>

              {/* 샘플 빠른 코드 버튼 (테스트 편의 제공) */}
              {samplePool && samplePool.length > 0 && (
                <div className="pt-1">
                  <p className="text-[11px] font-bold text-slate-400 mb-1.5 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>빠른 테스트용 코드:</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {samplePool.map((p) => (
                      <button
                        key={p.pairCode}
                        type="button"
                        onClick={() => {
                          setInputPairCode(p.pairCode);
                          setInputSeniorName(p.name);
                          setPairingError(null);
                        }}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-orange-100 text-slate-700 hover:text-orange-700 rounded-lg text-xs font-bold transition"
                      >
                        {p.name} ({p.pairCode})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {pairingError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs font-bold text-red-600">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{pairingError}</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPairingModalOpen(false)}
                  className="flex-1 py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs rounded-2xl transition"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={inputPairCode.length !== 6}
                  className="flex-1 py-3 px-4 bg-orange-500 hover:bg-orange-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-xs rounded-2xl shadow-md shadow-orange-500/20 transition cursor-pointer"
                >
                  연동 완료하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
