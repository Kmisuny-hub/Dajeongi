import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import confetti from 'canvas-confetti';

export interface MedicationSubItem {
  id: string;
  name: string; // 대표 약품명 (예: "1. 소론도정 외 5개")
  subType?: string; // 약품 형태 (예: "알약", "시럽", "안약", "영양제")
  imageUrl: string; // 실물 사진 경로 (없으면 다정이 캐릭터 표출)
  guideMessage?: string; // 따뜻한 당부 멘트
}

export interface MedicationBox {
  id: string;
  boxNumber: number; // 1, 2, 3...
  hospitalName: string; // 처방 병원명 & 진료과 (예: "한국병원 내과", "서울정형외과")
  items: MedicationSubItem[];
}

export interface MedicationItem {
  id: string;
  hospitalName: string;
  name: string;
  imageUrl: string;
  guideMessage?: string;
  subType?: string;
}

/**
 * [가상 아침 복약 3세트 데이터셋 (유지)]
 * - 1번째 약 (한국병원 내과 / 총 2개):
 *    - 1번째 약: 1. 소론도정 외 5개 (알약 봉지, 실물 사진 있음)
 *    - 2번째 약: 2. 시네츄라시럽 (시럽 포, 실물 사진 있음)
 * - 2번째 약 (서울정형외과 / 총 2개):
 *    - 1번째 약: 3. 관절염 치료제 외 2개 (알약, 사진 없음 -> 다정이 캐릭터)
 *    - 2번째 약: 4. 위장보호 겔 (시럽, 사진 없음 -> 다정이 캐릭터)
 * - 3번째 약 (김안과의원 / 총 1개):
 *    - 1번째 약: 5. 하이레인 점안액 (단독 안약, 사진 없음 -> 다정이 캐릭터)
 */
export const mockMorningBoxes: MedicationBox[] = [
  {
    id: 'box-01',
    boxNumber: 1,
    hospitalName: '한국병원 내과',
    items: [
      {
        id: 'med-01-1',
        name: '1. 소론도정 외 5개',
        subType: '알약',
        imageUrl: '',
        guideMessage: '※ 충분한 미온수와 함께 천천히 삼켜주세요.',
      },
      {
        id: 'med-01-2',
        name: '2. 시네츄라시럽',
        subType: '시럽',
        imageUrl: '',
        guideMessage: '※ 충분한 미온수와 함께 천천히 삼켜주세요.',
      },
    ],
  },
  {
    id: 'box-02',
    boxNumber: 2,
    hospitalName: '서울정형외과',
    items: [
      {
        id: 'med-02-1',
        name: '3. 관절염 치료제 외 2개',
        subType: '알약',
        imageUrl: '', // 사진 없음 -> 파란 모자의 다정이 캐릭터 표출
        guideMessage: '※ 식후 30분에 미온수와 함께 복용해 주세요.',
      },
      {
        id: 'med-02-2',
        name: '4. 위장보호 겔 (시럽)',
        subType: '시럽',
        imageUrl: '', // 사진 없음 -> 파란 모자의 다정이 캐릭터 표출
        guideMessage: '※ 짜서 드신 후 미온수를 한 모금 드세요.',
      },
    ],
  },
  {
    id: 'box-03',
    boxNumber: 3,
    hospitalName: '김안과의원',
    items: [
      {
        id: 'med-03-1',
        name: '5. 하이레인 점안액',
        subType: '안약',
        imageUrl: '', // 사진 없음 -> 파란 모자의 다정이 캐릭터 표출
        guideMessage: '※ 양쪽 눈에 1방울씩 천천히 점안해 주세요.',
      },
    ],
  },
];

/**
 * [단일 복약 알람 데이터셋: 1번째 약에 1개만 등록된 알람]
 */
export const mockSingleMedicineBox: MedicationBox[] = [
  {
    id: 'box-single-01',
    boxNumber: 1,
    hospitalName: '한국병원 내과',
    items: [
      {
        id: 'med-single-01',
        name: '1. 소론도정 외 5개',
        subType: '알약',
        imageUrl: '',
        guideMessage: '※ 충분한 미온수와 함께 천천히 삼켜주세요.',
      },
    ],
  },
];

