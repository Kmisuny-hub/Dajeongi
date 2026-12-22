import React, { useState, useEffect, useMemo } from 'react';
import { MedicineItem, MedicineTimeSlot } from '../../types';
import { useDajeongStore } from '../../store/dajeongStore';
import { useActiveSenior } from '../../context/ActiveSeniorContext';
import { storageService, getEffectiveSeniorId } from '../../services/storageService';
import { Check, ChevronRight, RotateCcw, AlertCircle } from 'lucide-react';
import { TopGnb } from '../../components/common/TopGnb';

interface MedicineDetailScreenProps {
  initialSlot?: MedicineTimeSlot;
  onBackToHome: () => void;
  onOpenRegisterMedicine: () => void;
  onEditMedicine?: (med: MedicineItem) => void;
}

type MainTab = 'TODAY' | 'HISTORY';
type HistoryPeriodTab = 'RECENT' | '30_DAYS' | '90_DAYS';

const SLOT_TABS: { slot: MedicineTimeSlot; label: string; defaultTime: string }[] = [
  { slot: 'MORNING', label: '아침', defaultTime: '08:30' },
  { slot: 'LUNCH', label: '점심', defaultTime: '12:30' },
  { slot: 'DINNER', label: '저녁', defaultTime: '18:30' },
  { slot: 'BEDTIME', label: '자기 전', defaultTime: '21:30' },
];

const HISTORY_PERIOD_TABS: { key: HistoryPeriodTab; label: string; days: number }[] = [
  { key: 'RECENT', label: '최근', days: 14 },
  { key: '30_DAYS', label: '30일', days: 30 },
  { key: '90_DAYS', label: '90일', days: 90 },
];

/**
 * 투약량 텍스트 파싱 헬퍼
 * - 투약량: 20px 굵은 글씨 (예: '1포')
 * - (약 이름): 18px 보통 굵기 (예: '(소론도정 외 3개)')
 */
const parseDosageText = (rawText: string) => {
  const trimmed = (rawText || '').trim();
  const parenIndex = trimmed.indexOf('(');
  if (parenIndex !== -1) {
    const dosage = trimmed.substring(0, parenIndex).trim();
    const pillName = trimmed.substring(parenIndex).trim();
    return { dosage, pillName };
  }
  return { dosage: trimmed, pillName: '' };
};

/**
 * [개발자 A 전담 영역] 약 상세정보 페이지
 * - PPT 슬라이드 2-4 명세 100% 반영
 * - 상단: '← 홈으로' (세미볼드 font-semibold) 및 '약 상세 정보' 타이틀
 * - 대분류 탭: '오늘 먹을 약' / '지난 복용 내역' (홈 대시보드와 통일)
 * - 시간대 탭: '아침' / '점심' / '저녁' / '자기 전' (홈 화면과 명칭 일치)
 * - 약 상세 카드: 넘버링, 약 이름, 수정·삭제 →, 16:9 약 사진 & 투약량(21px 굵게) + (약 이름)(19px 세미볼드)
 * - 보호자 모드: 홈 대시보드와 동일한 기본 회색 테두리/흰색 배경, 복용 체크 버튼/멘트 전면 제거 (체크 불가)
 * - 시니어 모드: 복약 전(주황) / 복약 후(초록) 테두리 및 '먹었으면 눌러주세요' 1회 클릭 즉시 전환
 */
