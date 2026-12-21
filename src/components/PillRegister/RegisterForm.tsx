// =================================================================
// [C담당자 - Register] RegisterForm.tsx
// 다정이 맞춤형 상세 복약 등록 폼 (Wireframe 디자인 100% 반영)
// - 상단 고정: 다정이 알림 배너, 다녀온 병원(하늘색 보더/파란 글씨), 복용 기간
// - 4대 이동 탭: 아침, 점심, 저녁, 자기 전 (활성 탭 노란색 강조)
// - 약포지/단독 약 카드: 약 ①/② [약 명칭], 실물 이미지, 알약 목록 & 삭제/추가
// - 하단 2버튼: [ 복용 시점 (식전 30분 / 식후 즉시 / 식후 30분 / 식사 무관) ] + [ 복용량 (단위 & 수량) ]
// =================================================================

import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Plus,
  AlertTriangle,
  X,
  Package,
  Pill,
  Minus,
  Trash2,
} from 'lucide-react';
import {
  Slot,
  SLOT_ORDER,
  SLOT_KO,
  ScheduledCard,
  PillLine,
  TimingOption,
} from './medPipeline';

export interface RegisterFormProps {
  title: string;
  onTitleChange: (title: string) => void;
  hospitalName: string | null;
  onHospitalNameChange?: (name: string) => void;
  prescriptionDate: string | null;
  periodText: string;
  onPeriodTextChange?: (period: string) => void;
  slots: Record<Slot, ScheduledCard[]>;
  imagesMap: Map<ScheduledCard, string | null> | Record<string, string | null>;
  reviewedSlots: Record<Slot, boolean>;
  activeSlot: Slot;
  onSlotChange: (slot: Slot) => void;
  onConfirmCurrentSlot: (slot: Slot) => void;
  onUpdateCard: (slot: Slot, cardIndex: number, updated: ScheduledCard) => void;
  onAddCardToSlot: (slot: Slot, newCard: ScheduledCard) => void;
  onRemoveCardFromSlot: (slot: Slot, cardIndex: number) => void;
  onAddPillToCard: (slot: Slot, cardIndex: number, newPill: PillLine) => void;
  onRemovePillFromCard: (slot: Slot, cardIndex: number, pillIndex: number) => void;
  onUpdatePillInCard: (slot: Slot, cardIndex: number, pillIndex: number, updatedPill: PillLine) => void;
  onBack: () => void;
  allSlotsReviewed: boolean;
  onFinalSubmit: () => void;
}

const CIRCLE_NUMBERS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

