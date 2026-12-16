import React, { useState, useRef } from 'react';
import {
  ClinicAppointment,
  ClinicNoticeExtractData,
} from './types';
import { extractClinicNoticeFromImage } from './ClinicNotice_OCR/services/geminiNoticeService';
import { extractClinicNoticeFromAudio } from './ClinicNotice_STT/services/geminiAudioNoticeService';
import {
  NoticeLoadingStep,
  NoticeRegisterFormStep,
  NoticeCompleteStep,
} from './ClinicNotice_OCR/components';
import {
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  CalendarCheck,
  Mic,
  Square,
  Upload,
  Smartphone,
  ChevronRight,
  X,
  AlertTriangle,
} from 'lucide-react';

export interface ClinicNoticeViewProps {
  onComplete?: (savedAppointments: ClinicAppointment[]) => void;
  onCancel?: () => void;
}

type ClinicViewStep =
  | 'landing'
  | 'ocr_loading'
  | 'stt_loading'
  | 'register_form'
  | 'complete';

/**
 * 말로 하기 아이콘 (소리 내어 말하는 얼굴 실루엣)
 */
const SpeakingPersonIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* 사람 얼굴 및 목 실루엣 */}
    <path d="M4 19.5c0-2.5 1.5-4 4-4.5.8-.2 1.3-.8 1.5-1.6l.3-1.4c-.4-.4-.8-1.1-.8-2 0-.3.1-.6.2-.8-.6-.6-1-1.5-1-2.5 0-2.2 1.8-4 4-4s4 1.8 4 4c0 1.2-.5 2.2-1.3 2.9.2.7.1 1.4-.2 1.9l.3 1.4c.2.8.7 1.4 1.5 1.6 2.5.5 4 2 4 4.5" />
    {/* 입에서 나오는 음파 */}
    <path d="M18.5 9.5c.8.8 1.2 1.8 1.2 2.5s-.4 1.7-1.2 2.5" />
    <path d="M21 7.5c1.4 1.4 2 3.1 2 4.5s-.6 3.1-2 4.5" />
  </svg>
);

