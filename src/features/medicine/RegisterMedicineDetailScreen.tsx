import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  Plus,
  Check,
  ChevronDown,
  Clock,
  Sparkles,
  Search,
  X,
  Loader2,
  Calendar,
} from 'lucide-react';
import { useDajeongStore } from '../../store/dajeongStore';
import { MedicineTimeSlot } from '../../types';
import {
  searchDrugsFromApi,
  DrugItem,
  getBriefEffect,
} from './drugApiService';

interface RegisterMedicineDetailScreenProps {
  onBackToHome: () => void;
  onBackToIntro?: () => void;
  onComplete?: (slot?: MedicineTimeSlot) => void;
  initialPaperPhotoUrl?: string | null;
  initialPillPhotoUrl?: string | null;
}

interface PillItem {
  id: string;
  name: string;
}

type MealTiming = '식전 30분' | '식후 즉시' | '식후 30분' | '식사 무관';
type DoseUnit = '포' | '정';

export const RegisterMedicineDetailScreen: React.FC<RegisterMedicineDetailScreenProps> = ({
  onBackToHome,
  onBackToIntro,
  onComplete,
  initialPaperPhotoUrl,
  initialPillPhotoUrl,
}) => {
  void initialPaperPhotoUrl;
  const { senior, role, addMedicine } = useDajeongStore();

  // 상단 입력 정보 (파란색 다정이 자동 추출 텍스트)
  const [hospitalName, setHospitalName] = useState('OO 병원');
  const [intakePeriod, setIntakePeriod] = useState('2026/12/03 ~ 2027/01/02 (30일)');

  // 이동 탭: 아침, 점심, 저녁, 자기 전
  const [activeSlot, setActiveSlot] = useState<MedicineTimeSlot>('MORNING');

  // 약 ① 소론도정 외 알약 목록
  const [morningPills, setMorningPills] = useState<PillItem[]>([
    { id: '1', name: '소론도정' },
    { id: '2', name: '알피레바미피드정' },
    { id: '3', name: '엔시드8시간이알서방정 650mg' },
  ]);

  // 약 ① 복용 옵션
  const [morningTiming, setMorningTiming] = useState<MealTiming>('식후 30분');
  const [morningDoseUnit, setMorningDoseUnit] = useState<DoseUnit>('포');
  const [morningDoseCount, setMorningDoseCount] = useState<number>(1);

  // 약 ② 시네츄라시럽 복용 옵션
  const [syrupTiming, setSyrupTiming] = useState<MealTiming>('식사 무관');
  const [syrupDoseUnit, setSyrupDoseUnit] = useState<DoseUnit>('포');
  const [syrupDoseCount, setSyrupDoseCount] = useState<number>(1);

  // 모달 상태
  const [timingModalTarget, setTimingModalTarget] = useState<'morning' | 'syrup' | null>(null);
  const [doseModalTarget, setDoseModalTarget] = useState<'morning' | 'syrup' | null>(null);
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [showAddPillModal, setShowAddPillModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  // 공공데이터 API 약 검색 모달 상태
  const [drugSearchQuery, setDrugSearchQuery] = useState('');
  const [debouncedDrugQuery, setDebouncedDrugQuery] = useState('');
  const [drugSearchResults, setDrugSearchResults] = useState<DrugItem[]>([]);
  const [isSearchingDrug, setIsSearchingDrug] = useState(false);

  // 복용 기간 팝업 내부 상태
  const [periodStartDate, setPeriodStartDate] = useState<Date>(() => new Date(2026, 11, 3));
  const [periodDays, setPeriodDays] = useState<number>(30);

  // 계산된 복용 종료일
  const calculatedEndDate = useMemo(() => {
    const end = new Date(periodStartDate);
    end.setDate(end.getDate() + periodDays - 1);
    return end;
  }, [periodStartDate, periodDays]);

  const formatDateStr = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
  };

  // 약 검색 디바운스
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedDrugQuery(drugSearchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [drugSearchQuery]);

  // 공공데이터포털 e약은요 API 호출
  useEffect(() => {
    if (!debouncedDrugQuery) {
      setDrugSearchResults([]);
      setIsSearchingDrug(false);
      return;
    }

    let isCancelled = false;
    setIsSearchingDrug(true);

    searchDrugsFromApi(debouncedDrugQuery, 10)
      .then((res) => {
        if (!isCancelled) {
          setDrugSearchResults(res.items);
          setIsSearchingDrug(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('API Error in detail:', err);
          setIsSearchingDrug(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [debouncedDrugQuery]);

  // 알약 삭제 핸들러 (사용자 피드백 반영: 버튼 크기 확대)
  const handleDeletePill = (id: string) => {
    setMorningPills((prev) => prev.filter((p) => p.id !== id));
  };

  // 알약 추가 핸들러 (API 검색 결과 또는 직접 입력)
  const handleSelectDrugToAdd = (drugName: string) => {
    if (!drugName.trim()) return;
    setMorningPills((prev) => [
      ...prev,
      { id: Date.now().toString(), name: drugName.trim() },
    ]);
    setDrugSearchQuery('');
    setDrugSearchResults([]);
    setShowAddPillModal(false);
  };

  // 복용 기간 저장 핸들러
  const handleSavePeriod = () => {
    const startStr = formatDateStr(periodStartDate);
    const endStr = formatDateStr(calculatedEndDate);
    setIntakePeriod(`${startStr} ~ ${endStr} (${periodDays}일)`);
    setShowPeriodModal(false);
  };

  // 등록 완료 핸들러 (스토어에 반영 후 오늘 먹을 약 화면으로 이동)
  const handleCompleteRegistration = () => {
    const medName =
      morningPills.length > 1
        ? `${morningPills[0].name} 외 ${morningPills.length - 1}개`
        : morningPills[0]?.name || '처방약';

    const defaultScheduledTime =
      activeSlot === 'MORNING'
        ? '08:30'
        : activeSlot === 'LUNCH'
        ? '12:30'
        : activeSlot === 'DINNER'
        ? '18:30'
        : '21:30';

    // 다정 스토어에 새 약 등록
    addMedicine({
      seniorId: senior.id,
      name: medName,
      hospitalName: hospitalName || 'OO 병원',
      timeSlot: activeSlot,
      scheduledTime: defaultScheduledTime,
      isTaken: false,
      pills: morningPills.map((p) => `${p.name} 1정`),
      dosageText: `${morningDoseCount}${morningDoseUnit} (${medName})`,
      photoItems: [
        {
          imageUrl: initialPillPhotoUrl || '/images/med_packet_morning.jpg',
          dosageText: `${morningDoseCount}${morningDoseUnit} (${medName})`,
        },
        {
          imageUrl: '/images/med_syrup_synatura.jpg',
          dosageText: `${syrupDoseCount}${syrupDoseUnit} (시네츄라시럽)`,
        },
      ],
      precautions: `${morningTiming} 복용, 충분한 물과 함께 섭취하세요.`,
      imageUrl: initialPillPhotoUrl || '/images/med_packet_morning.jpg',
      registeredBy: role,
    });

    setShowSuccessModal(true);
  };

  const handleConfirmSuccess = () => {
    setShowSuccessModal(false);
    if (onComplete) {
      onComplete(activeSlot);
    } else {
      onBackToHome();
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
      {/* 1. 상단 GNB: '← 이전으로' & '약 상세 등록' (중앙 정렬) */}
      <header className="relative flex-shrink-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={onBackToIntro || onBackToHome}
          className="flex items-center gap-1.5 text-slate-800 hover:text-slate-900 font-bold text-[17px] active:scale-95 transition cursor-pointer z-10"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          <span>이전으로</span>
        </button>
        <h1 className="absolute inset-x-0 text-center text-[20px] font-black text-slate-900 tracking-tight pointer-events-none">
          약 상세 등록
        </h1>
        <div className="w-12 z-10" />
      </header>

      {/* 2. 전체 단일 스크롤 컨테이너 (사용자 요청: 상단 고정을 해제하여 스마트폰에서 전체 화면이 시원하게 스크롤되도록 통합) */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-28">
        {/* 안내 배너 (사용자 요청: 16px 글씨 크기, 글씨 굵기 통일, 빨간색 경고 느낌 배경/테두리) */}
        <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-3.5 flex items-start gap-2.5 shadow-2xs">
          <AlertTriangle className="w-5 h-5 text-rose-600 stroke-[2.5] shrink-0 mt-0.5" />
          <div className="text-[16px] font-bold text-rose-900 leading-snug">
            <p className="font-bold text-rose-900">
              파란색 글씨는 다정이가 대신 적었어요.
            </p>
            <p className="font-bold text-rose-800 mt-0.5">
              제대로 적었는지 반드시 확인해주세요.
            </p>
          </div>
        </div>

        {/* 다녀온 병원 (사용자 요청: 외부 테두리와 배경 제거) */}
        <div className="space-y-1.5">
          <label className="block text-[16px] font-black text-slate-800 pl-0.5">
            다녀온 병원
          </label>
          <div className="relative">
            <input
              type="text"
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              className="w-full rounded-2xl border-2 border-sky-400 bg-sky-50/50 px-4 py-3.5 text-[18px] sm:text-[19px] font-black text-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-300 transition shadow-2xs"
              placeholder="병원 이름을 입력해주세요"
            />
          </div>
        </div>

        {/* 복용 기간 (사용자 요청: 외부 테두리와 배경 제거, 누르면 시니어 친화적 날짜/기간 선택 팝업 오픈) */}
        <div className="space-y-1.5">
          <label className="block text-[16px] font-black text-slate-800 pl-0.5">
            복용 기간
          </label>
          <button
            type="button"
            onClick={() => setShowPeriodModal(true)}
            className="w-full rounded-2xl border-2 border-sky-400 bg-sky-50/50 px-4 py-3.5 text-left transition active:scale-98 cursor-pointer flex items-center justify-between shadow-2xs"
          >
            <span className="text-[18px] sm:text-[19px] font-black text-sky-600">
              {intakePeriod}
            </span>
            <ChevronDown className="w-5 h-5 text-sky-600 stroke-[2.5]" />
          </button>
        </div>

        {/* 이동 탭: [ 아침 ] [ 점심 ] [ 저녁 ] [ 자기 전 ] (사용자 요청: 외부 테두리와 배경 제거) */}
        <div className="pt-0.5">
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { key: 'MORNING', label: '아침' },
                { key: 'LUNCH', label: '점심' },
                { key: 'DINNER', label: '저녁' },
                { key: 'BEDTIME', label: '자기 전' },
              ] as const
            ).map((tab) => {
              const isActive = activeSlot === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveSlot(tab.key)}
                  className={`py-3 px-1 rounded-2xl text-center font-black text-[17px] transition active:scale-95 cursor-pointer shadow-2xs ${
                    isActive
                      ? 'bg-amber-300 border-2 border-amber-400 text-slate-900 shadow-xs'
                      : 'bg-white border-2 border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ===================== 약 ① 소론도정 외 2개 ===================== */}
        <section className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-slate-200 shadow-xs space-y-4">
          {/* 섹션 제목 (사용자 요청: '약 ①'은 검정색, '소론도정 외 N개'는 파란색으로 구분) */}
          <div className="flex items-center justify-between">
            <h2 className="text-[19px] sm:text-[21px] font-black tracking-tight flex items-center gap-2">
              <span className="text-slate-900">약 ①</span>
              <span className="text-sky-600">
                소론도정 외 {Math.max(0, morningPills.length - 1)}개
              </span>
            </h2>
            <span className="text-[15px] font-black text-amber-800 bg-amber-100 px-3 py-1 rounded-xl">
              {activeSlot === 'MORNING'
                ? '아침 복용'
                : activeSlot === 'LUNCH'
                ? '점심 복용'
                : activeSlot === 'DINNER'
                ? '저녁 복용'
                : '자기 전 복용'}
            </span>
          </div>

          {/* 약포지 실물 사진 카드 */}
          <div className="rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-100 shadow-inner max-h-[220px] flex items-center justify-center">
            <img
              src={initialPillPhotoUrl || '/images/med_packet_morning.jpg'}
              alt="약봉지 실물 사진"
              className="w-full h-full max-h-[220px] object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/images/med_packet_morning.jpg';
              }}
            />
          </div>

          {/* 약봉지 안 알약 목록 (총 N종) */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] sm:text-[17px] font-black text-slate-800">
                약봉지 안 알약 목록 (총 {morningPills.length}종)
              </h3>
            </div>

            {/* 알약 목록 (사용자 요청: 삭제 버튼 크기 대폭 확대) */}
            <div className="space-y-2">
              {morningPills.map((pill) => (
                <div
                  key={pill.id}
                  className="flex items-center justify-between gap-3 bg-sky-50/40 rounded-2xl border-2 border-sky-400 p-2.5 sm:p-3"
                >
                  <span className="text-[16px] sm:text-[17px] font-black text-sky-700 pl-1 leading-snug break-keep flex-1">
                    {pill.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeletePill(pill.id)}
                    className="flex-shrink-0 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl border-2 border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-400 hover:text-rose-600 text-slate-700 text-[16px] sm:text-[17px] font-black active:scale-95 transition min-w-[70px] text-center shadow-2xs cursor-pointer"
                  >
                    삭제
                  </button>
                </div>
              ))}
            </div>

            {/* 약 추가 버튼 (공공데이터포털 식약처 API 연동 모달 오픈) */}
            <button
              type="button"
              onClick={() => {
                setDrugSearchQuery('');
                setDrugSearchResults([]);
                setShowAddPillModal(true);
              }}
              className="w-full py-3.5 rounded-2xl border-2 border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-black text-[17px] flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer shadow-2xs"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>약 추가</span>
            </button>
          </div>

          {/* 복용 방법 및 투약량 선택 박스 (나란히 2개) */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setTimingModalTarget('morning')}
              className="w-full rounded-2xl border-2 border-sky-400 bg-white hover:bg-sky-50/30 p-3.5 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
            >
              <span className="text-[18px] sm:text-[19px] font-black text-slate-900">
                {morningTiming}
              </span>
              <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => setDoseModalTarget('morning')}
              className="w-full rounded-2xl border-2 border-sky-400 bg-white hover:bg-sky-50/30 p-3.5 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
            >
              <span className="text-[18px] sm:text-[19px] font-black text-slate-900">
                {morningDoseCount}
                {morningDoseUnit}
              </span>
              <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5]" />
            </button>
          </div>
        </section>

        {/* ===================== 약 ② 시네츄라시럽 ===================== */}
        <section className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-slate-200 shadow-xs space-y-4">
          {/* 섹션 제목 ('약 ②'는 검정색, '시네츄라시럽'은 파란색) */}
          <div className="flex items-center justify-between">
            <h2 className="text-[19px] sm:text-[21px] font-black tracking-tight flex items-center gap-2">
              <span className="text-slate-900">약 ②</span>
              <span className="text-sky-600">시네츄라시럽</span>
            </h2>
            <span className="text-[15px] font-black text-sky-800 bg-sky-100 px-3 py-1 rounded-xl">
              시럽제
            </span>
          </div>

          {/* 시럽 실물 사진 카드 */}
          <div className="rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-100 shadow-inner max-h-[220px] flex items-center justify-center">
            <img
              src="/images/med_syrup_synatura.jpg"
              alt="시네츄라시럽 실물 사진"
              className="w-full h-full max-h-[220px] object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/images/med_syrup_synatura.jpg';
              }}
            />
          </div>

          {/* 복용 방법 및 투약량 선택 박스 (나란히 2개) */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setTimingModalTarget('syrup')}
              className="w-full rounded-2xl border-2 border-sky-400 bg-white hover:bg-sky-50/30 p-3.5 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
            >
              <span className="text-[18px] sm:text-[19px] font-black text-slate-900">
                {syrupTiming}
              </span>
              <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => setDoseModalTarget('syrup')}
              className="w-full rounded-2xl border-2 border-sky-400 bg-white hover:bg-sky-50/30 p-3.5 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
            >
              <span className="text-[18px] sm:text-[19px] font-black text-slate-900">
                {syrupDoseCount}
                {syrupDoseUnit}
              </span>
              <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5]" />
            </button>
          </div>
        </section>
      </div>

      {/* 3. 최하단 고정: [약 등록 완료하기] 버튼 */}
      <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none">
        <button
          type="button"
          onClick={handleCompleteRegistration}
          className="pointer-events-auto w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
        >
          <Check className="w-6 h-6 stroke-[3]" />
          <span>약 등록 완료하기</span>
        </button>
      </div>

      {/* ===================== 모달 / 드롭다운 팝업 레이어 ===================== */}

      {/* 1) 복용 타이밍 선택 모달 (사용자 요청: [선택 옵션] 문구 삭제) */}
      {timingModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fade-in"
          onClick={() => setTimingModalTarget(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[340px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-500" />
                <span>복용 시간 선택</span>
              </h4>
              <button
                type="button"
                onClick={() => setTimingModalTarget(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {(['식전 30분', '식후 즉시', '식후 30분', '식사 무관'] as MealTiming[]).map(
                (timing) => {
                  const currentSelected =
                    timingModalTarget === 'morning' ? morningTiming : syrupTiming;
                  const isSelected = currentSelected === timing;
                  return (
                    <button
                      key={timing}
                      type="button"
                      onClick={() => {
                        if (timingModalTarget === 'morning') {
                          setMorningTiming(timing);
                        } else {
                          setSyrupTiming(timing);
                        }
                        setTimingModalTarget(null);
                      }}
                      className={`w-full py-3.5 px-4 rounded-xl text-left font-black text-[17px] flex items-center justify-between transition active:scale-98 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <span>{timing}</span>
                      {isSelected && <Check className="w-5 h-5 stroke-[3]" />}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2) 투약량 선택 모달 (사용자 요청: [선택 옵션] 문구 삭제) */}
      {doseModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fade-in"
          onClick={() => setDoseModalTarget(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[340px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-[19px] font-black text-slate-900">투약량 설정</h4>
              <button
                type="button"
                onClick={() => setDoseModalTarget(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 단위 선택 (포 vs 정) */}
            <div>
              <label className="block text-[16px] font-black text-slate-700 mb-1.5">
                복용 단위
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['포', '정'] as DoseUnit[]).map((unit) => {
                  const currentUnit =
                    doseModalTarget === 'morning' ? morningDoseUnit : syrupDoseUnit;
                  const isSelected = currentUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => {
                        if (doseModalTarget === 'morning') {
                          setMorningDoseUnit(unit);
                        } else {
                          setSyrupDoseUnit(unit);
                        }
                      }}
                      className={`py-3.5 rounded-xl font-black text-[19px] transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {unit}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 수량 조절 (- 1 +) */}
            <div>
              <label className="block text-[16px] font-black text-slate-700 mb-1.5">
                수량
              </label>
              <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-2xl p-2 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    if (doseModalTarget === 'morning') {
                      setMorningDoseCount((c) => Math.max(1, c - 1));
                    } else {
                      setSyrupDoseCount((c) => Math.max(1, c - 1));
                    }
                  }}
                  className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
                >
                  -
                </button>
                <div className="flex-1 text-center font-black text-[24px] text-sky-600">
                  {doseModalTarget === 'morning' ? morningDoseCount : syrupDoseCount}
                  <span className="text-[19px] text-slate-700 ml-1">
                    {doseModalTarget === 'morning' ? morningDoseUnit : syrupDoseUnit}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (doseModalTarget === 'morning') {
                      setMorningDoseCount((c) => c + 1);
                    } else {
                      setSyrupDoseCount((c) => c + 1);
                    }
                  }}
                  className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDoseModalTarget(null)}
              className="w-full py-3.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-black text-[17px] transition active:scale-95 cursor-pointer shadow-xs"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* 3) 시니어 친화적 복용 기간 설정 모달 (사용자 피드백 6번 대응) */}
      {showPeriodModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fade-in"
          onClick={() => setShowPeriodModal(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[360px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-sky-500" />
                <span>복용 기간 설정</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowPeriodModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 시작일 간편 퀵 선택 (사용자 요청: 12/03 칩 삭제, 오늘부터/어제부터 2개로 구성, 16px 이상) */}
            <div className="space-y-1.5">
              <label className="block text-[16px] font-black text-slate-800">
                복용 시작일
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPeriodStartDate(new Date())}
                  className="py-3 rounded-2xl border-2 border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 font-black text-[16px] text-slate-800 transition active:scale-95 cursor-pointer"
                >
                  오늘부터
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    setPeriodStartDate(yesterday);
                  }}
                  className="py-3 rounded-2xl border-2 border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 font-black text-[16px] text-slate-800 transition active:scale-95 cursor-pointer"
                >
                  어제부터
                </button>
              </div>
              <p className="text-[16px] font-black text-sky-700 pl-0.5 pt-1">
                시작일: {formatDateStr(periodStartDate)}
              </p>
            </div>

            {/* 복용 일수 퀵 버튼 (시니어 친화적: 3일치, 5일치, 1주치, 2주치, 1달치, 2달치) */}
            <div className="space-y-1.5 pt-1">
              <label className="block text-[16px] font-black text-slate-800">
                처방받은 기간 선택
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { days: 3, label: '3일치' },
                  { days: 5, label: '5일치' },
                  { days: 7, label: '1주치' },
                  { days: 14, label: '2주치' },
                  { days: 30, label: '1달치' },
                  { days: 60, label: '2달치' },
                ].map((item) => {
                  const isSelected = periodDays === item.days;
                  return (
                    <button
                      key={item.days}
                      type="button"
                      onClick={() => setPeriodDays(item.days)}
                      className={`py-3.5 rounded-2xl font-black text-[17px] transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 세부 일수 조절 (- 1일 +) */}
            <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-2xl p-2.5 border border-slate-200">
              <button
                type="button"
                onClick={() => setPeriodDays((d) => Math.max(1, d - 1))}
                className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
              >
                -
              </button>
              <div className="text-center font-black text-[19px] text-slate-800">
                총 <span className="text-sky-600 text-[23px]">{periodDays}</span> 일간 복용
              </div>
              <button
                type="button"
                onClick={() => setPeriodDays((d) => d + 1)}
                className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
              >
                +
              </button>
            </div>

            {/* 계산 결과 안내 */}
            <div className="bg-sky-50/60 rounded-2xl p-3.5 border border-sky-200 text-center">
              <span className="text-[16px] sm:text-[17px] font-black text-sky-900">
                {formatDateStr(periodStartDate)} ~ {formatDateStr(calculatedEndDate)} ({periodDays}일)
              </span>
            </div>

            <button
              type="button"
              onClick={handleSavePeriod}
              className="w-full py-4 bg-sky-500 hover:bg-sky-600 text-white rounded-2xl font-black text-[18px] transition active:scale-95 cursor-pointer shadow-xs"
            >
              이 기간으로 설정하기
            </button>
          </div>
        </div>
      )}

      {/* 4) 공공데이터포털 식약처 API 연동 + 약 추가 모달 (사용자 피드백 4번 대응) */}
      {showAddPillModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 animate-fade-in"
          onClick={() => setShowAddPillModal(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[380px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-scale-in max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 헤더 */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-shrink-0">
              <h4 className="text-[19px] font-black text-slate-900">약 추가하기</h4>
              <button
                type="button"
                onClick={() => setShowAddPillModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 검색창 */}
            <div className="relative flex-shrink-0">
              <input
                type="text"
                value={drugSearchQuery}
                onChange={(e) => setDrugSearchQuery(e.target.value)}
                placeholder="약 이름을 검색하세요 (예: 타이레놀, 게보린)"
                className="w-full rounded-2xl border-2 border-sky-400 bg-sky-50/30 pl-11 pr-10 py-3 text-[16px] font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-300"
                autoFocus
              />
              <Search className="w-5 h-5 text-sky-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              {drugSearchQuery && (
                <button
                  type="button"
                  onClick={() => setDrugSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* 검색 결과 리스트 */}
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 min-h-[160px] max-h-[280px]">
              {isSearchingDrug ? (
                <div className="p-8 text-center space-y-2 text-slate-500">
                  <Loader2 className="w-7 h-7 text-sky-500 animate-spin mx-auto" />
                  <p className="text-[15px] font-bold text-slate-600">
                    식약처 의약품 데이터에서 검색 중...
                  </p>
                </div>
              ) : drugSearchResults.length > 0 ? (
                drugSearchResults.map((drug) => (
                  <div
                    key={drug.itemSeq}
                    className="p-3 bg-slate-50 hover:bg-sky-50/50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2.5 transition"
                  >
                    <div className="flex-1 min-w-0">
                      <h5 className="text-[17px] font-black text-slate-900 truncate">
                        {drug.itemName}
                      </h5>
                      {drug.entpName && (
                        <p className="text-[15px] font-bold text-slate-500">
                          {drug.entpName}
                        </p>
                      )}
                      <p className="text-[15px] text-slate-600 truncate mt-0.5">
                        {getBriefEffect(drug.efcyQesitm)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectDrugToAdd(drug.itemName)}
                      className="px-4 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-[16px] font-black shrink-0 transition active:scale-95 cursor-pointer shadow-2xs"
                    >
                      추가
                    </button>
                  </div>
                ))
              ) : debouncedDrugQuery ? (
                <div className="p-6 text-center space-y-3">
                  <p className="text-[16px] font-bold text-slate-700">
                    검색 결과가 없습니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectDrugToAdd(debouncedDrugQuery)}
                    className="py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-[16px] font-black shadow-2xs transition active:scale-95 cursor-pointer"
                  >
                    '{debouncedDrugQuery}' 이름으로 직접 추가하기
                  </button>
                </div>
              ) : (
                <div className="p-6 text-center text-slate-600 text-[16px] font-bold leading-relaxed">
                  찾으시는 약의 이름(예: 소론도, 타이레놀 등)을 입력하시면 식약처 공공데이터에서 약 정보를 검색해 드립니다.
                </div>
              )}
            </div>

            {/* 하단 닫기 */}
            <div className="pt-2 border-t border-slate-100 flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowAddPillModal(false)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[16px] transition cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5) 등록 완료 성공 안내 모달 */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-[320px] w-full text-center shadow-2xl space-y-4 border border-slate-100 animate-scale-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-inner">
              <Sparkles className="w-9 h-9 stroke-[2.5]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[22px] font-black text-slate-900 tracking-tight">
                약 등록 완료!
              </h3>
              <p className="text-[16px] font-semibold text-slate-600 leading-snug">
                복약 알림 일정이<br />
                성공적으로 등록되었어요.
              </p>
            </div>
            <button
              type="button"
              onClick={handleConfirmSuccess}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-[18px] rounded-xl transition active:scale-95 cursor-pointer shadow-md"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
