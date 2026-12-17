import React, { useState, useRef } from 'react';
import {
  ClinicAppointment,
  ClinicNoticeExtractData,
} from './types';
import { extractClinicNoticeFromImage } from './ClinicNotice_OCR/services/geminiNoticeService';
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



export const ClinicNoticeView: React.FC<ClinicNoticeViewProps> = ({
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<ClinicViewStep>('landing');
  const [extractedData, setExtractedData] = useState<ClinicNoticeExtractData | null>(null);
  const [savedAppointments, setSavedAppointments] = useState<ClinicAppointment[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  // 파일 인풋 refs
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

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

  // 2. 직접 선택하기 (수동 폼 바로 진입 - 모든 필드 초기 빈값)
  const handleDirectSelect = () => {
    setErrorMessage(null);
    setExtractedData({
      hospitalName: '',
      departmentName: '',
      visitDate: '',
      futureSchedules: [
        {
          id: `sched_${Date.now()}_0`,
          date: new Date().toISOString().slice(0, 10),
          time: null,
          content: null,
          isManual: true,
        },
      ],
      departmentNotices: [],
      isManual: true,
      source: 'direct',
    } as any);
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

          {/* 1) 상단 전폭 카드: 사진으로 등록하기 (이모티콘/아이콘 2개: 카메라 + 앨범) */}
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

          {/* 2) 하단 전폭 카드: 직접 선택하기 (이모티콘/아이콘 1개: 달력 체크) */}
          <div
            onClick={handleDirectSelect}
            className="border-2 border-purple-400 bg-purple-50/20 hover:bg-purple-50/50 hover:border-purple-500 rounded-3xl p-6 sm:p-7 flex flex-col items-center justify-center gap-3 cursor-pointer shadow-xs active:scale-[0.99] transition group"
          >
            <div className="text-purple-600 group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-11 h-11 stroke-[1.8]" />
            </div>
            <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              직접 선택하기
            </span>
          </div>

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

