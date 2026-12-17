/**
 * =================================================================
 * [ClinicNotice_OCR] ClinicNoticeOCR.tsx
 * 병원 안내문 AI 추출 및 등록 단독 모듈 메인 뷰
 * =================================================================
 */

import React, { useState } from 'react';
import { ClinicAppointment, NoticeViewData } from '../types';
import { extractNoticePipeline } from '../services/geminiNoticeService';
import { NormalizedImageResult } from '../services/imageProcessor';
import { NoticeUploadStep } from './NoticeUploadStep';
import { NoticeLoadingStep } from './NoticeLoadingStep';
import { NoticeRegisterFormStep } from './NoticeRegisterFormStep';
import { NoticeNoApptStep } from './NoticeNoApptStep';
import { NoticeCompleteStep } from './NoticeCompleteStep';

export type OCRStep = 'UPLOAD' | 'LOADING' | 'FORM' | 'NO_APPOINTMENT' | 'COMPLETE';

export interface ClinicNoticeOCRProps {
  onComplete?: (savedAppointments: ClinicAppointment[]) => void;
  onManualInput?: () => void;
  onBack?: () => void;
  onGoCalendar?: () => void;
}

export const ClinicNoticeOCR: React.FC<ClinicNoticeOCRProps> = ({
  onComplete,
  onManualInput,
  onBack,
  onGoCalendar,
}) => {
  const [currentStep, setCurrentStep] = useState<OCRStep>('UPLOAD');
  const [extractedData, setExtractedData] = useState<NoticeViewData | null>(null);
  const [savedAppointments, setSavedAppointments] = useState<ClinicAppointment[]>([]);
  const [notNoticeError, setNotNoticeError] = useState<boolean>(false);

  // 1. 이미지 선택 및 AI 파이프라인 분석 시작
  const handleImageSelected = async (file: File, _normalized: NormalizedImageResult) => {
    setCurrentStep('LOADING');
    setNotNoticeError(false);

    try {
      const result = await extractNoticePipeline(file);

      // 안내문이 아니라고 판별된 경우
      if (result.viewData.is_hospital_notice === false) {
        setNotNoticeError(true);
        setCurrentStep('UPLOAD');
        return;
      }

      // 예약 일정이 없는 경우
      if (result.viewData.no_appointments || result.viewData.days.length === 0) {
        setExtractedData(result.viewData);
        setCurrentStep('NO_APPOINTMENT');
        return;
      }

      // 정상 추출 완료
      setExtractedData(result.viewData);
      setCurrentStep('FORM');
    } catch (err: any) {
      console.error('[ClinicNoticeOCR] 파이프라인 처리 실패:', err);
      alert(
        err?.message ||
          '안내문을 분석하는 중 문제가 발생했습니다. 직접 입력하시거나 다시 촬영해 주세요.'
      );
      setCurrentStep('UPLOAD');
    }
  };

  // 2. 재촬영
  const handleRetake = () => {
    setExtractedData(null);
    setNotNoticeError(false);
    setCurrentStep('UPLOAD');
  };

  // 3. 직접 선택하기 (직접 등록)
  const handleDirectInput = () => {
    if (onManualInput) {
      onManualInput();
      return;
    }
    // 빈 일정 데이터로 폼 바로 열기
    const today = new Date().toISOString().slice(0, 10);
    const emptyViewData: NoticeViewData = {
      is_hospital_notice: true,
      hospital_name: { value: '', check: true },
      department: { value: '', check: true },
      visit_date: { value: today, check: false },
      days: [
        {
          id: `day_${today}`,
          date: today,
          label: `${parseInt(today.slice(5, 7), 10)}월 ${parseInt(today.slice(8, 10), 10)}일`,
          full: `${today} 예약`,
          short: `${parseInt(today.slice(5, 7), 10)}월 ${parseInt(today.slice(8, 10), 10)}일`,
          date_estimated: false,
          appointments: [
            {
              id: `appt_${Date.now()}`,
              time: null,
              title: null,
              memo: null,
              check: { time: false, title: false },
              cautions: [],
              isManual: true,
            },
          ],
        },
      ],
      common_cautions: [],
      no_appointments: false,
    };
    setExtractedData(emptyViewData);
    setCurrentStep('FORM');
  };

  // 4. 등록 완료 처리
  const handleSuccess = (saved: ClinicAppointment[]) => {
    setSavedAppointments(saved);
    setCurrentStep('COMPLETE');
    if (onComplete) {
      onComplete(saved);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#F5F7FA]">
      {/* 1. 업로드 및 촬영 단계 */}
      {currentStep === 'UPLOAD' && (
        <>
          <NoticeUploadStep
            onImageSelected={handleImageSelected}
            onManualInput={handleDirectInput}
            onBack={onBack}
          />

          {/* 안내문이 아닐 때의 경고 모달 */}
          {notNoticeError && (
            <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-[28px] max-w-[390px] w-full overflow-hidden shadow-2xl flex flex-col p-6 text-center gap-4 animate-in fade-in">
                <div className="text-4xl">⚠️</div>
                <div className="text-[23px] font-extrabold text-[#1F2638] leading-tight">
                  진료 후 안내문이<br />아닌 것 같아요
                </div>
                <div className="text-[17px] text-[#475569] font-medium leading-relaxed">
                  병원에서 받으신 진료/예약 안내문 종이를 다시 찍어 주세요.
                </div>
                <div className="flex flex-col gap-2.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setNotNoticeError(false)}
                    className="min-h-[64px] rounded-[18px] bg-[#BF5512] text-white text-[20px] font-extrabold shadow-md active:bg-[#9C430B]"
                  >
                    다시 찍기
                  </button>
                  {onManualInput && (
                    <button
                      type="button"
                      onClick={onManualInput}
                      className="min-h-[54px] rounded-[18px] bg-white border-2 border-[#CBD5E1] text-[#475569] text-[17px] font-bold"
                    >
                      글자로 직접 입력하기
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 2. AI 분석 대기 단계 */}
      {currentStep === 'LOADING' && <NoticeLoadingStep />}

      {/* 3. 상세 검토 및 등록 단계 */}
      {currentStep === 'FORM' && extractedData && (
        <NoticeRegisterFormStep
          initialData={extractedData}
          onSuccess={handleSuccess}
          onRetake={handleRetake}
          onBack={() => setCurrentStep('UPLOAD')}
        />
      )}

      {/* 4. 예약 일정이 없는 경우 단계 */}
      {currentStep === 'NO_APPOINTMENT' && (
        <NoticeNoApptStep
          onManualInput={onManualInput || handleRetake}
          onRetake={handleRetake}
          onBack={() => setCurrentStep('UPLOAD')}
        />
      )}

      {/* 5. 최종 등록 완료 단계 */}
      {currentStep === 'COMPLETE' && (
        <NoticeCompleteStep
          appointments={savedAppointments}
          onFinish={onBack || handleRetake}
          onGoCalendar={onGoCalendar}
        />
      )}
    </div>
  );
};

export default ClinicNoticeOCR;