export const MedicineDetailScreen: React.FC<MedicineDetailScreenProps> = ({
  initialSlot = 'MORNING',
  onBackToHome,
  onOpenRegisterMedicine,
  onEditMedicine,
}) => {
  const { role, senior, medicines, pastMedications, toggleMedicineTaken } = useDajeongStore();
  const isGuardian = role === 'GUARDIAN';

  const [mainTab, setMainTab] = useState<MainTab>('TODAY');
  const [activeSlot, setActiveSlot] = useState<MedicineTimeSlot>(initialSlot);
  const [historyPeriodTab, setHistoryPeriodTab] = useState<HistoryPeriodTab>('RECENT');
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [storageTrigger, setStorageTrigger] = useState(0);

  // 실시간 스토리지 변경 이벤트 구독
  useEffect(() => {
    const handleUpdate = () => setStorageTrigger((prev) => prev + 1);
    window.addEventListener('dajeongi_storage_updated', handleUpdate);
    window.addEventListener('dajeongi_store_update', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('dajeongi_storage_updated', handleUpdate);
      window.removeEventListener('dajeongi_store_update', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  // GNB 약 아이콘 클릭 등 외부 initialSlot 변경 시 동기화
  useEffect(() => {
    setActiveSlot(initialSlot);
  }, [initialSlot]);

  // 실시간 현재 시간 (10초마다 갱신)
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // 토스트 메시지 자동 숨김
  useEffect(() => {
    if (alertMessage) {
      const timer = setTimeout(() => {
        setAlertMessage(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [alertMessage]);

  // 시각 문자열(HH:mm)을 분 단위 정수로 변환하여 정렬에 사용 (예: '18:00' -> 1080)
  const parseTimeToMinutes = (timeStr?: string, defaultSlot?: MedicineTimeSlot): number => {
    if (timeStr && timeStr.includes(':')) {
      const parts = timeStr.split(':').map((p) => parseInt(p.trim(), 10));
      if (!isNaN(parts[0]) && !isNaN(parts[1])) {
        return parts[0] * 60 + parts[1];
      }
    }
    const fallback =
      SLOT_TABS.find((t) => t.slot === defaultSlot)?.defaultTime || '08:30';
    const [fh, fm] = fallback.split(':').map(Number);
    return (fh || 0) * 60 + (fm || 0);
  };

  const { activeSeniorId, targetSeniorId } = useActiveSenior();
  const effectiveSeniorId =
    (role === 'SENIOR'
      ? (senior?.id || targetSeniorId || activeSeniorId)
      : (targetSeniorId || activeSeniorId || senior?.id)) ||
    getEffectiveSeniorId() ||
    '';

  // 현재 시니어의 약 목록 통합 (dajeongStore + storageService + localStorage)
  const seniorMedicines = useMemo(() => {
    const fromStorage = storageService.getMedications(effectiveSeniorId);
    const fromStore = Array.isArray(medicines) ? medicines : [];

    let fromLocalStore: MedicineItem[] = [];
    try {
      const saved = localStorage.getItem('dajeong_medicines_v4');
      if (saved) fromLocalStore = JSON.parse(saved);
    } catch {}

    let fromLegacy: MedicineItem[] = [];
    try {
      const saved = localStorage.getItem('dajeongi_medications');
      if (saved) fromLegacy = JSON.parse(saved);
    } catch {}

    const map = new Map<string, MedicineItem>();
    [...fromLegacy, ...fromLocalStore, ...fromStore, ...fromStorage].forEach((m) => {
      if (m && m.id && m.name) {
        map.set(m.id, m);
      }
    });

    return Array.from(map.values());
  }, [effectiveSeniorId, medicines, storageTrigger]);

  // 오늘/미래 유효한 약 (복용 종료일이 오늘 이후이거나 종료일 미지정/계속 복용)
  const isMedicineActive = (med: MedicineItem): boolean => {
    if (!med.endDate || med.endDate === '계속 복용' || med.endDate.trim() === '') return true;
    const today = new Date();
    const todayY = today.getFullYear();
    const todayM = today.getMonth() + 1;
    const todayD = today.getDate();
    const todayInt = todayY * 10000 + todayM * 100 + todayD;

    // YYYY-MM-DD 또는 YYYY/MM/DD 또는 YYYY.MM.DD 검색
    const matches = med.endDate.match(/\d{4}[-./]\d{1,2}[-./]\d{1,2}/g);
    if (matches && matches.length > 0) {
      // 복수 날짜가 있을 경우(예: 시작일 ~ 종료일), 마지막 날짜(종료일) 사용
      const targetDateStr = matches[matches.length - 1];
      const [y, m, d] = targetDateStr.split(/[-./]/).map((v) => parseInt(v, 10));
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        const endInt = y * 10000 + m * 100 + d;
        return endInt >= todayInt;
      }
    }
    return true;
  };

  // 현재 시간대 슬롯의 오늘 먹을 약 목록 (시간이 먼저인 순으로 오름차순 정렬)
  const currentSlotMedicines = useMemo(() => {
    return seniorMedicines
      .filter((m) => isMedicineActive(m) && (m.timeSlot === activeSlot || m.timeSlot?.toUpperCase() === activeSlot))
      .sort((a, b) => {
        const timeA = parseTimeToMinutes(a.scheduledTime, a.timeSlot);
        const timeB = parseTimeToMinutes(b.scheduledTime, b.timeSlot);
        if (timeA !== timeB) {
          return timeA - timeB; // 이른 시간 우선
        }
        // 같은 시각일 경우 최근 입력/등록된 약(createdAt/id 최신순)이 상위에 노출
        const createdA = a.createdAt || '';
        const createdB = b.createdAt || '';
        if (createdA !== createdB) {
          return createdB.localeCompare(createdA);
        }
        return (b.id || '').localeCompare(a.id || '');
      });
  }, [seniorMedicines, activeSlot]);

  // 특정 약의 복약 시간이 도래했는지 실시간 판정
  const checkIsTimeReached = (med: MedicineItem): boolean => {
    const scheduledTime =
      med.scheduledTime ||
      SLOT_TABS.find((t) => t.slot === med.timeSlot)?.defaultTime ||
      '08:30';

    const [schedHour, schedMin] = scheduledTime.split(':').map(Number);
    const nowHour = currentTime.getHours();
    const nowMin = currentTime.getMinutes();

    const schedMinutesTotal = schedHour * 60 + schedMin;
    const nowMinutesTotal = nowHour * 60 + nowMin;

    return nowMinutesTotal >= schedMinutesTotal;
  };

  // '✔ 먹었으면 눌러주세요' 버튼 클릭 핸들러 (단 1번 클릭으로 즉시 전환)
  const handleCheckTaken = (med: MedicineItem) => {
    const isReached = checkIsTimeReached(med);

    if (!isReached) {
      // 복용 시간이 도래하지 않은 경우: 실수/일부러 눌러도 상태 변경 차단
      const scheduledTime =
        med.scheduledTime ||
        SLOT_TABS.find((t) => t.slot === med.timeSlot)?.defaultTime ||
        '08:30';
      setAlertMessage(
        `아직 약 먹을 시간(${scheduledTime})이 되지 않았어요!\n복용 시간이 되면 눌러주세요.`
      );
      return;
    }

    // 복용 시간 도래 시 복약 완료 처리
    toggleMedicineTaken(med.id);
  };

  // '↩ 잘못 눌러서 되돌리고 싶어요' 클릭 핸들러 (단 1번 클릭으로 즉시 복원)
  const handleRevertTaken = (med: MedicineItem) => {
    toggleMedicineTaken(med.id);
  };

  // 수정·삭제 버튼 핸들러
  const handleEditDelete = (med: MedicineItem) => {
    if (onEditMedicine) {
      onEditMedicine(med);
    } else {
      alert(`'${med.name}' 약의 수정·삭제 기능은 다음 단계에서 상세 연결될 예정입니다.`);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
      {/* 1. 상단 GNB: '약 상세 정보' (중앙 정렬 및 컴팩트 뒤로가기) */}
      <TopGnb
        title="약 상세 정보"
        showBack={true}
        onBack={onBackToHome}
      />

      {/* 안내 알림 배너 (복약 시간 미도래 시 클릭 차단 안내) */}
      {alertMessage && (
        <div className="mx-4 mt-3 flex-shrink-0 bg-rose-50 border-2 border-rose-300 text-rose-900 px-4 py-3 rounded-2xl flex items-start gap-2.5 shadow-md animate-bounce-short">
          <AlertCircle className="w-6 h-6 text-rose-600 flex-shrink-0 mt-0.5" />
          <p className="text-[16px] sm:text-[17px] font-bold leading-snug whitespace-pre-line">
            {alertMessage}
          </p>
        </div>
      )}

      {/* 본문 스크롤 컨테이너: 상단 GNB와 분리되어 독립적으로 스크롤 */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-5 pb-8">
        {/* 2. 대분류 탭: '오늘 먹을 약' vs '지난 복용 내역' (홈 대시보드와 통일) */}
        <section className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setMainTab('TODAY')}
            className={`py-3.5 px-4 rounded-2xl text-[19px] sm:text-[21px] font-black transition active:scale-98 text-center ${
              mainTab === 'TODAY'
                ? 'bg-sky-50 border-2 border-sky-400 text-sky-950 shadow-xs'
                : 'bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            오늘 먹을 약
          </button>

          <button
            onClick={() => setMainTab('HISTORY')}
            className={`py-3.5 px-4 rounded-2xl text-[19px] sm:text-[21px] font-black transition active:scale-98 text-center ${
              mainTab === 'HISTORY'
                ? 'bg-sky-50 border-2 border-sky-400 text-sky-950 shadow-xs'
                : 'bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            지난 복용 내역
          </button>
        </section>

        {/* -------------------- [탭 1: 오늘의 약] -------------------- */}
        {mainTab === 'TODAY' && (
          <div className="space-y-5">
            {/* 3. 소분류 시간대 탭: 아침 / 점심 / 저녁 / 자기 전 (타원형 알약 버튼) */}
            <section className="grid grid-cols-4 gap-2">
              {SLOT_TABS.map(({ slot, label }) => {
                const isActive = activeSlot === slot;
                return (
                  <button
                    key={slot}
                    onClick={() => setActiveSlot(slot)}
                    className={`py-2.5 rounded-full text-[18px] sm:text-[20px] font-black transition text-center active:scale-95 ${
                      isActive
                        ? 'bg-[#fef08a] border-2 border-[#facc15] text-slate-950 shadow-xs'
                        : 'bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </section>

            {/* 4. 약 상세 카드 목록 (PPT 슬라이드 2-4 스펙) */}
            <section className="space-y-4">
              {currentSlotMedicines.length === 0 ? (
                <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 text-center space-y-2">
                  <p className="text-[20px] font-bold text-slate-500">
                    등록된 {SLOT_TABS.find((t) => t.slot === activeSlot)?.label} 약이 없어요
                  </p>
                  <p className="text-[15px] text-slate-400">
                    아래 버튼을 눌러 새 약을 등록해 보세요.
                  </p>
                </div>
              ) : (
                currentSlotMedicines.map((med, index) => {
                  const isTaken = med.isTaken;
                  const numberLabel = `${index + 1}.`;

                  // 사진 및 투약량 목록 구성 (공공데이터 상 사진이 없으면 빈 값 유지)
                  const photos =
                    med.photoItems && med.photoItems.length > 0
                      ? med.photoItems
                      : [
                          {
                            imageUrl: med.imageUrl || '',
                            dosageText:
                              med.dosageText ||
                              (med.pills && med.pills.length > 0
                                ? med.pills[0]
                                : '1포'),
                          },
                        ];

                  return (
                    <div
                      key={med.id}
                      className={`border-2 rounded-3xl p-5 shadow-xs space-y-4 transition-all ${
                        isGuardian
                          ? 'bg-white border-slate-300' // 보호자: 홈의 약 대시보드와 같은 기본 회색 테두리 / 흰색 배경 (PPT 슬라이드 4)
                          : isTaken
                            ? 'bg-[#f0fdf4] border-[#86efac]' // 시니어 약 먹은 후: 초록 테두리 & 연초록 배경
                            : 'bg-[#fff7ed] border-[#fdba74]' // 시니어 약 먹기 전: 주황 테두리 & 연주황 배경
                      }`}
                    >
                      {/* 카드 상단: 번호 + 약 이름 / 수정·삭제 → 버튼 (약 복용 완료 시 숨김, 되돌리기 시 다시 표시) */}
                      <div className="flex items-center justify-between gap-2 border-b border-black/5 pb-3">
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                          <span className="text-[22px] sm:text-[24px] font-black text-slate-900 flex-shrink-0">
                            {numberLabel}
                          </span>
                          <h3 className="text-[21px] sm:text-[23px] font-black text-slate-900 truncate">
                            {med.name}
                          </h3>
                        </div>

                        {!isTaken && (
                          <button
                            onClick={() => handleEditDelete(med)}
                            className="flex items-center gap-0.5 text-slate-500 hover:text-slate-900 text-[15px] sm:text-[16px] font-bold transition flex-shrink-0 active:scale-95"
                          >
                            <span>수정·삭제</span>
                            <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        )}
                      </div>

                      {/* 약 실물 사진과 복약 정보 (16:9 비율 사진 + 투약량 20px 굵게, 약 이름 18px 보통) */}
                      <div className="space-y-4">
                        {photos.map((item, pIdx) => {
                          const { dosage, pillName } = parseDosageText(item.dosageText);

                          return (
                            <div key={pIdx} className="space-y-2">
                              {/* 약 실물 사진 또는 공공데이터 사진 없을 시 '등록된 사진 없음' 빈칸 카드 */}
                              {item.imageUrl || med.imageUrl ? (
                                <div className="w-full aspect-video rounded-2xl overflow-hidden bg-slate-50 border border-slate-300/80 shadow-2xs flex items-center justify-center p-2 relative">
                                  <img
                                    src={item.imageUrl || med.imageUrl}
                                    alt={`${med.name} 사진 ${pIdx + 1}`}
                                    className="max-h-full max-w-full object-contain"
                                    onError={(e) => {
                                      const target = e.currentTarget;
                                      target.style.display = 'none';
                                      if (target.parentElement) {
                                        target.parentElement.innerHTML =
                                          '<span class="text-[15px] font-bold text-slate-400">등록된 사진 없음</span>';
                                        target.parentElement.className =
                                          'w-full h-[120px] rounded-2xl border-2 border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-400 gap-1';
                                      }
                                    }}
                                  />
                                </div>
                              ) : (
                                <div className="w-full h-[120px] rounded-2xl border-2 border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-400 gap-1">
                                  <span className="text-[15px] font-bold text-slate-400">
                                    등록된 사진 없음
                                  </span>
                                </div>
                              )}

                              {/* 투약량 (21px 굵은 글씨) + (약 이름) (19px 세미 볼드 굵기) */}
                              <p className="text-center leading-snug flex items-center justify-center gap-1.5 flex-wrap">
                                <span className="text-[21px] font-black text-slate-900">
                                  {dosage}
                                </span>
                                {pillName && (
                                  <span className="text-[19px] font-semibold text-slate-800">
                                    {pillName}
                                  </span>
                                )}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {/* 카드 하단: 시니어 모드에서만 복용 체크 인터랙션 표시 (보호자 모드는 버튼 및 멘트 전면 제거) */}
                      {!isGuardian && (
                        <div className="pt-2">
                          {!isTaken ? (
                            // [약 먹기 전]: '✔ 먹었으면 눌러주세요' 주황색 대형 버튼 (1회 클릭 즉각 반응)
                            <button
                              onClick={() => handleCheckTaken(med)}
                              className="w-full py-4 bg-[#f97316] hover:bg-[#ea580c] text-white rounded-2xl font-black text-[20px] sm:text-[22px] shadow-md flex items-center justify-center gap-2 active:scale-98 transition"
                            >
                              <Check className="w-6 h-6 stroke-[3.5]" />
                              <span>먹었으면 눌러주세요</span>
                            </button>
                          ) : (
                            // [약 먹은 후]: '잘 드셨어요👍' + '↩ 잘못 눌러서 되돌리고 싶어요'
                            <div className="text-center py-2 space-y-2 animate-fade-in">
                              <p className="text-[23px] sm:text-[25px] font-black text-emerald-700 flex items-center justify-center gap-1.5">
                                <span>잘 드셨어요</span>
                                <span className="text-2xl">👍</span>
                              </p>

                              <button
                                onClick={() => handleRevertTaken(med)}
                                className="inline-flex items-center gap-1 text-[15px] sm:text-[16px] font-bold text-slate-600 hover:text-slate-900 underline underline-offset-4 transition active:scale-95"
                              >
                                <RotateCcw className="w-4 h-4 stroke-[2.5]" />
                                <span>잘못 눌러서 되돌리고 싶어요</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </section>

            {/* 5. 대형 '+ 약 등록하기' 버튼 (입체감, 생동감 있는 에메랄드 색감, 선명한 흰색 굵은 글씨) */}
            <button
              onClick={onOpenRegisterMedicine}
              className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-lg shadow-emerald-600/25 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
            >
              <span>+ 약 등록하기</span>
            </button>
          </div>
        )}

        {/* -------------------- [탭 2: 지난 복용 내역] -------------------- */}
        {/* PPT 슬라이드 5: 시니어/보호자 공통 화면, 최근/30일/90일 탭 및 병원별 복용내역 텍스트 카드 */}
        {mainTab === 'HISTORY' && (() => {
          // [지난 복용 내역 필터링 규칙 - PPT 슬라이드 5 명세]
          // 1. 등록된 약 중 복용 기간이 종료된 과거 약을 PastMedicationRecord 형태로 변환
          const pastFromRegistered: {
            id: string;
            hospitalName: string;
            startDate: string;
            endDate: string;
            medicines: string[];
          }[] = [];

          const expiredMedicines = seniorMedicines.filter((m) => !isMedicineActive(m));
          const groups: Record<string, { hospitalName: string; startDate: string; endDate: string; medicines: string[] }> = {};

          expiredMedicines.forEach((m) => {
            const hName = m.hospitalName || '처방 병원';
            const sDate = (m.startDate || m.intakePeriod?.split('~')[0] || '').replace(/-/g, '/').trim();
            const eDate = (m.endDate || m.intakePeriod?.split('~')[1] || '').replace(/-/g, '/').trim();
            const groupKey = `${hName}_${sDate}_${eDate}_${m.id}`;

            const pillList: string[] = [];
            if (m.photoItems && m.photoItems.length > 0) {
              m.photoItems.forEach((p) => {
                const dosage = p.dosageText || '';
                const pill = p.pillName || '';
                pillList.push(`${dosage} ${pill}`.trim() || m.name);
              });
            } else if (m.pills && m.pills.length > 0) {
              pillList.push(...m.pills);
            } else {
              pillList.push(m.name);
            }

            if (!groups[groupKey]) {
              groups[groupKey] = {
                hospitalName: hName,
                startDate: sDate,
                endDate: eDate,
                medicines: pillList,
              };
            } else {
              groups[groupKey].medicines.push(...pillList);
            }
          });

          Object.entries(groups).forEach(([key, g]) => {
            pastFromRegistered.push({
              id: `past-reg-${key}`,
              hospitalName: g.hospitalName,
              startDate: g.startDate,
              endDate: g.endDate,
              medicines: g.medicines,
            });
          });

          // 2. 전체 복용 완료 내역 통합
          const allCompletedRecords = [...pastFromRegistered, ...(pastMedications || [])];

          // 3. 복용 기간이 완료된 내역만 표출 (종료일 기준)
          const parseDate = (dStr?: string) => {
            if (!dStr) return 0;
            const norm = dStr.replace(/\./g, '-').replace(/\//g, '-').trim();
            const parts = norm.split('-').map(Number);
            if (parts.length >= 3) {
              return new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59).getTime();
            }
            return new Date(dStr).getTime() || 0;
          };

          const completedPastMedications = allCompletedRecords.filter((rec) => {
            const endDateTime = parseDate(rec.endDate);
            return endDateTime < currentTime.getTime();
          });

          // 4. 선택된 기간(최근: 2주치=14일 / 30일: 1달치 / 90일: 3달치)에 해당하는 내역 필터링
          const selectedPeriodDays =
            HISTORY_PERIOD_TABS.find((t) => t.key === historyPeriodTab)?.days || 14;
          const periodCutoffTime =
            currentTime.getTime() - selectedPeriodDays * 24 * 60 * 60 * 1000;

          const filteredHistory = completedPastMedications.filter((rec) => {
            const endDateTime = parseDate(rec.endDate);
            return endDateTime >= periodCutoffTime;
          });

          // 최신 복용 완료일 순으로 내림차순 정렬
          filteredHistory.sort((a, b) => (b.endDate || '').localeCompare(a.endDate || ''));

          return (
            <div className="space-y-5">
              {/* 최근 / 30일 / 90일 기간 선택 탭 (타원형 알약 버튼, PPT 슬라이드 5 스펙) */}
              <section className="grid grid-cols-3 gap-2">
                {HISTORY_PERIOD_TABS.map(({ key, label }) => {
                  const isActive = historyPeriodTab === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setHistoryPeriodTab(key)}
                      className={`py-2.5 rounded-full text-[18px] sm:text-[20px] font-black transition text-center active:scale-95 ${
                        isActive
                          ? 'bg-[#fef08a] border-2 border-[#facc15] text-slate-950 shadow-xs'
                          : 'bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </section>

              {/* 지난 복용 내역 카드 목록 */}
              <section className="space-y-4">
                {filteredHistory.length === 0 ? (
                  <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 text-center space-y-2">
                    <p className="text-[20px] font-bold text-slate-500">
                      {HISTORY_PERIOD_TABS.find((t) => t.key === historyPeriodTab)?.label} 동안 복용 완료된 내역이 없어요
                    </p>
                  </div>
                ) : (
                  filteredHistory.map((record) => (
                    <div
                      key={record.id}
                      className="bg-white border-2 border-slate-300 rounded-3xl p-5 shadow-2xs space-y-3"
                    >
                      {/* 상단: 알약 2개 아이콘 + 병원명 (PPT 슬라이드 5 스펙) */}
                      <div className="flex items-center gap-2">
                        <svg
                          className="w-7 h-7 text-slate-700 flex-shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="7" cy="14" r="4.5" />
                          <path d="M12 5a3 3 0 0 1 4.24 0l2.83 2.83a3 3 0 0 1-4.24 4.24L12 9.24A3 3 0 0 1 12 5Z" />
                          <path d="m13.5 7.5 3 3" />
                        </svg>
                        <h3 className="text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight">
                          {record.hospitalName}
                        </h3>
                      </div>

                      {/* 복용 기간 */}
                      <p className="text-[16px] sm:text-[17px] font-bold text-slate-700">
                        복용기간: {record.startDate} ~ {record.endDate}
                      </p>

                      {/* 복용한 약 텍스트 정보 목록 (가운데 점 '·') */}
                      <ul className="space-y-1.5 pt-1">
                        {record.medicines.map((medName, mIdx) => (
                          <li
                            key={mIdx}
                            className="text-[17px] sm:text-[18px] font-medium text-slate-800 leading-relaxed flex items-start gap-1.5"
                          >
                            <span className="text-slate-900 font-black select-none text-[18px] leading-tight">
                              ·
                            </span>
                            <span>{medName}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </section>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
