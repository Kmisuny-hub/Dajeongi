import React, { useState, useRef, useEffect } from 'react';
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
  Images,
  CalendarCheck,
  AlertTriangle,
  ChevronRight,
  X,
  Check,
} from 'lucide-react';

export interface ClinicNoticeViewProps {
  onComplete?: (savedAppointments: ClinicAppointment[]) => void;
  onCancel?: () => void;
}

type ClinicViewStep =
  | 'landing'
  | 'photo_guide'
  | 'ocr_loading'
  | 'ocr_error'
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
  const [noticeFile, setNoticeFile] = useState<File | null>(null);
  const [noticePreview, setNoticePreview] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  // 파일 인풋 refs
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const retryInputRef = useRef<HTMLInputElement>(null);
  const currentUploadIdRef = useRef<number>(0);

  // 병원 상세 정보에서 '수정·삭제' 클릭 시 전달된 데이터 로드
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('dajeong_edit_hospital_appointment');
      if (raw) {
        sessionStorage.removeItem('dajeong_edit_hospital_appointment');
        const item = JSON.parse(raw);
        if (item && item.date) {
          setExtractedData({
            isEditMode: true,
            editScheduleId: item.id,
            hospitalName: item.hospitalName || '',
            departmentName: item.department || '',
            visitDate: '',
            futureSchedules: [
              {
                id: item.id,
                date: item.date,
                time: item.time || '',
                content: item.memo || item.fastingNote || '',
                memo: item.memo || item.fastingNote || '',
                isManual: true,
              },
            ],
            departmentNotices: [],
            isManual: true,
            source: 'direct',
          } as any);
          setStep('register_form');
        }
      }
    } catch (e) {
      console.error('[ClinicNoticeView] 수정 모드 로드 실패:', e);
    }
  }, []);

  // 1. OCR 사진 선택 처리 (20초 타임아웃 및 실패 화면 처리)
  const handleImageFileSelected = async (file: File) => {
    setErrorMessage(null);
    setStep('ocr_loading');
    const uploadId = Date.now();
    currentUploadIdRef.current = uploadId;

    try {
      const result = await extractClinicNoticeFromImage(file);
      // 타임아웃 이후 늦게 도착한 결과는 무시 (규칙 6-4)
      if (currentUploadIdRef.current !== uploadId) {
        return;
      }

      if (result.success && result.data) {
        setExtractedData(result.data);
        setStep('register_form');
      } else {
        setErrorMessage(
          result.errorMessage ||
            '네트워크가 불안정해요. 다시 한 번 사진을 찍어 주세요.'
        );
        setStep('ocr_error');
      }
    } catch (err: any) {
      if (currentUploadIdRef.current !== uploadId) return;
      console.error('[ClinicNoticeView] OCR 파이프라인 에러:', err);
      setErrorMessage('네트워크가 불안정해요. 다시 한 번 사진을 찍어 주세요.');
      setStep('ocr_error');
    }
  };

  // 2. 직접 입력하기 (수동 폼 바로 진입 - 모든 필드 초기 빈값, 날짜 0개 시작)
  const handleDirectSelect = () => {
    setErrorMessage(null);
    setExtractedData({
      hospitalName: '',
      departmentName: '',
      visitDate: '',
      futureSchedules: [],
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
    setNoticeFile(null);
    setNoticePreview(null);
    setStep('landing');
  };

  const handleRegisterMore = () => {
    setNoticeFile(null);
    setNoticePreview(null);
    setExtractedData(null);
    setSavedAppointments([]);
    setStep('landing');
  };

  const handleFileChosen = (file: File) => {
    setNoticeFile(file);
    const previewUrl = URL.createObjectURL(file);
    setNoticePreview(previewUrl);
  };

  const handleStartAnalysis = () => {
    if (!noticeFile) return;
    handleImageFileSelected(noticeFile);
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
          if (file) handleFileChosen(file);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        type="file"
        ref={galleryInputRef}
        accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif,image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileChosen(file);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        type="file"
        ref={retryInputRef}
        accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif,image/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleFileChosen(file);
            handleImageFileSelected(file);
          }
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

          {/* 상단 헤더: ← 홈으로 | 병원 등록하기 (완전한 중앙 정렬) */}
          <div className="relative flex items-center justify-between pb-3 border-b border-slate-300">
            <button
              type="button"
              onClick={onCancel}
              className="relative z-10 flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-xl hover:bg-slate-200/70 text-slate-900 font-bold active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span className="text-base font-black">홈으로</span>
            </button>
            <h1 className="absolute left-1/2 -translate-x-1/2 text-lg sm:text-xl font-black text-slate-900 text-center pointer-events-none">
              병원 등록하기
            </h1>
            <div className="w-16" />
          </div>

          {/* 1) 상단 전폭 카드: 사진으로 등록하기 (이모티콘/아이콘 2개: 카메라 + 앨범) */}
          <div
            onClick={() => setStep('photo_guide')}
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

          {/* 2) 하단 전폭 카드: 직접 선택하기 (이모티콘/아이콘 1개: 달력 체크 - 검정색) */}
          <div
            onClick={handleDirectSelect}
            className="border-2 border-purple-400 bg-purple-50/20 hover:bg-purple-50/50 hover:border-purple-500 rounded-3xl p-6 sm:p-7 flex flex-col items-center justify-center gap-3 cursor-pointer shadow-xs active:scale-[0.99] transition group"
          >
            <div className="text-slate-900 group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-11 h-11 stroke-[1.8]" />
            </div>
            <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              직접 입력하기
            </span>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 1-1. 찍기 전 사진 등록 화면 (헤더: 이전으로 / 사진 등록 ⓘ)   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'photo_guide' && (
        <div className="relative flex flex-col min-h-full pb-16 animate-fade-in max-w-lg mx-auto">
          {/* 상단 헤더: ← 이전으로 | 사진 등록 ⓘ */}
          <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-xs px-4 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('landing')}
              className="flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-xl hover:bg-slate-200/70 text-slate-900 font-bold active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span className="text-base font-black">이전으로</span>
            </button>

            <div className="flex items-center justify-center gap-1.5 flex-1 pr-14">
              <h1 className="text-lg sm:text-xl font-black text-slate-900">
                사진 등록
              </h1>
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 border-emerald-500 text-emerald-600 flex items-center justify-center text-xs font-black hover:bg-emerald-50 active:scale-90 transition cursor-pointer"
                title="사진 등록 가이드"
                aria-label="사진 등록 가이드 보기"
              >
                i
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* 병원 안내문 사진 예시 샘플 및 촬영/가져오기 버튼 카드 */}
            <section className="bg-white border-2 border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
              {/* 예시 사진 제목 (숫자 없이 '진료 후 안내문') */}
              <h3 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
                진료 후 안내문
              </h3>

              {/* 안내문 예시 사진 (검정 베젤 + 중앙 흰색 볼드 '예 시' 오버레이) */}
              <div className="relative rounded-2xl overflow-hidden border-2 border-slate-900 bg-slate-950 aspect-[4/3] flex items-center justify-center shadow-lg select-none">
                <img
                  src="/images/guide/hospital_guide.jpg"
                  alt="안내문 예시"
                  className="w-full h-full object-contain opacity-70"
                />
                <div className="absolute inset-2 border border-white/20 rounded-xl pointer-events-none" />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span
                    className="text-[63px] sm:text-[78px] font-extrabold text-white tracking-normal select-none"
                    style={{
                      fontFamily: "'NanumSquare', 'Pretendard', sans-serif",
                      fontWeight: 800,
                      textShadow: '0 2px 10px rgba(0, 0, 0, 0.8)',
                    }}
                  >
                    예 시
                  </span>
                </div>
              </div>

              {/* 촬영하기 / 사진 가져오기 2개 버튼 (원클릭 즉시 실행) */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                {/* 1. 📷 촬영하기 버튼 (즉시 카메라 실행) */}
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[58px] rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#14532D] font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition cursor-pointer"
                >
                  <Camera className="w-5 h-5 text-[#16A34A] stroke-[2.4]" />
                  <span>촬영하기</span>
                </button>

                {/* 2. 🖼️ 사진 가져오기 버튼 (즉시 앨범 실행) */}
                <button
                  type="button"
                  onClick={() => {
                    if (galleryInputRef.current) {
                      galleryInputRef.current.value = '';
                      galleryInputRef.current.click();
                    }
                  }}
                  className="min-h-[58px] rounded-2xl border-2 border-[#93C5FD] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition cursor-pointer"
                >
                  <Images className="w-5 h-5 text-[#2563EB] stroke-[2.4]" />
                  <span>사진 가져오기</span>
                </button>
              </div>

              {/* 등록된 사진 미리보기 영역 (사진 선택 완료 시 표출) */}
              {noticePreview && (
                <div className="pt-2 space-y-3">
                  <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center aspect-[16/9] shadow-inner">
                    <img
                      src={noticePreview}
                      alt="등록된 안내문 사진"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="bg-black/60 hover:bg-black/80 text-white text-[13px] font-bold px-2.5 py-1.5 rounded-xl backdrop-blur-xs transition active:scale-95 flex items-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>다시 촬영</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNoticeFile(null);
                          setNoticePreview(null);
                        }}
                        className="bg-rose-500/80 hover:bg-rose-600 text-white p-1.5 rounded-xl backdrop-blur-xs transition active:scale-95 cursor-pointer"
                        title="삭제"
                      >
                        <X className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>
                    <div className="absolute bottom-2.5 left-2.5 bg-emerald-500/90 text-white text-[12px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1 shadow-sm">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>등록 완료</span>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* 스크롤과 무관하게 하단 플로팅 등록 버튼 (약 등록 UI와 동일하게 배경 투명) */}
          <div className="sticky bottom-4 z-20 px-4 sm:px-5 mt-auto pointer-events-none animate-fade-in">
            {noticePreview ? (
              <button
                type="button"
                onClick={handleStartAnalysis}
                className="pointer-events-auto w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
              >
                <span>등록하러 가기</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="pointer-events-auto w-full py-4 bg-slate-300 text-slate-500 rounded-2xl font-black text-[18px] sm:text-[19px] flex items-center justify-center gap-2 cursor-not-allowed shadow-md"
              >
                <span>사진을 넣어주세요</span>
              </button>
            )}
          </div>

          {/* 사진 등록 가이드 팝업 모달 (초록색 ⓘ 버튼 클릭 시 표출) */}
          {showGuideModal && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
              <div className="w-full max-w-[360px] bg-white rounded-[28px] p-6 space-y-5 shadow-2xl animate-scale-up border border-slate-100">
                {/* 상단 헤더 */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-slate-900 font-black text-[19px]">
                    <span className="w-6 h-6 rounded-full border-2 border-emerald-500 text-emerald-600 flex items-center justify-center text-xs font-black">
                      i
                    </span>
                    <span>사진 등록 가이드</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGuideModal(false)}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 transition cursor-pointer"
                  >
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>

                {/* 본문 가이드 */}
                <div className="space-y-4 text-left">
                  <h3 className="text-[20px] font-black text-slate-900">
                    이렇게 등록해주세요!
                  </h3>

                  <div className="space-y-3.5">
                    <div className="space-y-0.5">
                      <h4 className="text-[17px] font-black text-slate-900">
                        ① 밝은 곳에서
                      </h4>
                      <p className="text-[15px] font-semibold text-slate-600 pl-4">
                        어두우면 글씨가 잘 안보여요
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <h4 className="text-[17px] font-black text-slate-900">
                        ② 전체가 보이도록
                      </h4>
                      <p className="text-[15px] font-semibold text-slate-600 pl-4">
                        잘린 부분 없이 화면에 쏙 담아주세요
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <h4 className="text-[17px] font-black text-slate-900">
                        ③ 바르게 펴놓고
                      </h4>
                      <p className="text-[15px] font-semibold text-slate-600 pl-4">
                        접힌 곳 없이 펼쳐서 위에서 찍어주세요
                      </p>
                    </div>
                  </div>
                </div>

                {/* 확인했어요 버튼 */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowGuideModal(false)}
                    className="w-full py-4 rounded-2xl bg-[#00B86B] hover:bg-[#009E5B] text-white font-black text-[18px] shadow-md active:scale-[0.98] transition cursor-pointer flex items-center justify-center"
                  >
                    확인했어요
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 사진 선택 방식 모달 / 바텀시트 */}
          {dropdownOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl animate-slide-up">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Camera className="w-5 h-5 text-amber-600" />
                    안내문 사진 등록 방법
                  </h3>
                  <button
                    type="button"
                    onClick={() => setDropdownOpen(false)}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 pt-1">
                  {/* 카메라로 직접 촬영 */}
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      cameraInputRef.current?.click();
                    }}
                    className="w-full bg-orange-50 hover:bg-orange-100/80 border-2 border-orange-200 hover:border-orange-400 p-4 rounded-2xl text-left flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-orange-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <Camera className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-base font-black text-slate-900">
                          카메라로 직접 촬영하기
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          카메라 앱을 열어 즉시 촬영합니다
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </button>

                  {/* 앨범에서 사진 선택 */}
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      galleryInputRef.current?.click();
                    }}
                    className="w-full bg-sky-50 hover:bg-sky-100/80 border-2 border-sky-200 hover:border-sky-400 p-4 rounded-2xl text-left flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-sky-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <Images className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-base font-black text-slate-900">
                          앨범에서 사진 가져오기
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          기기에 저장된 사진을 선택합니다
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
      {/* 2-1. OCR 에러/실패 화면 (흐린 사진, 안내문 아님, 네트워크 오류)    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'ocr_error' && (
        <div className="p-4 sm:p-5 space-y-5 animate-fade-in max-w-lg mx-auto pb-12 flex flex-col min-h-screen justify-between">
          <div className="space-y-4">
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

            {/* 안내문 인식 실패 / 429 안내 카드 */}
            <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-sm mt-4">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto text-3xl ${
                errorMessage?.includes('429')
                  ? 'bg-purple-50 border-2 border-purple-200 text-purple-600'
                  : 'bg-amber-50 border-2 border-amber-200 text-amber-600'
              }`}>
                {errorMessage?.includes('429') ? '⚡' : '⚠️'}
              </div>

              <div className="space-y-2">
                {errorMessage?.includes('429') && (
                  <span className="inline-block text-xs font-black px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 mb-1">
                    AI 분석 서버 일시 지연 (429)
                  </span>
                )}
                <h3 className="text-[20px] sm:text-[22px] font-black text-slate-900 leading-snug whitespace-pre-line">
                  {errorMessage && errorMessage.includes('네트워크가 불안정해요')
                    ? `네트워크가 불안정해요.\n다시 한 번 사진을 찍어 주세요.`
                    : errorMessage || `네트워크가 불안정해요.\n다시 한 번 사진을 찍어 주세요.`}
                </h3>
                {errorMessage?.includes('429') && (
                  <p className="text-[15px] font-semibold text-slate-600 mt-2 leading-relaxed">
                    병원명과 예약 날짜를 직접 입력하시면 즉시 병원 일정에 등록돼요!
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 하단 액션 버튼 2개: [사진 다시 가져오기] [직접 입력하기] */}
          <div className="space-y-3 pt-4">
            <button
              type="button"
              onClick={() => retryInputRef.current?.click()}
              className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-lg shadow-emerald-600/25 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
            >
              <span>사진 다시 가져오기</span>
            </button>

            <button
              type="button"
              onClick={handleDirectSelect}
              className="w-full py-4 bg-white border-2 border-slate-300 hover:border-slate-400 text-slate-800 rounded-2xl font-black text-[18px] sm:text-[20px] shadow-sm flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
            >
              <span>직접 입력하기</span>
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 3. 등록 폼 확인 및 편집 화면                                    */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'register_form' && extractedData && (
        <NoticeRegisterFormStep
          initialData={extractedData}
          onSuccess={handleFormSuccess}
          onRetake={handleRetake}
          onBack={(extractedData as any)?.isEditMode ? () => (onComplete ? onComplete([]) : onCancel?.()) : handleRetake}
          onDelete={() => {
            if (onComplete) {
              onComplete([]);
            } else if (onCancel) {
              onCancel();
            }
          }}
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