export const mockMorningQueue: MedicationItem[] = [
  {
    id: 'med-01',
    hospitalName: '한국병원 내과',
    name: '1. 소론도정 외 5개',
    imageUrl: '',
    guideMessage: '※ 충분한 미온수와 함께 천천히 삼켜주세요.',
    subType: '알약',
  },
  {
    id: 'med-02',
    hospitalName: '한국병원 내과',
    name: '2. 시네츄라시럽',
    imageUrl: '',
    guideMessage: '※ 충분한 미온수와 함께 천천히 삼켜주세요.',
    subType: '시럽',
  },
  {
    id: 'med-03',
    hospitalName: '서울정형외과',
    name: '3. 관절염 치료제 외 2개',
    imageUrl: '',
    guideMessage: '※ 식후 30분에 미온수와 함께 복용해 주세요.',
    subType: '알약',
  },
  {
    id: 'med-04',
    hospitalName: '김안과의원',
    name: '5. 하이레인 점안액',
    imageUrl: '',
    guideMessage: '※ 양쪽 눈에 1방울씩 천천히 점안해 주세요.',
    subType: '안약',
  },
];

export interface MedicationAlarmModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName?: string;
  step?: 0 | 1 | 2;
  onStepChange?: (step: 0 | 1 | 2) => void;
  boxes?: MedicationBox[];
  queue?: MedicationItem[];
  onCompleteQueue?: () => void;
  timeSlot?: string; // 예: '아침', '점심', '저녁', '취침전'
  mode?: 'queue' | 'single'; // 'queue'(3세트) | 'single'(단일 1개)
  onModeChange?: (mode: 'queue' | 'single') => void;
}

const AUDIO_MAP: Record<0 | 1 | 2, string> = {
  0: '/static/audio/alert_standard.mp3',
  1: '/static/audio/alert_waiting.mp3',
  2: '/static/audio/alert_final.mp3',
};

const CHARACTER_IMAGE_URL = '/static/images/dajeongi_character.png';

/**
 * [시니어 직관성 극대화: 딤드 배경 및 도식화 배지 적용 모달]
 * - ① [딤드 배경]: 팝업 바깥을 어두운 반투명 딤드(rgba(10, 15, 29, 0.94))로 확실히 덮어 텍스트 시인성 극대화
 * - ② [상단 탭 네비게이터]: 1번째 약, 2번째 약, 3번째 약 (active: [ 💊 1번째 약 ], inactive: [ 2번째 약 ], [ 3번째 약 ])
 * - ③ [카드 헤더]: 좌측 '🏥 서울정형외과', 우측 '[ 총 2개 / ● ○ ]' 원형 도식화 분수 배지
 * - ④ [하단 액션 버튼]:
 *      - 후속 약 남음: '이 약 먹었어요 🧡' / '다음 약(시럽) 확인하기 ▶'
 *      - 세트 전환: '이 약 먹었어요 🧡' / '2번째 약 확인하기 ▶'
 *      - 전 과정 완복용: '아침 약 모두 먹었어요 🎉' / '알람 끄고 홈으로 돌아가기 ✨'
 */