export const ClinicNoticeView: React.FC<ClinicNoticeViewProps> = ({
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<ClinicViewStep>('landing');
  const [extractedData, setExtractedData] = useState<ClinicNoticeExtractData | null>(null);
  const [savedAppointments, setSavedAppointments] = useState<ClinicAppointment[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);

  // 음성 녹음 관련 상태
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // 파일 인풋 refs
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const nativeMicInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);

  // 1. OCR 사진 선택 처리
  const handleImageFileSelected = async (file: File) => {
    setShowPhotoModal(false);
    setErrorMessage(null);
    setStep('ocr_loading');

    try {
      const result = await extractClinicNoticeFromImage(file);
      if (result.success && result.data) {
        setExtractedData(result.data);
        setStep('register_form');
      } else {
        setErrorMessage(
          result.errorMessage ||
            '안내문 사진을 읽지 못했어요. 사진이 흔들리지 않게 다시 찍어주시거나 직접 입력해 주세요.'
        );
        setExtractedData({
          hospitalName: '',
          departmentName: '',
          visitDate: new Date().toISOString().slice(0, 10),
          futureSchedules: [],
          departmentNotices: [],
        });
        setStep('landing');
      }
    } catch (err: any) {
      console.error('[ClinicNoticeView] OCR 파이프라인 에러:', err);
      setErrorMessage('안내문 사진을 읽는 중에 문제가 생겼어요. 다시 시도해 주세요.');
      setStep('landing');
    }
  };

  // 2. STT 음성 파일/녹음 처리
  const handleAudioSelected = async (fileOrBlob: File | Blob) => {
    setShowVoiceModal(false);
    setIsRecording(false);
    setErrorMessage(null);
    setStep('stt_loading');

    try {
      const result = await extractClinicNoticeFromAudio(fileOrBlob);
      if (result.success && result.data) {
        setExtractedData(result.data);
        setStep('register_form');
      } else {
        setErrorMessage(
          result.errorMessage ||
            '목소리를 명확하게 듣지 못했어요. 마이크에 조금 더 가까이 대고 다시 말씀해 주세요.'
        );
        setExtractedData({
          hospitalName: '',
          departmentName: '일반진료',
          visitDate: new Date().toISOString().slice(0, 10),
          futureSchedules: [],
          departmentNotices: [],
        });
        setStep('landing');
      }
    } catch (err: any) {
      console.error('[ClinicNoticeView] STT 분석 에러:', err);
      setErrorMessage('음성을 분석하는 중에 문제가 생겼어요. 다시 시도해 주세요.');
      setStep('landing');
    }
  };

  // 3. 브라우저 실시간 녹음 시작/정지 토글
  const handleToggleRecord = async () => {
    if (isRecording) {
      // 녹음 정지
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    } else {
      // 녹음 시작
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          if (nativeMicInputRef.current) nativeMicInputRef.current.click();
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        audioChunksRef.current = [];

        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const audioBlob = new Blob(audioChunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
          }
          if (audioBlob.size > 0) {
            handleAudioSelected(audioBlob);
          }
        };

        recorder.start();
        setIsRecording(true);
      } catch (err) {
        console.warn('[ClinicNoticeView] 인브라우저 마이크 실행 실패, 네이티브 녹음기로 전환:', err);
        if (nativeMicInputRef.current) nativeMicInputRef.current.click();
      }
    }
  };

  // 4. 직접 선택하기 (수동 폼 바로 진입)
  const handleDirectSelect = () => {
    setErrorMessage(null);
    setExtractedData({
      hospitalName: '',
      departmentName: '일반진료',
      visitDate: new Date().toISOString().slice(0, 10),
      futureSchedules: [
        {
          id: `sched_${Date.now()}_0`,
          date: new Date().toISOString().slice(0, 10),
          time: '10:00',
          content: '진료 예약',
        },
      ],
      departmentNotices: [],
    });
    setStep('register_form');
  };

  // 5. 완료 처리
  const handleFormSuccess = (appointments: ClinicAppointment[]) => {
    setSavedAppointments(appointments);
    setStep('complete');
  };

  // 6. 다시 등록
  const handleRetake = () => {
    setStep('landing');
  };

  const handleRegisterMore = () => {
    setExtractedData(null);
    setSavedAppointments([]);
    setStep('landing');
  };

  return (
    <div className="w-full min-h-full bg-slate-50 text-slate-800">
      {/* 히든 파일 인풋들 */}
      <input
        type="file"
        ref={cameraInputRef}
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageFileSelected(file);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        type="file"
        ref={galleryInputRef}
        accept="image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImageFileSelected(file);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        type="file"
        ref={nativeMicInputRef}
        accept="audio/*"
        capture
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleAudioSelected(file);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        type="file"
        ref={audioFileInputRef}
        accept="audio/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleAudioSelected(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 1. 병원 등록 메인 화면 (2번째 사진 와이어프레임 준수)          */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'landing' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto pb-12">
          {/* 에러 메시지 알림 */}
          {errorMessage && (
            <div className="bg-red-50 border-2 border-red-200 text-red-800 p-3.5 rounded-2xl flex items-start gap-2.5 shadow-sm animate-fade-in">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5 font-bold">
                <p>{errorMessage}</p>
              </div>
            </div>
          )}

          {/* 상단 헤더: ← 홈으로 | 병원 등록하기 */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-300">
            <button
              type="button"
              onClick={onCancel}
              className="flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-xl hover:bg-slate-200/70 text-slate-900 font-bold active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span className="text-base font-black">홈으로</span>
            </button>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 flex-1 text-center pr-12">
              병원 등록하기
            </h1>
          </div>

          {/* 1) 상단 전폭 카드: 사진으로 등록하기 (블루 라인 박스) */}
          <div
            onClick={() => setShowPhotoModal(true)}
            className="border-2 border-sky-400 bg-sky-50/20 hover:bg-sky-50/50 hover:border-sky-500 rounded-3xl p-6 sm:p-7 flex flex-col items-center justify-center gap-3 cursor-pointer shadow-xs active:scale-[0.99] transition group"
          >
            <div className="flex items-center justify-center gap-3 text-slate-900 group-hover:scale-105 transition-transform">
              <Camera className="w-11 h-11 stroke-[1.8]" />
              <ImageIcon className="w-11 h-11 stroke-[1.8]" />
            </div>
            <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              사진으로 등록하기
            </span>
          </div>

          {/* 2) 하단 2분할 카드: [말로 하기] (주황) & [직접 선택하기] (보라) */}
          <div className="grid grid-cols-2 gap-3.5">
            {/* 말로 하기 카드 */}
            <div
              onClick={() => setShowVoiceModal(true)}
              className="border-2 border-amber-500 bg-amber-50/20 hover:bg-amber-50/50 hover:border-amber-600 rounded-3xl p-5 flex flex-col items-center justify-center gap-2.5 cursor-pointer shadow-xs active:scale-[0.98] transition group"
            >
              <div className="text-amber-600 group-hover:scale-105 transition-transform">
                <SpeakingPersonIcon className="w-10 h-10" />
              </div>
              <span className="text-lg sm:text-xl font-black text-slate-900">
                말로 하기
              </span>
            </div>

            {/* 직접 선택하기 카드 */}
            <div
              onClick={handleDirectSelect}
              className="border-2 border-purple-400 bg-purple-50/20 hover:bg-purple-50/50 hover:border-purple-500 rounded-3xl p-5 flex flex-col items-center justify-center gap-2.5 cursor-pointer shadow-xs active:scale-[0.98] transition group"
            >
              <div className="text-purple-600 group-hover:scale-105 transition-transform">
                <CalendarCheck className="w-10 h-10 stroke-[2]" />
              </div>
              <span className="text-lg sm:text-xl font-black text-slate-900">
                직접 선택하기
              </span>
            </div>
          </div>

          {/* 음성 등록 방식 선택 및 녹음 모달 */}
          {showVoiceModal && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl animate-slide-up">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Mic className="w-5 h-5 text-amber-500" />
                    말로 병원 일정 등록
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      if (isRecording && mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                        mediaRecorderRef.current.stop();
                      }
                      setIsRecording(false);
                      setShowVoiceModal(false);
                    }}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4 pt-1">
                  <div className="space-y-1.5 text-left bg-amber-50/60 p-4 rounded-2xl border border-amber-200/70">
                    <h4 className="text-base font-black text-slate-900">
                      {isRecording ? '🎙️ 지금 말씀해 주세요!' : '듣고 있어요! 말씀해 주세요'}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                      (예시: &quot;내일 아침 아홉 시에 한국병원 내과 가야 돼&quot;라고 말씀해 보세요)
                    </p>
                  </div>

                  {/* 메인 음성 녹음 제어 버튼 */}
                  <div className="pt-1 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={handleToggleRecord}
                      className={`w-full py-4 px-5 rounded-2xl font-black text-base flex items-center justify-center gap-3 shadow-touch transition active:scale-[0.98] cursor-pointer ${
                        isRecording
                          ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                          : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <Square className="w-5 h-5 fill-white" />
                          <span>말씀 다 하셨으면 여기를 눌러주세요</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-6 h-6 stroke-[2.5]" />
                          <span>누르고 편안하게 말씀해 보세요</span>
                        </>
                      )}
                    </button>

                    {/* 녹음 보조 옵션 (스마트폰 네이티브 녹음기 & 파일 올리기) */}
                    <div className="flex items-center gap-2 w-full pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowVoiceModal(false);
                          nativeMicInputRef.current?.click();
                        }}
                        className="flex-1 py-2.5 px-3 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4 text-slate-500" />
                        <span>스마트폰 녹음기</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowVoiceModal(false);
                          audioFileInputRef.current?.click();
                        }}
                        className="flex-1 py-2.5 px-3 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-slate-500" />
                        <span>음성 파일 올리기</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 사진 등록 방식 선택 모달 */}
          {showPhotoModal && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl animate-slide-up">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Camera className="w-5 h-5 text-sky-500" />
                    병원 안내문 사진 등록
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowPhotoModal(false)}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPhotoModal(false);
                      cameraInputRef.current?.click();
                    }}
                    className="w-full bg-emerald-50 hover:bg-emerald-100/80 border-2 border-emerald-200 hover:border-emerald-400 p-4 rounded-2xl text-left flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <Camera className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-black text-slate-900">
                            카메라로 안내문 촬영
                          </span>
                          <span className="bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                            추천
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          병원에서 받은 안내문을 바로 촬영해요
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowPhotoModal(false);
                      galleryInputRef.current?.click();
                    }}
                    className="w-full bg-sky-50 hover:bg-sky-100/80 border-2 border-sky-200 hover:border-sky-400 p-4 rounded-2xl text-left flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-sky-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-base font-black text-slate-900">
                          앨범에서 안내문 사진 선택
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          휴대폰에 저장된 안내문 사진을 가져와요
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2. 로딩 화면 (OCR 또는 STT 분석 중)                            */}
      {/* ───────────────────────────────────────────────────────────── */}
      {(step === 'ocr_loading' || step === 'stt_loading') && (
        <NoticeLoadingStep />
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 3. 등록 폼 확인 및 편집 화면                                    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'register_form' && extractedData && (
        <NoticeRegisterFormStep
          initialData={extractedData}
          onSuccess={handleFormSuccess}
          onRetake={handleRetake}
        />
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 4. 등록 완료 화면                                              */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'complete' && (
        <NoticeCompleteStep
          appointments={savedAppointments}
          onComplete={(items) => {
            if (onComplete) {
              onComplete(items);
            } else if (onCancel) {
              onCancel();
            }
          }}
          onRegisterMore={handleRegisterMore}
        />
      )}
    </div>
  );
};

export default ClinicNoticeView;