export const RegisterForm: React.FC<RegisterFormProps> = ({
  title: _title,
  onTitleChange: _onTitleChange,
  hospitalName,
  onHospitalNameChange,
  prescriptionDate: _prescriptionDate,
  periodText,
  onPeriodTextChange,
  slots,
  imagesMap,
  reviewedSlots,
  activeSlot,
  onSlotChange,
  onConfirmCurrentSlot,
  onUpdateCard,
  onAddCardToSlot,
  onRemoveCardFromSlot,
  onAddPillToCard,
  onRemovePillFromCard,
  onUpdatePillInCard,
  onBack,
  allSlotsReviewed,
  onFinalSubmit,
}) => {
  // 로컬 병원명 및 복용기간 상태 (상위 콜백이 없어도 자체 수정 가능)
  const [localHospital, setLocalHospital] = useState(hospitalName || '');
  const [localPeriod, setLocalPeriod] = useState(periodText || '');

  React.useEffect(() => {
    setLocalHospital(hospitalName || '');
  }, [hospitalName]);

  React.useEffect(() => {
    setLocalPeriod(periodText || '');
  }, [periodText]);

  // [선택 옵션] 복용 시점 (식전/식후) 모달 상태
  const [timingModalInfo, setTimingModalInfo] = useState<{
    cardIndex: number;
    currentTiming: TimingOption | string | null;
  } | null>(null);

  // [선택 옵션] 복용량 (단위 & 수량) 모달 상태
  const [dosageModalInfo, setDosageModalInfo] = useState<{
    cardIndex: number;
    currentUnit: string;
    currentAmount: number | string;
  } | null>(null);

  // '+ 약 추가' 모달 상태
  const [addingPillCardIndex, setAddingPillCardIndex] = useState<number | null>(null);
  const [newPillName, setNewPillName] = useState('');

  // '+ 약 카드 추가' 모달 상태
  const [isAddCardModalOpen, setIsAddCardModalOpen] = useState(false);
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardTiming, setNewCardTiming] = useState<string>('식후 30분');
  const [newCardDose, setNewCardDose] = useState<string>('1포');

  // 스크롤 이동용 Ref
  const navTabsRef = React.useRef<HTMLElement>(null);

  // '확인 필수' 상세 안내 팝업 상태
  const [activeNeedsCheckReason, setActiveNeedsCheckReason] = useState<string | null>(null);

  const getCardImage = (card: ScheduledCard): string | null => {
    if (card.imageUrl) return card.imageUrl;
    if (imagesMap instanceof Map) {
      const fromMap = imagesMap.get(card);
      if (fromMap) return fromMap;
    }
    const key = `${card.slot}_${card.title}`;
    return (imagesMap as Record<string, string | null>)[key] ?? null;
  };

  const handleHospitalChange = (val: string) => {
    setLocalHospital(val);
    if (onHospitalNameChange) onHospitalNameChange(val);
  };

  const handlePeriodChange = (val: string) => {
    setLocalPeriod(val);
    if (onPeriodTextChange) onPeriodTextChange(val);
  };

  // 복용 시점 선택 모달 열기
  const handleOpenTimingModal = (cardIndex: number) => {
    const card = slots[activeSlot][cardIndex];
    if (!card) return;
    setTimingModalInfo({
      cardIndex,
      currentTiming: card.timing || '식사 무관',
    });
  };

  // 복용 시점 확정 저장
  const handleSelectTiming = (timing: TimingOption) => {
    if (!timingModalInfo) return;
    const card = slots[activeSlot][timingModalInfo.cardIndex];
    if (!card) return;

    const updated: ScheduledCard = {
      ...card,
      timing,
    };
    onUpdateCard(activeSlot, timingModalInfo.cardIndex, updated);
    setTimingModalInfo(null);
  };

  // 복용량 선택 모달 열기
  const handleOpenDosageModal = (cardIndex: number) => {
    const card = slots[activeSlot][cardIndex];
    if (!card) return;

    let unit = '포';
    let amount: number | string = 1;

    if (card.doseText) {
      const match = card.doseText.replace(/^1회\s*/, '').match(/^([\d.]+)\s*(포|정|캡슐|장|번|병|cc|ml)?/i);
      if (match) {
        amount = parseFloat(match[1]) || 1;
        unit = match[2] || (card.kind === 'pouch' ? '포' : '정');
      }
    } else {
      unit = card.kind === 'pouch' ? '포' : '정';
    }

    setDosageModalInfo({
      cardIndex,
      currentUnit: unit,
      currentAmount: amount,
    });
  };

  // 복용량 확정 저장
  const handleSaveDosage = () => {
    if (!dosageModalInfo) return;
    const card = slots[activeSlot][dosageModalInfo.cardIndex];
    if (!card) return;

    const doseStr = `${dosageModalInfo.currentAmount}${dosageModalInfo.currentUnit}`;
    const updated: ScheduledCard = {
      ...card,
      doseText: doseStr,
    };
    onUpdateCard(activeSlot, dosageModalInfo.cardIndex, updated);
    setDosageModalInfo(null);
  };

  // 알약 이름 직접 수정
  const handlePillNameChange = (cardIndex: number, pillIndex: number, newName: string) => {
    const card = slots[activeSlot][cardIndex];
    if (!card || !card.pills || !card.pills[pillIndex]) return;

    const currentPill = card.pills[pillIndex];
    const updated: PillLine = {
      ...currentPill,
      name: newName,
    };
    onUpdatePillInCard(activeSlot, cardIndex, pillIndex, updated);
  };

  // 알약 추가 저장
  const handleAddPillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (addingPillCardIndex === null || !newPillName.trim()) return;

    const newPill: PillLine = {
      drugId: `drug_add_${Date.now()}`,
      name: newPillName.trim(),
      doseText: '1정',
    };
    onAddPillToCard(activeSlot, addingPillCardIndex, newPill);
    setNewPillName('');
    setAddingPillCardIndex(null);
  };

  // 새 약 카드 추가 저장
  const handleAddCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardTitle.trim()) return;

    const newCard: ScheduledCard = {
      kind: 'single',
      slot: activeSlot,
      title: newCardTitle.trim(),
      image: null,
      doseText: newCardDose.trim() || '1포',
      timing: newCardTiming || '식후 30분',
      pills: null,
      pillCountCheck: null,
      hint: null,
      hintText: null,
      needsCheck: false,
      needsCheckReason: null,
      slotConfidence: 'handwritten',
      drugIds: [`manual_${Date.now()}`],
    };

    onAddCardToSlot(activeSlot, newCard);
    setNewCardTitle('');
    setNewCardDose('1포');
    setNewCardTiming('식후 30분');
    setIsAddCardModalOpen(false);
  };

  const currentCards = slots[activeSlot] || [];
  const currentSlotLabel = SLOT_KO[activeSlot];
  const isCurrentSlotReviewed = reviewedSlots[activeSlot];

  // 약포지 대표 제목 생성 함수 (예: 소론도정 외 2개)
  const getPouchDisplayName = (card: ScheduledCard): string => {
    if (!card.pills || card.pills.length === 0) return '약국 조제약';
    if (card.pills.length === 1) return card.pills[0].name;
    return `${card.pills[0].name} 외 ${card.pills.length - 1}개`;
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 font-sans pb-28">
      {/* ───────────────────────────────────────────────────────────── */}
      {/* 1. 상단 네비게이션 바 [표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4] */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs">
        <button
          onClick={onBack}
          type="button"
          className="flex items-center gap-1.5 text-slate-800 font-extrabold text-base hover:text-slate-900 active:scale-95 transition"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          <span>홈으로</span>
        </button>

        <h1 className="text-lg font-black text-slate-900 tracking-tight">
          약 상세 등록
        </h1>

        <div className="w-16" />
      </header>

      <main className="flex-1 p-4 sm:p-5 max-w-lg mx-auto w-full space-y-4">
        {/* ───────────────────────────────────────────────────────────── */}
        {/* 2. 상단 고정 영역: 다정이 알림 배너, 다녀온 병원, 복용 기간      */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3.5">
          {/* 다정이 알림 배너 */}
          <div className="bg-[#FFF4ED] border border-[#FCD9C2] rounded-xl p-3 flex items-start gap-2.5">
            <span className="text-base flex-shrink-0">⚠️</span>
            <p className="text-xs sm:text-[13px] font-bold text-[#D94814] leading-relaxed">
              파란색 글씨는 다정이가 대신 적었어요.
              <br />
              제대로 적었는지 반드시 확인해주세요.
            </p>
          </div>

          {/* 다녀온 병원 입력칸 */}
          <div className="space-y-1">
            <label className="block text-sm font-black text-slate-800">
              다녀온 병원
            </label>
            <input
              type="text"
              value={localHospital}
              onChange={(e) => handleHospitalChange(e.target.value)}
              placeholder="병원 이름을 입력하세요"
              className="w-full border-2 border-[#38B6FF] rounded-xl px-4 py-3 bg-white text-[#0070BA] font-extrabold text-base focus:outline-none focus:ring-2 focus:ring-sky-200 transition"
            />
          </div>

          {/* 복용 기간 입력칸 */}
          <div className="space-y-1">
            <label className="block text-sm font-black text-slate-800">
              복용 기간
            </label>
            <input
              type="text"
              value={localPeriod}
              onChange={(e) => handlePeriodChange(e.target.value)}
              placeholder="예: 2026/12/03 ~ 2027/01/02 (30일)"
              className="w-full border-2 border-[#38B6FF] rounded-xl px-4 py-3 bg-white text-[#0070BA] font-extrabold text-base focus:outline-none focus:ring-2 focus:ring-sky-200 transition"
            />
          </div>
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 3. 이동 탭 영역 (아침, 점심, 저녁, 자기 전)                     */}
        {/* ───────────────────────────────────────────────────────────── */}
        <nav ref={navTabsRef} className="flex items-center justify-between gap-1.5 sm:gap-2 scroll-mt-2">
          {SLOT_ORDER.map((slot) => {
            const isActive = activeSlot === slot;
            const isReviewed = reviewedSlots[slot];
            const slotLabel = SLOT_KO[slot]; // '아침', '점심', '저녁', '자기 전'

            return (
              <button
                key={slot}
                type="button"
                onClick={() => onSlotChange(slot)}
                className={`flex-1 py-2.5 px-2 rounded-2xl text-center text-sm sm:text-base transition active:scale-95 shadow-2xs relative flex items-center justify-center gap-1 ${
                  isActive
                    ? 'bg-[#FEF7A7] border-2 border-slate-700 font-black text-slate-900 shadow-sm'
                    : isReviewed
                    ? 'bg-[#E7F5EC] border-2 border-[#9BD3AF] font-black text-[#1F7A45]'
                    : 'bg-white border-2 border-slate-300 font-bold text-slate-700 hover:border-slate-400'
                }`}
              >
                <span>{slotLabel}</span>
                {isReviewed && <Check className="w-4 h-4 stroke-[3] text-[#1F7A45]" />}
              </button>
            );
          })}
        </nav>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 4. 활성 탭 복용 패키지 목록 (약 ①, 약 ② ...)                     */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section className="space-y-4">
          {currentCards.length === 0 ? (
            <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center space-y-2">
              <Package className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-base font-extrabold text-slate-700">
                {currentSlotLabel}에 등록된 약이 없습니다.
              </p>
              <p className="text-xs text-slate-400">
                추가할 약이 있다면 아래 [약 카드 추가하기] 버튼을 눌러주세요.
              </p>
            </div>
          ) : (
            currentCards.map((card, cardIdx) => {
              const isPouch = card.kind === 'pouch';
              const cardImgUrl = getCardImage(card);
              const circleNum = CIRCLE_NUMBERS[cardIdx] || `(${cardIdx + 1})`;
              const displayTitle = isPouch ? getPouchDisplayName(card) : card.title;

              return (
                <div
                  key={`${card.slot}_${cardIdx}_${card.title}`}
                  className="bg-white rounded-2xl border-2 border-slate-300 p-4 sm:p-5 shadow-sm space-y-3.5 transition"
                >
                  {/* 카드 제목: 약 ① [파란색 글씨] + 우측 액션 버튼들(확인 필수, 삭제하기) */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
                      <span className="text-base sm:text-lg font-black text-slate-900 flex-shrink-0">
                        약 {circleNum}
                      </span>
                      <span className="text-base sm:text-lg font-black text-[#0070BA] truncate">
                        {displayTitle}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {/* '확인 필수' 경고 배지 */}
                      {card.needsCheck && (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveNeedsCheckReason(card.needsCheckReason || '확인이 필요합니다.')
                          }
                          className="text-[11px] font-black text-red-600 bg-red-50 hover:bg-red-100 px-2 py-0.5 rounded-md border border-red-200 flex items-center gap-0.5 animate-pulse transition"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                          <span>확인 필수</span>
                        </button>
                      )}

                      {/* 약 카드 전체 삭제 버튼 (약 1, 약 2 삭제하기) */}
                      <button
                        type="button"
                        onClick={() => onRemoveCardFromSlot(activeSlot, cardIdx)}
                        className="text-xs sm:text-sm font-bold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-2.5 py-1 rounded-lg flex items-center gap-1 transition active:scale-95"
                        title="이 약 카드 삭제하기"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        <span>삭제하기</span>
                      </button>
                    </div>
                  </div>

                  {/* 실물 약 이미지 영역 (큰 직사각형 박스) */}
                  <div className="w-full h-44 sm:h-52 bg-slate-100 rounded-xl border border-slate-200 overflow-hidden flex items-center justify-center relative">
                    {cardImgUrl ? (
                      <img
                        src={cardImgUrl}
                        alt={displayTitle}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-3 text-center text-slate-400 space-y-1">
                        {isPouch ? (
                          <Package className="w-8 h-8 text-amber-300" />
                        ) : (
                          <Pill className="w-8 h-8 text-slate-300" />
                        )}
                        <span className="text-xs font-bold">
                          {card.hintText || '사진이 없습니다'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 약포지 전용: 약봉지 안 알약 목록 (총 N종) */}
                  {isPouch && (
                    <div className="space-y-2 pt-1">
                      <label className="block text-sm font-black text-slate-800">
                        약봉지 안 알약 목록 (총 {card.pills?.length || 0}종)
                      </label>

                      {/* 알약 목록 리스트 */}
                      <div className="space-y-2">
                        {card.pills && card.pills.length > 0 ? (
                          card.pills.map((pill, pillIdx) => (
                            <div
                              key={`${pill.drugId}_${pillIdx}`}
                              className="flex items-center gap-2"
                            >
                              {/* 알약 명칭 인풋 (하늘색 보더 & 파란색 글씨) */}
                              <input
                                type="text"
                                value={pill.name}
                                onChange={(e) =>
                                  handlePillNameChange(cardIdx, pillIdx, e.target.value)
                                }
                                className="flex-1 border-2 border-[#38B6FF] rounded-xl px-4 py-2.5 bg-white text-[#0070BA] font-extrabold text-sm sm:text-base focus:outline-none focus:ring-1 focus:ring-sky-300"
                              />

                              {/* [ 삭제 ] 버튼 */}
                              <button
                                type="button"
                                onClick={() => onRemovePillFromCard(activeSlot, cardIdx, pillIdx)}
                                className="border-2 border-slate-400 bg-white hover:bg-slate-100 text-slate-700 font-extrabold text-sm sm:text-base px-4 py-2.5 rounded-xl transition active:scale-95 flex-shrink-0"
                              >
                                삭제
                              </button>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-slate-400 py-1">
                            등록된 알약이 없습니다. 아래 버튼으로 추가해주세요.
                          </p>
                        )}
                      </div>

                      {/* + 약 추가 버튼 */}
                      <button
                        type="button"
                        onClick={() => setAddingPillCardIndex(cardIdx)}
                        className="w-full py-2.5 bg-[#E8F8F0] hover:bg-[#DCF5E8] border-2 border-[#48C78E] text-[#1D9A5C] font-black text-sm sm:text-base rounded-xl transition flex items-center justify-center gap-1 active:scale-98 mt-1"
                      >
                        <Plus className="w-4 h-4 stroke-[3]" />
                        <span>약 추가</span>
                      </button>
                    </div>
                  )}



                  {/* 하단 2버튼 선택 옵션: [ 식후 30분 ] + [ 1포 ] (하늘색 보더) */}
                  <div className="flex items-center gap-2.5 pt-1">
                    {/* 좌측: 복용 시점 버튼 */}
                    <button
                      type="button"
                      onClick={() => handleOpenTimingModal(cardIdx)}
                      className="flex-1 border-2 border-[#38B6FF] hover:bg-sky-50 rounded-xl py-3 px-3 text-center font-black text-slate-900 text-base sm:text-lg bg-white shadow-2xs transition active:scale-98"
                    >
                      {card.timing || '식사 무관'}
                    </button>

                    {/* 우측: 복용량 버튼 */}
                    <button
                      type="button"
                      onClick={() => handleOpenDosageModal(cardIdx)}
                      className="flex-1 border-2 border-[#38B6FF] hover:bg-sky-50 rounded-xl py-3 px-3 text-center font-black text-slate-900 text-base sm:text-lg bg-white shadow-2xs transition active:scale-98"
                    >
                      {card.doseText || (isPouch ? '1포' : '1포')}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* 5. 추가 및 확인 버튼 영역                                        */}
        {/* ───────────────────────────────────────────────────────────── */}
        <section className="pt-2 space-y-3">
          {/* 새 약 카드 추가 버튼 */}
          <button
            type="button"
            onClick={() => setIsAddCardModalOpen(true)}
            className="w-full py-3.5 bg-white hover:bg-orange-50/60 border-2 border-dashed border-orange-300 text-orange-700 font-black text-base rounded-2xl transition flex items-center justify-center gap-2 active:scale-98 shadow-2xs"
          >
            <Plus className="w-5 h-5 text-orange-600 stroke-[2.5]" />
            <span>[{currentSlotLabel}]에 약 카드 추가하기</span>
          </button>

          {/* 현재 시간대 확인 완료 버튼 (병원 플로우 동일) */}
          <button
            type="button"
            onClick={() => {
              onConfirmCurrentSlot(activeSlot);
              setTimeout(() => {
                navTabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 50);
            }}
            className={`w-full min-h-[58px] sm:min-h-[64px] font-extrabold text-[18px] sm:text-[19px] rounded-[18px] shadow transition flex items-center justify-center gap-2 active:scale-98 ${
              isCurrentSlotReviewed
                ? 'bg-[#E7F5EC] border-2 border-[#9BD3AF] text-[#1F7A45]'
                : 'bg-[#BF5512] text-white active:bg-[#9C430B]'
            }`}
          >
            <Check className="w-5 h-5 stroke-[3]" />
            <span>
              {isCurrentSlotReviewed
                ? `✓ [${currentSlotLabel}] 확인 완료 (다시 누르면 취소)`
                : `✓ 네, 맞아요! [${currentSlotLabel}] 확인했어요`}
            </span>
          </button>

          {/* 미확인 슬롯 안내 배너 */}
          {!allSlotsReviewed && (
            <div className="bg-red-50 border border-red-200 text-[#C62828] text-[15px] font-extrabold px-4 py-2.5 rounded-xl flex items-center justify-center text-center animate-shake">
              ⚠ 확인하지 않은 약 일정이 {SLOT_ORDER.filter((s) => !reviewedSlots[s]).length}개 남았어요
            </div>
          )}

          {/* 최종 복용 일정 등록 완료 버튼 (병원 플로우 동일) */}
          <button
            type="button"
            disabled={!allSlotsReviewed}
            onClick={onFinalSubmit}
            className={`w-full min-h-[64px] font-extrabold text-[20px] rounded-[20px] flex items-center justify-center gap-2 transition ${
              allSlotsReviewed
                ? 'bg-gradient-to-r from-[#E86E25] to-[#EB782E] text-white shadow-lg active:scale-[0.99] cursor-pointer'
                : 'bg-[#CBD5E1] text-[#94A3B8] cursor-not-allowed shadow-none'
            }`}
          >
            <Check className="w-6 h-6 stroke-[3]" />
            <span>약 등록 완료하기</span>
          </button>
        </section>
      </main>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 모달 1: 복용 시점 [ 선택 옵션 ] 팝업 (식전 30분 / 식후 즉시 ...) */}
      {/* ───────────────────────────────────────────────────────────── */}
      {timingModalInfo !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                [ 선택 옵션 ] - 복용 시점
              </h3>
              <button
                type="button"
                onClick={() => setTimingModalInfo(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              약 드시는 시점을 선택해주세요.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {(['식전 30분', '식후 즉시', '식후 30분', '식사 무관'] as const).map((opt) => {
                const isSelected = timingModalInfo.currentTiming === opt;

                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectTiming(opt)}
                    className={`py-3.5 px-3 rounded-xl text-center text-base font-black transition active:scale-95 ${
                      isSelected
                        ? 'bg-sky-500 text-white border-2 border-sky-500 shadow-md'
                        : 'bg-white text-slate-800 border-2 border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 모달 2: 복용량 [ 선택 옵션 ] 팝업 (단위: 포/정/캡슐 & 수량)      */}
      {/* ───────────────────────────────────────────────────────────── */}
      {dosageModalInfo !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                [ 선택 옵션 ] - 복용량 및 단위
              </h3>
              <button
                type="button"
                onClick={() => setDosageModalInfo(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 단위 선택 (포, 정, 캡슐, 장, 번) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600">단위 선택</label>
              <div className="grid grid-cols-5 gap-1.5">
                {(['포', '정', '캡슐', '장', '번'] as const).map((u) => {
                  const isSelected = dosageModalInfo.currentUnit === u;
                  return (
                    <button
                      key={u}
                      type="button"
                      onClick={() =>
                        setDosageModalInfo({
                          ...dosageModalInfo,
                          currentUnit: u,
                        })
                      }
                      className={`py-2 rounded-xl text-center text-sm font-black border-2 transition ${
                        isSelected
                          ? 'bg-[#38B6FF] border-[#38B6FF] text-white shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {u}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 수량 조절 (- 1 + & 직접 입력) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600">수량 (1회 복용량)</label>
              <div className="flex items-center gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => {
                    const cur = Number(dosageModalInfo.currentAmount) || 1;
                    if (cur > 0.5) {
                      setDosageModalInfo({
                        ...dosageModalInfo,
                        currentAmount: Math.max(0.5, cur - (cur <= 1 ? 0.5 : 1)),
                      });
                    }
                  }}
                  className="w-12 h-12 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 active:scale-95"
                >
                  <Minus className="w-5 h-5 stroke-[2.5]" />
                </button>

                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={dosageModalInfo.currentAmount}
                  onChange={(e) =>
                    setDosageModalInfo({
                      ...dosageModalInfo,
                      currentAmount: e.target.value,
                    })
                  }
                  className="w-24 text-center font-black text-2xl py-2 border-2 border-[#38B6FF] rounded-xl text-[#0070BA] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() => {
                    const cur = Number(dosageModalInfo.currentAmount) || 1;
                    setDosageModalInfo({
                      ...dosageModalInfo,
                      currentAmount: cur + (cur < 1 ? 0.5 : 1),
                    });
                  }}
                  className="w-12 h-12 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 active:scale-95"
                >
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveDosage}
              className="w-full py-3.5 bg-sky-500 hover:bg-sky-600 text-white font-black text-base rounded-xl transition shadow active:scale-98"
            >
              선택 완료 ({dosageModalInfo.currentAmount}
              {dosageModalInfo.currentUnit})
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 모달 3: 알약 추가 팝업 (+ 약 추가)                               */}
      {/* ───────────────────────────────────────────────────────────── */}
      {addingPillCardIndex !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">약봉지에 알약 추가</h3>
              <button
                type="button"
                onClick={() => setAddingPillCardIndex(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPillSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  알약 이름
                </label>
                <input
                  type="text"
                  value={newPillName}
                  onChange={(e) => setNewPillName(e.target.value)}
                  placeholder="예: 타이레놀정 500mg"
                  required
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#38B6FF] font-bold text-slate-800 focus:outline-none text-base"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddingPillCardIndex(null)}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl"
                >
                  추가하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 모달 4: 새 약 카드 수동 추가 팝업                                */}
      {/* ───────────────────────────────────────────────────────────── */}
      {isAddCardModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                [{currentSlotLabel}]에 새 약 추가
              </h3>
              <button
                type="button"
                onClick={() => setIsAddCardModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCardSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  약/제품 명칭
                </label>
                <input
                  type="text"
                  value={newCardTitle}
                  onChange={(e) => setNewCardTitle(e.target.value)}
                  placeholder="예: 시네츄라시럽, 베이드크림"
                  required
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl border-2 border-slate-300 font-bold text-slate-800 focus:border-sky-500 focus:outline-none text-base"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  복용 시점
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['식전 30분', '식후 즉시', '식후 30분', '식사 무관'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setNewCardTiming(opt)}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        newCardTiming === opt
                          ? 'bg-sky-500 text-white border-sky-500'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  복용량 (단위 포함)
                </label>
                <input
                  type="text"
                  value={newCardDose}
                  onChange={(e) => setNewCardDose(e.target.value)}
                  placeholder="예: 1포, 1정, 1번"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-bold text-slate-800 text-base"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddCardModalOpen(false)}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-orange-500 hover:bg-orange-600 text-white font-black rounded-xl"
                >
                  등록하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 모달 5: '확인 필수' 상세 안내 팝업                              */}
      {/* ───────────────────────────────────────────────────────────── */}
      {activeNeedsCheckReason && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-6 h-6 flex-shrink-0" />
              <h3 className="text-base font-black">확인이 필요한 항목입니다</h3>
            </div>

            <p className="text-sm font-bold text-slate-700 leading-relaxed bg-red-50 p-3.5 rounded-2xl border border-red-100">
              {activeNeedsCheckReason}
            </p>

            <button
              type="button"
              onClick={() => setActiveNeedsCheckReason(null)}
              className="w-full py-3.5 bg-slate-800 hover:bg-slate-900 text-white font-black text-sm rounded-xl transition"
            >
              확인했습니다
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