export const MedicationAlarmModal: React.FC<MedicationAlarmModalProps> = ({
  isOpen,
  onClose,
  userName,
  step: externalStep = 0,
  onStepChange,
  boxes,
  onCompleteQueue,
  timeSlot = '아침',
  mode: externalMode = 'queue',
  onModeChange,
}) => {
  const [internalMode, setInternalMode] = useState<'queue' | 'single'>(externalMode);
  const activeMode = externalMode !== undefined ? externalMode : internalMode;

  useEffect(() => {
    if (externalMode !== undefined) {
      setInternalMode(externalMode);
    }
  }, [externalMode]);

  const toggleMode = (newMode: 'queue' | 'single') => {
    setInternalMode(newMode);
    setCurrentBoxIndex(0);
    setCurrentSubIndex(0);
    if (onModeChange) onModeChange(newMode);
  };

  const resolvedBoxes = boxes || (activeMode === 'single' ? mockSingleMedicineBox : mockMorningBoxes);

  const [internalStep, setInternalStep] = useState<0 | 1 | 2>(0);
  const [currentBoxIndex, setCurrentBoxIndex] = useState<number>(0);
  const [currentSubIndex, setCurrentSubIndex] = useState<number>(0);
  const [imageError, setImageError] = useState<Record<string, boolean>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentStep = externalStep !== undefined ? externalStep : internalStep;

  const activeBox = resolvedBoxes[currentBoxIndex] || resolvedBoxes[0];
  const currentMed = activeBox?.items[currentSubIndex] || activeBox?.items[0];

  const hasNextSubInBox = activeBox ? currentSubIndex < activeBox.items.length - 1 : false;
  const isFinalBox = currentBoxIndex === resolvedBoxes.length - 1;
  const isFinalMedicine = isFinalBox && !hasNextSubInBox;

  // 모달이 열리거나 모드가 바뀔 때마다 초기화
  useEffect(() => {
    if (isOpen) {
      setCurrentBoxIndex(0);
      setCurrentSubIndex(0);
      setImageError({});
    }
  }, [isOpen, activeMode]);

  // 스텝 변경 함수
  const changeStep = (nextStep: 0 | 1 | 2) => {
    setInternalStep(nextStep);
    if (onStepChange) {
      onStepChange(nextStep);
    }
  };

  // 모달 및 스텝에 맞춘 오디오 재생
  useEffect(() => {
    if (!isOpen) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }
      return;
    }

    const audioSrc = AUDIO_MAP[currentStep];
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    const audio = new Audio(audioSrc);
    audioRef.current = audio;
    audio.play().catch((err) => {
      console.warn('오디오 자동 재생 대기 중:', err);
    });

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    };
  }, [isOpen, currentStep]);

  // 오디오 중지 헬퍼
  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
  };

  // "이 약 먹었어요" / "아침 약 모두 먹었어요" 클릭 핸들러
  const handleNextMedicine = () => {
    // 단일 데이터 흐름 연결: 복약 체크 즉시 스토어와 동기화 (신호등, 안심리포트, 복약 이력 실시간 반영)
    try {
      const raw = localStorage.getItem('dajeong_medicines_v9');
      if (raw) {
        const meds = JSON.parse(raw);
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
        let updated = false;
        for (const m of meds) {
          if (m.timeSlot === 'MORNING' && !m.isTaken) {
            m.isTaken = true;
            m.takenAt = timeStr;
            m.history = [{ date: dateStr, time: timeStr, isTaken: true }, ...(m.history || [])];
            updated = true;
            break;
          }
        }
        if (updated) {
          localStorage.setItem('dajeong_medicines_v9', JSON.stringify(meds));
          window.dispatchEvent(new CustomEvent('dajeongi_store_update'));
        }
      }
    } catch (e) {
      console.error('MedicationAlarmModal takePill sync error:', e);
    }

    if (hasNextSubInBox) {
      // 같은 세트 내 다음 서브 약(예: 시럽)으로 이동
      setCurrentSubIndex((prev) => prev + 1);
    } else if (!isFinalBox) {
      // 다음 세트 약으로 이동
      setCurrentBoxIndex((prev) => prev + 1);
      setCurrentSubIndex(0);
    } else {
      // 모든 세트 및 모든 약 복용 완료!
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch (e) {
        // ignore
      }
      stopAudio();
      if (onCompleteQueue) {
        onCompleteQueue();
      }
      onClose();
    }
  };

  // 모달 닫기
  const handleDismiss = () => {
    stopAudio();
    onClose();
  };

  if (!isOpen || !activeBox || !currentMed) return null;

  // ① 리알림 단계별 상단 텍스트 가이드라인
  const displayName = userName
    ? userName.endsWith('님')
      ? userName
      : `${userName}님`
    : '어르신';

  const getStepMessage = () => {
    switch (currentStep) {
      case 0:
        return '약 드실 시간이에요!';
      case 1:
        return '혹시 약 안드셨나요?';
      case 2:
      default:
        return '혹시 아직 약 안드셨나요?';
    }
  };

  const hasPhoto = Boolean(currentMed.imageUrl) && !imageError[currentMed.id];

  // 다음 안내 서브 가이드 문구 계산
  const getSubGuideText = () => {
    if (isFinalMedicine) {
      return '알람 끄고 홈으로 돌아가기 ✨';
    }
    if (hasNextSubInBox) {
      const nextItem = activeBox.items[currentSubIndex + 1];
      const typeLabel = nextItem?.subType || '시럽';
      return `다음 약(${typeLabel}) 확인하기 ▶`;
    }
    const nextBoxNum = currentBoxIndex + 2;
    return `${nextBoxNum}번째 약 확인하기 ▶`;
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex flex-col justify-between items-center p-3 sm:p-5 text-white select-none transition-all animate-in fade-in duration-200 overflow-y-auto no-scrollbar"
      style={{
        backgroundColor: 'rgba(10, 15, 29, 0.94)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      {/* 1. 상단 헤더: 타이틀 배지 및 닫기(X) 버튼 */}
      <div className="w-full max-w-md flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs text-slate-300 font-bold bg-slate-800/90 px-3 py-1.5 rounded-full border border-slate-700 shadow-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-400 animate-ping" />
          <span>💊 순차 복약 알림</span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="text-slate-400 hover:text-white min-w-[48px] min-h-[48px] flex items-center justify-center p-2 rounded-full hover:bg-slate-800 active:scale-95 transition cursor-pointer"
          aria-label="닫기"
          title="알림 닫기"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* 2. 중앙 메인 컨텐츠 영역 (세로 스크롤 없이 한 화면에 컴팩트 Fit) */}
      <div className="w-full max-w-md flex flex-col items-center text-center my-auto py-1 space-y-2 sm:space-y-2.5">
        {/* ① [상단 텍스트 알림 문구] - 2줄 구성 (1줄: 박할매님 아침 / 2줄: 약 드실 시간이에요!) */}
        <div className="flex flex-col items-center justify-center text-center space-y-0.5">
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-xl sm:text-2xl font-bold text-slate-100 tracking-tight drop-shadow-md">
              {displayName}
            </span>
            <span className="text-3xl sm:text-4xl font-black text-orange-400 tracking-wide drop-shadow-md">
              {timeSlot}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug drop-shadow-md">
            {getStepMessage()}
          </h2>
        </div>

        {/* ② [상단 세트 네비게이터 바] - 1번째 약, 2번째 약, 3번째 약 */}
        <div className="flex items-center justify-center gap-1.5 py-0">
          {resolvedBoxes.map((box, idx) => {
            const isCurrent = idx === currentBoxIndex;
            const isCompleted = idx < currentBoxIndex;
            const label = `${idx + 1}번째 약`;
            return (
              <button
                key={box.id}
                type="button"
                onClick={() => {
                  setCurrentBoxIndex(idx);
                  setCurrentSubIndex(0);
                }}
                className={`rounded-full transition-all flex items-center justify-center cursor-pointer border ${
                  isCurrent
                    ? 'bg-orange-500 text-white border-orange-400 shadow-md scale-105 px-3 py-1'
                    : isCompleted
                    ? 'bg-orange-950/70 text-orange-300 border-orange-700/80 hover:bg-orange-900/60 px-2.5 py-1'
                    : 'bg-white/10 text-slate-300 border-white/20 hover:bg-white/20 px-2.5 py-1'
                }`}
                title={label}
              >
                {isCurrent ? (
                  <span className="flex items-center gap-1 text-xs sm:text-sm font-black tracking-tight">
                    <span className="text-sm">💊</span>
                    <span>{label}</span>
                  </span>
                ) : isCompleted ? (
                  <span className="flex items-center gap-1 text-xs sm:text-sm font-bold text-orange-300">
                    <span>{label}</span>
                    <span className="text-xs text-orange-400 font-black">✓</span>
                  </span>
                ) : (
                  <span className="text-xs sm:text-sm font-bold text-slate-300">
                    {label}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ③ [소속 병원명 & 실물 사진 대조 카드] */}
        <div className="w-full bg-white border-2 border-orange-300 rounded-3xl p-3.5 sm:p-4 shadow-2xl text-slate-900 space-y-2.5 text-left">
          {/* 카드 상단: 좌측 처방 병원명 & 우측 [도식화 추천 배지: 총 2개 / 🧡 🤍] */}
          <div className="flex items-center justify-between pb-1.5 border-b border-orange-200">
            <div className="flex items-center gap-1.5 text-slate-950 font-black text-base sm:text-lg">
              <span className="text-lg sm:text-xl">🏥</span>
              <span>{activeBox.hospitalName}</span>
            </div>

            {/* 도식화된 순차 진척도 배지: [ 총 2개 / 🧡 🤍 ] */}
            <div className="flex items-center gap-1 text-xs sm:text-[13px] font-black px-2.5 py-0.5 rounded-full bg-orange-50 text-slate-950 border-2 border-orange-400 shadow-xs tracking-tight">
              <span>총 {activeBox.items.length}개</span>
              <span className="text-orange-400 font-bold">/</span>
              <span className="flex items-center gap-0.5 text-xs sm:text-sm">
                {Array.from({ length: activeBox.items.length }).map((_, dotIdx) => {
                  const isFilled = dotIdx <= currentSubIndex;
                  return (
                    <span key={dotIdx} className="leading-none text-xs sm:text-sm">
                      {isFilled ? '🧡' : '🤍'}
                    </span>
                  );
                })}
              </span>
            </div>
          </div>

          {/* 실물 약 사진 영역 (사진 없으면 파란 모자의 다정이 캐릭터 표출) */}
          <div className="w-full h-32 sm:h-36 rounded-2xl overflow-hidden bg-orange-50/50 border-2 border-orange-200 flex items-center justify-center relative shadow-inner">
            {hasPhoto ? (
              <img
                src={currentMed.imageUrl}
                alt={currentMed.name}
                onError={() => {
                  setImageError((prev) => ({ ...prev, [currentMed.id]: true }));
                }}
                className="w-full h-full object-contain p-1.5"
              />
            ) : (
              /* 사진 미등록 시: 파란 모자를 쓴 다정이 아기 캐릭터 이미지 표출 */
              <div className="flex flex-col items-center justify-center p-2 text-center space-y-1">
                <img
                  src={CHARACTER_IMAGE_URL}
                  alt="파란 모자를 쓴 다정이 캐릭터"
                  className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-md"
                />
                <span className="text-[11px] font-bold text-slate-500">
                  약 봉투의 이름을 확인해 주세요
                </span>
              </div>
            )}
          </div>

          {/* ④ 대표 약품명 & 당부 메시지 (복합 투약량은 인지 피로 방지를 위해 완전 삭제) */}
          <div className="space-y-1 pt-0.5">
            <h3 className="text-xl sm:text-2xl font-black text-black tracking-tight leading-snug">
              {currentMed.name}
            </h3>
            <p className="text-xs sm:text-sm font-bold text-orange-950 leading-relaxed bg-orange-50 px-3 py-1.5 rounded-xl border border-orange-200">
              {currentMed.guideMessage || '※ 충분한 미온수와 함께 천천히 삼켜주세요.'}
            </p>
          </div>
        </div>

        {/* ⑤ [메인 조작 버튼]: 후속 약 여부에 따라 정밀 분기 */}
        <div className="w-full max-w-md mx-auto pt-0.5">
          <button
            type="button"
            onClick={handleNextMedicine}
            className="w-full py-3 sm:py-3.5 px-5 rounded-2xl bg-orange-500 hover:bg-orange-600 active:scale-95 text-white shadow-xl transition flex flex-col items-center justify-center gap-0.5 border-2 border-orange-300 cursor-pointer"
          >
            <span className="text-lg sm:text-xl font-black leading-tight tracking-tight">
              {isFinalMedicine
                ? `${timeSlot} 약 모두 먹었어요 🎉`
                : '이 약 먹었어요 🧡'}
            </span>
            <span className="text-xs sm:text-sm font-bold text-orange-100 tracking-wide flex items-center gap-1">
              {getSubGuideText()}
            </span>
          </button>
        </div>
      </div>

      {/* 3. 하단 시뮬레이터 수동 단계 & 데이터 모드 전환 버튼 바 (시연 편의) */}
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-2 flex items-center justify-between gap-1 text-xs">
        <div className="flex items-center gap-1">
          <span className="text-[10px] text-slate-400 font-bold mr-0.5 hidden xs:inline">모드:</span>
          <button
            type="button"
            onClick={() => toggleMode('queue')}
            className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
              activeMode === 'queue'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            3세트 큐
          </button>
          <button
            type="button"
            onClick={() => toggleMode('single')}
            className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
              activeMode === 'single'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            단일 1개
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[10px] text-slate-400 font-bold mr-0.5 hidden xs:inline">단계:</span>
          <button
            type="button"
            onClick={() => changeStep(0)}
            className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
              currentStep === 0
                ? 'bg-orange-500 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            정시
          </button>
          <button
            type="button"
            onClick={() => changeStep(1)}
            className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
              currentStep === 1
                ? 'bg-orange-500 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            1차
          </button>
          <button
            type="button"
            onClick={() => changeStep(2)}
            className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
              currentStep === 2
                ? 'bg-orange-500 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            2차
          </button>
        </div>
      </div>
    </div>
  );
};

export default MedicationAlarmModal;
