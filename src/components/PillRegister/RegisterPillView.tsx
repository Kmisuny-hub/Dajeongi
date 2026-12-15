// =================================================================
// [C담당자 - Register] RegisterPillView.tsx
// 사진 업로드 및 등록 최종 확인 메인 페이지
// medPipeline.ts 및 UI_출력_규칙.md 100% 완전 준수 아키텍처
// - 3가지 진입 모드 (약 사진 촬영하기 / 앨범에서 약 사진 가져오기 / 직접 등록하기)
// - 시니어 친화적 1단계 처방전 + 2단계 실물 약 순차 가이드 및 3대 촬영 수칙
// - GeminiOCRService (extractDocument, observePhoto, verifyCrop) 연동
// - retake 감지 시 즉시 재촬영 화면 강제 진입
// - RegisterForm 렌더링 및 dajeongStore 최종 저장
// =================================================================

import React, { useState, useRef } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { MedicineTimeSlot } from '../../types';
import {
  runMedicationPipeline,
  ScheduledCard,
  PillLine,
  Slot,
  SLOT_ORDER,
} from './GeminiOCRService';
import { RegisterForm } from './RegisterForm';
import {
  Camera,
  Image as ImageIcon,
  Sparkles,
  Loader2,
  AlertTriangle,
  RotateCcw,
  Edit3,
  CheckCircle2,
  ArrowLeft,
  Bug,
  FileText,
  Check,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';

interface RegisterPillViewProps {
  onBack?: () => void;
  onSuccess?: () => void;
}

type ViewStep =
  | 'MODE_SELECT'
  | 'CAMERA_STEP1'
  | 'CAMERA_STEP2'
  | 'ALBUM_UPLOAD'
  | 'SCANNING'
  | 'RETAKE'
  | 'DETAIL_FORM'
  | 'SUCCESS';

interface DebugErrorState {
  message: string;
  stack?: string;
}

export const RegisterPillView: React.FC<RegisterPillViewProps> = ({
  onBack = () => alert('준비 중인 기능입니다.'),
  onSuccess = () => alert('준비 중인 기능입니다.'),
}) => {
  const { addMedicine, role } = useDajeongStore();

  const [step, setStep] = useState<ViewStep>('MODE_SELECT');

  // 환경변수 API 키 존재 여부 확인
  const envObj = (import.meta as unknown as { env: Record<string, any> }).env || {};
  const isDev = Boolean(envObj.DEV);
  const currentApiKey = envObj.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY;
  const isApiKeyMissing =
    !currentApiKey ||
    currentApiKey.trim() === '' ||
    currentApiKey === 'YOUR_GEMINI_API_KEY';

  // 파일 업로드 상태
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [prescriptionPreview, setPrescriptionPreview] = useState<string | null>(null);
  const [pillsFile, setPillsFile] = useState<File | null>(null);
  const [pillsPreview, setPillsPreview] = useState<string | null>(null);

  // 카메라 전용 input refs (capture="environment")
  const cameraPrescriptionInputRef = useRef<HTMLInputElement>(null);
  const cameraPillsInputRef = useRef<HTMLInputElement>(null);

  // 앨범 전용 input refs (no capture)
  const albumPrescriptionInputRef = useRef<HTMLInputElement>(null);
  const albumPillsInputRef = useRef<HTMLInputElement>(null);

  // 파이프라인 결과 및 상태
  const [title, setTitle] = useState('');
  const [hospitalName, setHospitalName] = useState<string | null>(null);
  const [prescriptionDate, setPrescriptionDate] = useState<string | null>(null);
  const [periodText, setPeriodText] = useState('');
  const [slots, setSlots] = useState<Record<Slot, ScheduledCard[]>>({
    morning: [],
    lunch: [],
    dinner: [],
    bedtime: [],
  });
  const [imagesMap, setImagesMap] = useState<Map<ScheduledCard, string | null>>(new Map());

  // 4대 시간대별 사용자 확인 완료 상태
  const [reviewedSlots, setReviewedSlots] = useState<Record<Slot, boolean>>({
    morning: false,
    lunch: false,
    dinner: false,
    bedtime: false,
  });

  const [activeSlot, setActiveSlot] = useState<Slot>('morning');

  // 재촬영 안내 상태 (retake)
  const [retakeInfo, setRetakeInfo] = useState<{
    message: string;
    drugNames: string[];
  } | null>(null);

  // 에러 상태
  const [debugError, setDebugError] = useState<DebugErrorState | null>(null);

  // 1. 처방전 파일 선택 핸들러
  const handlePrescriptionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPrescriptionFile(file);
      setPrescriptionPreview(URL.createObjectURL(file));
    }
  };

  // 2. 실물 약 파일 선택 핸들러
  const handlePillsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPillsFile(file);
      setPillsPreview(URL.createObjectURL(file));
    }
  };

  // 3. 파이프라인 분석 시작
  const handleStartAnalysis = async () => {
    if (!prescriptionFile) {
      alert('처방전 또는 복약 안내문 사진을 먼저 등록해 주세요.');
      return;
    }

    setStep('SCANNING');
    setDebugError(null);
    setRetakeInfo(null);

    try {
      const output = await runMedicationPipeline(prescriptionFile, pillsFile);
      const { result, images, rawDoc } = output;

      console.log('[Pipeline Output Log]:', result.log);

      // 0. 재촬영(retake) 검사: 복용 횟수를 못 읽었거나 약이 하나도 없을 때
      if (result.retake) {
        setRetakeInfo({
          message: result.retake.message,
          drugNames: result.retake.drugNames || [],
        });
        setStep('RETAKE');
        return;
      }

      // 제목 및 병원명 세팅
      setTitle(result.title || '');
      setHospitalName(rawDoc?.hospitalName || null);
      setPrescriptionDate(result.period.start || null);

      // 복용 기간 텍스트 세팅
      let periodStr = '';
      if (result.period.start && result.period.days) {
        periodStr = `${result.period.start} 기준 (${result.period.days}일간 복용)`;
      } else if (result.period.days) {
        periodStr = `${result.period.days}일간 복용`;
      } else if (result.period.start) {
        periodStr = `${result.period.start} 처방`;
      }
      setPeriodText(periodStr);

      setSlots(result.slots);
      setImagesMap(images || new Map());

      setReviewedSlots({
        morning: false,
        lunch: false,
        dinner: false,
        bedtime: false,
      });

      // 첫 번째 약이 있는 시간대로 탭 포커스
      const firstSlotWithCards = SLOT_ORDER.find((s) => (result.slots[s] || []).length > 0);
      setActiveSlot(firstSlotWithCards || 'morning');

      setStep('DETAIL_FORM');
    } catch (err: any) {
      console.error('Gemini OCR Detailed Error:', err);
      setDebugError({
        message: err?.message || String(err),
        stack: err?.stack,
      });
      setRetakeInfo({
        message: '사진을 분석하는 도중 오류가 발생했습니다. 다시 촬영해 주시거나 직접 입력해 주세요.',
        drugNames: [],
      });
      setStep('RETAKE');
    }
  };

  // 직접 등록하기 모드 초기화 (4대 시간대 기본 빈 카드 제공)
  const handleStartManualEntry = () => {
    setTitle('새로 등록하는 약');
    setHospitalName(null);
    setPrescriptionDate(new Date().toISOString().split('T')[0]);
    setPeriodText('3일간 복용');

    const createInitialBlankCard = (slot: Slot): ScheduledCard => ({
      kind: 'pouch',
      slot,
      slotConfidence: 'default',
      drugIds: [`manual_${slot}_1`],
      title: '약국 조제약',
      image: null,
      doseText: '1포',
      timing: '식후 30분',
      pills: [
        {
          drugId: `manual_${slot}_1`,
          name: '복용할 약 이름',
          doseText: '1정',
        },
      ],
      pillCountCheck: null,
      hint: null,
      hintText: null,
      needsCheck: false,
      needsCheckReason: null,
    });

    setSlots({
      morning: [createInitialBlankCard('morning')],
      lunch: [createInitialBlankCard('lunch')],
      dinner: [createInitialBlankCard('dinner')],
      bedtime: [createInitialBlankCard('bedtime')],
    });

    setImagesMap(new Map());

    setReviewedSlots({
      morning: false,
      lunch: false,
      dinner: false,
      bedtime: false,
    });

    setActiveSlot('morning');
    setStep('DETAIL_FORM');
  };

  // 재촬영하기 핸들러
  const handleRetake = () => {
    setRetakeInfo(null);
    setDebugError(null);
    setPrescriptionFile(null);
    setPrescriptionPreview(null);
    setPillsFile(null);
    setPillsPreview(null);
    setStep('MODE_SELECT');
  };

  // 시간대 확인 완료 핸들러
  const handleConfirmCurrentSlot = (slot: Slot) => {
    setReviewedSlots((prev) => ({
      ...prev,
      [slot]: true,
    }));

    // 다음 미검토 탭으로 자동 유도
    const currentIndex = SLOT_ORDER.indexOf(slot);
    const nextSlot = SLOT_ORDER.find((k, idx) => idx > currentIndex && !reviewedSlots[k]);
    if (nextSlot) {
      setActiveSlot(nextSlot);
    }
  };

  // 카드 수정
  const handleUpdateCard = (slot: Slot, cardIndex: number, updated: ScheduledCard) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      list[cardIndex] = updated;
      return { ...prev, [slot]: list };
    });
  };

  // 카드 추가
  const handleAddCardToSlot = (slot: Slot, newCard: ScheduledCard) => {
    setSlots((prev) => ({
      ...prev,
      [slot]: [...prev[slot], newCard],
    }));
  };

  // 카드 삭제
  const handleRemoveCardFromSlot = (slot: Slot, cardIndex: number) => {
    setSlots((prev) => {
      const list = prev[slot].filter((_, i) => i !== cardIndex);
      return { ...prev, [slot]: list };
    });
  };

  // 알약 추가
  const handleAddPillToCard = (slot: Slot, cardIndex: number, newPill: PillLine) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      const target = list[cardIndex];
      if (target && target.kind === 'pouch') {
        const updatedPills = [...(target.pills || []), newPill];
        list[cardIndex] = { ...target, pills: updatedPills };
      }
      return { ...prev, [slot]: list };
    });
  };

  // 알약 삭제
  const handleRemovePillFromCard = (slot: Slot, cardIndex: number, pillIndex: number) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      const target = list[cardIndex];
      if (target && target.kind === 'pouch' && target.pills) {
        const updatedPills = target.pills.filter((_, i) => i !== pillIndex);
        list[cardIndex] = { ...target, pills: updatedPills };
      }
      return { ...prev, [slot]: list };
    });
  };

  // 알약 수정
  const handleUpdatePillInCard = (
    slot: Slot,
    cardIndex: number,
    pillIndex: number,
    updatedPill: PillLine
  ) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      const target = list[cardIndex];
      if (target && target.kind === 'pouch' && target.pills) {
        const updatedPills = [...target.pills];
        updatedPills[pillIndex] = updatedPill;
        list[cardIndex] = { ...target, pills: updatedPills };
      }
      return { ...prev, [slot]: list };
    });
  };

  // 4개 시간대 전수 검토 완료 여부
  const allSlotsReviewed =
    reviewedSlots.morning &&
    reviewedSlots.lunch &&
    reviewedSlots.dinner &&
    reviewedSlots.bedtime;

  // 최종 복용 일정 등록 완료 (useDajeongStore 저장)
  const handleFinalSubmit = () => {
    if (!allSlotsReviewed) return;

    const slotConfigMap: Record<Slot, { key: MedicineTimeSlot; label: string; defaultTime: string }> = {
      morning: { key: 'MORNING', label: '아침', defaultTime: '08:30' },
      lunch: { key: 'LUNCH', label: '점심', defaultTime: '12:30' },
      dinner: { key: 'DINNER', label: '저녁', defaultTime: '18:30' },
      bedtime: { key: 'BEDTIME', label: '취침전', defaultTime: '21:00' },
    };

    SLOT_ORDER.forEach((s) => {
      const cardsInSlot = slots[s];
      if (cardsInSlot && cardsInSlot.length > 0) {
        const config = slotConfigMap[s];
        const pillDescriptions: string[] = [];
        let firstCropUrl: string | undefined = undefined;

        cardsInSlot.forEach((card) => {
          const imgUrl = imagesMap.get(card);
          if (!firstCropUrl && imgUrl) {
            firstCropUrl = imgUrl;
          }

          if (card.kind === 'pouch' && card.pills && card.pills.length > 0) {
            card.pills.forEach((p) => {
              pillDescriptions.push(`${p.name}${p.doseText ? ` (${p.doseText})` : ''}`);
            });
          } else {
            pillDescriptions.push(`${card.title}${card.doseText ? ` (${card.doseText})` : ''}`);
          }
        });

        addMedicine({
          name: `${title || '처방약'} (${config.label})`,
          hospitalName: hospitalName || '처방 의료기관',
          timeSlot: config.key,
          scheduledTime: config.defaultTime,
          isTaken: false,
          pills: pillDescriptions,
          precautions: `${periodText || '정해진 일수 복용'} / 물과 함께 복용`,
          imageUrl: firstCropUrl,
          registeredBy: role,
        });
      }
    });

    setStep('SUCCESS');
  };

  return (
    <div className="w-full min-h-full bg-slate-50 text-slate-800">
      {/* ───────────────────────────────────────────────────────────── */}
      {/* 1. 모드 선택 화면 (MODE_SELECT)                                */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'MODE_SELECT' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          {/* API 키 누락 경고 */}
          {isApiKeyMissing && (
            <div className="bg-amber-100 border-2 border-amber-400 text-amber-950 p-3.5 rounded-2xl flex items-start gap-2.5 shadow-sm animate-pulse">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <p className="font-black text-amber-900">
                  ⚠️ VITE_GEMINI_API_KEY가 비어있습니다.
                </p>
                <p className="text-[11px] text-amber-800 font-medium">
                  .env 파일에 API 키를 설정해야 AI 자동 분석이 정상 작동합니다.
                </p>
              </div>
            </div>
          )}

          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={onBack}
              className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <h1 className="text-lg sm:text-xl font-black text-slate-800">
              약 등록하기
            </h1>
            <div className="w-6" />
          </div>

          {/* 안내 배너 */}
          <div className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-3xl p-5 text-white shadow-touch space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-black">
              <Sparkles className="w-5 h-5" />
              <span>어떤 방법으로 약을 등록하시겠어요?</span>
            </div>
            <p className="text-xs sm:text-sm text-orange-50 font-medium leading-relaxed">
              시니어 어르신께서 가장 편하신 방법을 선택해 주세요.
            </p>
          </div>

          {/* 3가지 선택 버튼 목록 */}
          <div className="space-y-3 pt-1">
            {/* 1. 약 사진 촬영하기 버튼 */}
            <button
              type="button"
              onClick={() => setStep('CAMERA_STEP1')}
              className="w-full bg-white hover:bg-orange-50/50 border-2 border-orange-200 hover:border-orange-400 p-4 sm:p-5 rounded-3xl shadow-sm text-left flex items-center justify-between gap-3.5 transition active:scale-[0.98] group"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-13 h-13 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center flex-shrink-0 group-hover:bg-orange-500 group-hover:text-white transition">
                  <Camera className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base sm:text-lg font-black text-slate-800 break-keep">
                      약 사진 촬영하기
                    </span>
                    <span className="bg-orange-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                      추천
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium break-keep leading-snug">
                    처방전과 약 사진을 카메라로 찍으면 AI가 자동으로 등록해요
                  </p>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-400 group-hover:text-orange-500 transition flex-shrink-0" />
            </button>

            {/* 2. 앨범에서 약 사진 가져오기 버튼 */}
            <button
              type="button"
              onClick={() => setStep('ALBUM_UPLOAD')}
              className="w-full bg-white hover:bg-amber-50/50 border-2 border-slate-200 hover:border-amber-400 p-4 sm:p-5 rounded-3xl shadow-sm text-left flex items-center justify-between gap-3.5 transition active:scale-[0.98] group"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-13 h-13 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center flex-shrink-0 group-hover:bg-amber-500 group-hover:text-white transition">
                  <ImageIcon className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <span className="text-base sm:text-lg font-black text-slate-800 break-keep block">
                    앨범에서 약 사진 가져오기
                  </span>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium break-keep leading-snug">
                    휴대폰 앨범에 저장된 안내문과 약 사진 2장을 선택해요
                  </p>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-400 group-hover:text-amber-500 transition flex-shrink-0" />
            </button>

            {/* 3. 직접 등록하기 버튼 */}
            <button
              type="button"
              onClick={handleStartManualEntry}
              className="w-full bg-white hover:bg-slate-100/70 border-2 border-slate-200 hover:border-slate-400 p-4 sm:p-5 rounded-3xl shadow-sm text-left flex items-center justify-between gap-3.5 transition active:scale-[0.98] group"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-13 h-13 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0 group-hover:bg-slate-700 group-hover:text-white transition">
                  <Edit3 className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <span className="text-base sm:text-lg font-black text-slate-800 break-keep block">
                    직접 등록하기
                  </span>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium break-keep leading-snug">
                    사진 없이 약 이름과 복용 시간대를 직접 적어서 등록해요
                  </p>
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-slate-400 group-hover:text-slate-600 transition flex-shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2A. 카메라 가이드 1단계: 복약 안내문 촬영 (CAMERA_STEP1)       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'CAMERA_STEP1' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          {/* 히든 카메라 인풋 */}
          <input
            type="file"
            ref={cameraPrescriptionInputRef}
            accept="image/*"
            capture="environment"
            onChange={handlePrescriptionChange}
            className="hidden"
          />

          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setStep('MODE_SELECT')}
              className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div className="text-center">
              <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full">
                1단계 / 총 2단계
              </span>
              <h1 className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                복약 안내문 촬영
              </h1>
            </div>
            <div className="w-6" />
          </div>

          {/* 제목 및 가이드 헤드라인 */}
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 break-keep leading-snug">
              복약 안내문을 다음과 같이 촬영해 주세요!
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              약국에서 받은 종이 처방전 또는 복약안내문 봉투를 평평하게 놓아주세요.
            </p>
          </div>

          {/* 실제 사진 가이드 예시 카드 (촬영 전) */}
          {!prescriptionPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="relative w-full h-48 bg-slate-900 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center">
                {/* 실물 처방전 가이드 사진 목업 */}
                <div className="w-10/12 h-5/6 bg-amber-50 rounded-lg p-3 shadow-md flex flex-col justify-between border border-amber-200/80">
                  <div className="flex items-center justify-between border-b border-amber-200 pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-orange-600" />
                      <span className="text-xs font-black text-slate-800">복약안내문 / 처방전</span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">발행의원명</span>
                  </div>
                  <div className="space-y-1.5 py-1">
                    <div className="h-2 bg-slate-200 rounded w-3/4" />
                    <div className="h-2 bg-slate-200 rounded w-1/2" />
                    <div className="h-2 bg-orange-200 rounded w-5/6" />
                  </div>
                  <div className="text-[10px] text-amber-800 font-black text-center bg-amber-100/80 py-1 rounded">
                    ✔ 글씨와 표 전체가 한눈에 보이게 촬영
                  </div>
                </div>

                <div className="absolute top-2.5 left-2.5 bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow">
                  ✔ 올바른 촬영 예시
                </div>
              </div>

              {/* 3대 핵심 촬영 수칙 */}
              <div className="bg-orange-50/80 rounded-2xl p-3.5 space-y-2 border border-orange-100">
                <span className="text-xs font-black text-orange-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-orange-600" />
                  꼭 지켜주세요! 촬영 3대 수칙
                </span>
                <ul className="text-xs sm:text-sm text-slate-700 font-medium space-y-1.5 pl-1">
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>안내문 전체 모서리가 잘리지 않게 똑바로</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>그림자가 지지 않는 밝은 곳에서 선명하게</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      X
                    </span>
                    <span>손으로 가리거나 흔들리지 않게 주의</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* 촬영 완료 후 미리보기 화면 */}
          {prescriptionPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  1단계 복약 안내문 촬영 완료
                </span>
              </div>
              <div className="relative w-full h-56 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
                <img
                  src={prescriptionPreview}
                  alt="촬영된 복약 안내문"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}

          {/* 하단 액션 버튼 */}
          <div className="pt-2 space-y-2.5">
            {!prescriptionPreview ? (
              <button
                type="button"
                onClick={() => cameraPrescriptionInputRef.current?.click()}
                className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <Camera className="w-6 h-6" />
                <span>복약 안내문 찍기</span>
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setStep('CAMERA_STEP2')}
                  className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <span>다음: 실물 약 찍기</span>
                  <ChevronRight className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => cameraPrescriptionInputRef.current?.click()}
                  className="w-full py-3 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <RotateCcw className="w-4 h-4 text-slate-500" />
                  <span>복약 안내문 다시 찍기</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2B. 카메라 가이드 2단계: 실물 약 전체 촬영 (CAMERA_STEP2)       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'CAMERA_STEP2' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          {/* 히든 카메라 인풋 */}
          <input
            type="file"
            ref={cameraPillsInputRef}
            accept="image/*"
            capture="environment"
            onChange={handlePillsChange}
            className="hidden"
          />

          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setStep('CAMERA_STEP1')}
              className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div className="text-center">
              <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full">
                2단계 / 총 2단계
              </span>
              <h1 className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                실물 약 촬영
              </h1>
            </div>
            <div className="w-6" />
          </div>

          {/* 제목 및 가이드 헤드라인 */}
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 break-keep leading-snug">
              처방받은 약 전체를 다음과 같이 촬영해 주세요!
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              약포지, 물약 스틱, 상자 등 처방받은 약을 모두 펼쳐서 한 장에 담아주세요.
            </p>
          </div>

          {/* 실물 약 가이드 예시 카드 (촬영 전) */}
          {!pillsPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="relative w-full h-48 bg-slate-900 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center p-3">
                {/* 실물 약포지 목업 그래픽 */}
                <div className="w-full h-full flex items-center justify-center gap-2">
                  <div className="w-24 h-32 bg-white/90 rounded-xl border border-slate-300 p-2 shadow-sm flex flex-col justify-between">
                    <span className="text-[10px] font-black text-orange-600 text-center">아침</span>
                    <div className="flex justify-center gap-1 my-auto">
                      <div className="w-3.5 h-3.5 rounded-full bg-amber-400" />
                      <div className="w-3.5 h-2 rounded-md bg-white border border-slate-300" />
                    </div>
                    <span className="text-[8px] text-slate-400 text-center">약포지 1</span>
                  </div>

                  <div className="w-24 h-32 bg-white/90 rounded-xl border border-slate-300 p-2 shadow-sm flex flex-col justify-between">
                    <span className="text-[10px] font-black text-orange-600 text-center">점심</span>
                    <div className="flex justify-center gap-1 my-auto">
                      <div className="w-3.5 h-3.5 rounded-full bg-amber-400" />
                      <div className="w-3.5 h-2 rounded-md bg-white border border-slate-300" />
                    </div>
                    <span className="text-[8px] text-slate-400 text-center">약포지 2</span>
                  </div>

                  <div className="w-16 h-32 bg-rose-50 rounded-xl border border-rose-200 p-1.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[9px] font-black text-rose-600 text-center">시럽</span>
                    <div className="w-4 h-14 bg-rose-300 rounded mx-auto my-auto" />
                    <span className="text-[8px] text-slate-400 text-center">물약</span>
                  </div>
                </div>

                <div className="absolute top-2.5 left-2.5 bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow">
                  ✔ 올바른 촬영 예시
                </div>
              </div>

              {/* 3대 핵심 촬영 수칙 */}
              <div className="bg-orange-50/80 rounded-2xl p-3.5 space-y-2 border border-orange-100">
                <span className="text-xs font-black text-orange-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-orange-600" />
                  꼭 지켜주세요! 실물 약 촬영 수칙
                </span>
                <ul className="text-xs sm:text-sm text-slate-700 font-medium space-y-1.5 pl-1">
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>약봉투·약포지 글씨(아침/점심/저녁)가 보이게 펼치기</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>시럽이나 상자가 있다면 나란히 함께 놓기</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      X
                    </span>
                    <span>약봉투끼리 서로 겹치거나 가리지 않게 나란히</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* 촬영 완료 후 미리보기 화면 */}
          {pillsPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  2단계 실물 약 촬영 완료
                </span>
              </div>
              <div className="relative w-full h-56 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
                <img
                  src={pillsPreview}
                  alt="촬영된 실물 약"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}

          {/* 하단 액션 버튼 */}
          <div className="pt-2 space-y-2.5">
            {!pillsPreview ? (
              <button
                type="button"
                onClick={() => cameraPillsInputRef.current?.click()}
                className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <Camera className="w-6 h-6" />
                <span>실물 약 찍기</span>
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleStartAnalysis}
                  className="w-full py-4 bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-700 hover:to-amber-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <Sparkles className="w-6 h-6" />
                  <span>AI로 약 분석 시작하기</span>
                </button>
                <button
                  type="button"
                  onClick={() => cameraPillsInputRef.current?.click()}
                  className="w-full py-3 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <RotateCcw className="w-4 h-4 text-slate-500" />
                  <span>실물 약 다시 찍기</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2C. 앨범에서 2장 가져오기 화면 (ALBUM_UPLOAD)                   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'ALBUM_UPLOAD' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          {/* 히든 앨범 인풋 */}
          <input
            type="file"
            ref={albumPrescriptionInputRef}
            accept="image/*"
            onChange={handlePrescriptionChange}
            className="hidden"
          />
          <input
            type="file"
            ref={albumPillsInputRef}
            accept="image/*"
            onChange={handlePillsChange}
            className="hidden"
          />

          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setStep('MODE_SELECT')}
              className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <h1 className="text-base sm:text-lg font-black text-slate-800">
              앨범에서 사진 가져오기
            </h1>
            <div className="w-6" />
          </div>

          {/* 가이드 배너 */}
          <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-3xl p-4 text-white shadow-touch space-y-1">
            <div className="flex items-center gap-2 text-sm font-black">
              <Sparkles className="w-4 h-4" />
              <span>2장의 사진을 앨범에서 선택해 주세요!</span>
            </div>
            <p className="text-xs text-amber-50 font-medium leading-relaxed">
              1. 복약 안내문 사진과 2. 복약 안내문에 적힌 약 전체 실물 사진을 각각 올려주세요.
            </p>
          </div>

          {/* 1. 복약 안내문 앨범 카드 */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 font-black text-xs flex items-center justify-center">
                  1
                </span>
                <span className="text-sm font-black text-slate-800">
                  복약 안내문 사진 (필수)
                </span>
              </div>
              <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                처방전 / 약봉투
              </span>
            </div>

            {prescriptionPreview ? (
              <div className="space-y-2">
                <div className="relative w-full h-40 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200">
                  <img
                    src={prescriptionPreview}
                    alt="처방전 미리보기"
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => albumPrescriptionInputRef.current?.click()}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>안내문 사진 변경하기</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => albumPrescriptionInputRef.current?.click()}
                className="w-full h-32 border-2 border-dashed border-orange-200 hover:border-orange-400 bg-orange-50/40 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-orange-600 transition active:scale-98"
              >
                <ImageIcon className="w-7 h-7" />
                <span className="text-xs font-black">앨범에서 안내문 사진 선택</span>
              </button>
            )}
          </div>

          {/* 2. 실물 약 전체 앨범 카드 */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 font-black text-xs flex items-center justify-center">
                  2
                </span>
                <span className="text-sm font-black text-slate-800">
                  약 전체 실물 사진 (필수)
                </span>
              </div>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                약포지 / 물약
              </span>
            </div>

            {pillsPreview ? (
              <div className="space-y-2">
                <div className="relative w-full h-40 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200">
                  <img
                    src={pillsPreview}
                    alt="실물 약 미리보기"
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => albumPillsInputRef.current?.click()}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>실물 약 사진 변경하기</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => albumPillsInputRef.current?.click()}
                className="w-full h-32 border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/40 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-amber-700 transition active:scale-98"
              >
                <ImageIcon className="w-7 h-7" />
                <span className="text-xs font-black">앨범에서 실물 약 사진 선택</span>
              </button>
            )}
          </div>

          {/* 분석 시작 버튼 */}
          <div className="pt-2">
            <button
              type="button"
              disabled={!prescriptionFile || !pillsFile}
              onClick={handleStartAnalysis}
              className={`w-full py-4 font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 transition active:scale-95 ${
                prescriptionFile && pillsFile
                  ? 'bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-700 hover:to-amber-600 text-white cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span>
                {prescriptionFile && pillsFile
                  ? 'AI로 약 분석 시작하기'
                  : '사진 2장을 모두 선택해 주세요'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 3. AI 분석 중 화면 (SCANNING)                                  */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'SCANNING' && (
        <div className="p-8 flex flex-col items-center justify-center min-h-[460px] text-center space-y-5 animate-fade-in max-w-lg mx-auto">
          <div className="relative">
            <div className="w-20 h-20 rounded-full bg-orange-100 flex items-center justify-center animate-pulse">
              <Loader2 className="w-10 h-10 text-orange-600 animate-spin" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-amber-500 rounded-full flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-800">
              사진을 정밀 분석하고 있습니다
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-xs mx-auto font-medium leading-relaxed">
              처방전의 약 목록과 실물 약포지 사진을 대조하여 정확한 복용 시간대 카드를 만들고 있습니다.
            </p>
          </div>

          <div className="w-full max-w-xs bg-orange-50 border border-orange-200 rounded-2xl p-3.5 text-xs text-orange-800 font-bold space-y-1">
            <p>✔ 병원명 및 복약 일수 추출 중</p>
            <p>✔ 실물 알약 개수 및 색상 확인 중</p>
            <p>✔ 시간대별 16:9 맞춤 크롭 생성 중</p>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 4. 재촬영 안내 화면 (RETAKE)                                   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'RETAKE' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 text-center space-y-3 shadow-sm">
            <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-lg font-black text-slate-800">
                처방전을 다시 촬영해 주세요
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                {retakeInfo?.message ||
                  '사진을 분석하는 도중 오류가 발생했습니다. 다시 촬영해 주시거나 직접 입력해 주세요.'}
              </p>
            </div>

            {retakeInfo?.drugNames && retakeInfo.drugNames.length > 0 && (
              <div className="bg-white/80 p-3 rounded-2xl text-xs text-amber-900 border border-amber-200 text-left space-y-1">
                <p className="font-bold">확인이 필요한 약:</p>
                <p className="text-[11px] text-slate-600">
                  {retakeInfo.drugNames.join(', ')}
                </p>
              </div>
            )}

            {/* 디버그 에러 로그 */}
            {isDev && debugError && (
              <div className="mt-2 text-left bg-rose-50 border border-rose-200 p-3 rounded-2xl text-[11px] text-rose-800 font-mono overflow-x-auto">
                <div className="flex items-center gap-1 font-bold text-rose-900 mb-1">
                  <Bug className="w-3.5 h-3.5" />
                  <span>[DEV 전용] 상세 에러 로그</span>
                </div>
                <p className="font-bold">{debugError.message}</p>
                {debugError.stack && (
                  <pre className="text-[10px] text-rose-700/80 whitespace-pre-wrap mt-1">
                    {debugError.stack}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handleRetake}
              className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <RotateCcw className="w-5 h-5" />
              <span>다시 촬영 또는 선택하기</span>
            </button>

            <button
              type="button"
              onClick={handleStartManualEntry}
              className="w-full py-3.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Edit3 className="w-4 h-4 text-slate-500" />
              <span>직접 입력하기로 전환</span>
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 5. 상세 복약 등록 폼 화면 (DETAIL_FORM)                       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'DETAIL_FORM' && (
        <RegisterForm
          title={title}
          onTitleChange={setTitle}
          hospitalName={hospitalName}
          onHospitalNameChange={setHospitalName}
          prescriptionDate={prescriptionDate}
          periodText={periodText}
          onPeriodTextChange={setPeriodText}
          slots={slots}
          imagesMap={imagesMap}
          reviewedSlots={reviewedSlots}
          activeSlot={activeSlot}
          onSlotChange={setActiveSlot}
          onConfirmCurrentSlot={handleConfirmCurrentSlot}
          onUpdateCard={handleUpdateCard}
          onAddCardToSlot={handleAddCardToSlot}
          onRemoveCardFromSlot={handleRemoveCardFromSlot}
          onAddPillToCard={handleAddPillToCard}
          onRemovePillFromCard={handleRemovePillFromCard}
          onUpdatePillInCard={handleUpdatePillInCard}
          onBack={() => setStep('MODE_SELECT')}
          allSlotsReviewed={allSlotsReviewed}
          onFinalSubmit={handleFinalSubmit}
        />
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 6. 최종 등록 완료 화면 (SUCCESS)                                */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'SUCCESS' && (
        <div className="p-8 flex flex-col items-center justify-center min-h-[460px] text-center space-y-5 animate-fade-in max-w-lg mx-auto">
          <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm animate-bounce">
            <CheckCircle2 className="w-12 h-12" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-black text-slate-800">
              복약 일정 등록 완료!
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              등록하신 약과 실물 사진이 어르신의 복약 일정에 성공적으로 추가되었습니다.
            </p>
          </div>

          <div className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-left shadow-sm space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs text-slate-400 font-bold">등록된 약명</span>
              <span className="text-xs font-black text-slate-800">{title || '처방약'}</span>
            </div>
            {hospitalName && (
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs text-slate-400 font-bold">처방 병원</span>
                <span className="text-xs font-bold text-slate-700">{hospitalName}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-bold">복약 기간</span>
              <span className="text-xs font-bold text-slate-700">{periodText}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSuccess}
            className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base rounded-2xl shadow-touch active:scale-95 transition"
          >
            복약 대시보드로 돌아가기
          </button>
        </div>
      )}
    </div>
  );
};
