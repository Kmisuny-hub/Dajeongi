import React, { useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { useHospitalForm } from './hooks/useHospitalForm';
import { StepProgressBar } from './ui/StepProgressBar';
import { Step1_SearchHospital } from './steps/Step1_SearchHospital';
import { Step2_SelectDateTime } from './steps/Step2_SelectDateTime';
import { Step3_DoctorAndMemo } from './steps/Step3_DoctorAndMemo';
import { Step4_Complete } from './steps/Step4_Complete';
import { MethodDirectInput } from './methods/MethodDirectInput';
import { MethodReceiptOCR } from './methods/MethodReceiptOCR';
import { MethodVoiceInput } from './methods/MethodVoiceInput';
import { HospitalFormData } from './types';

interface HospitalRegisterViewProps {
  onBack?: () => void;
  onFinish?: (data: HospitalFormData) => void;
}

export const HospitalRegisterView: React.FC<HospitalRegisterViewProps> = ({
  onBack,
  onFinish,
}) => {
  // 모드: 'select-method' (방식 선택 화면) 또는 'form' (입력 단계)
  const [viewMode, setViewMode] = useState<'select-method' | 'form'>('select-method');

  const {
    currentStep,
    setCurrentStep,
    formData,
    updateFormData,
    setMethod,
    goToNextStep,
    goToPrevStep,
    resetForm,
    submitForm,
  } = useHospitalForm((data) => {
    // 폼 제출 완료 시
    setCurrentStep(4);
    if (onFinish) onFinish(data);
  });

  const handleSelectMethod = (method: 'direct' | 'ocr' | 'voice') => {
    setMethod(method);
    setViewMode('form');
    setCurrentStep(1);
  };

  const handleHeaderBack = () => {
    if (viewMode === 'form') {
      if (currentStep > 1 && currentStep < 4) {
        goToPrevStep();
      } else {
        setViewMode('select-method');
      }
    } else if (onBack) {
      onBack();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto shadow-lg relative">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 py-3.5 flex items-center justify-between">
        <button
          type="button"
          onClick={handleHeaderBack}
          className="p-1.5 -ml-1.5 text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
          aria-label="뒤로가기"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-lg font-bold text-gray-900">
          {viewMode === 'select-method'
            ? '병원 일정 등록'
            : currentStep === 4
            ? '등록 완료'
            : '병원 일정 등록'}
        </h1>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="p-1.5 -mr-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <div className="w-6" />
        )}
      </header>

      {/* 단계 프로그레스 바 (폼 입력 모드일 때만 표시) */}
      {viewMode === 'form' && <StepProgressBar currentStep={currentStep} />}

      {/* 메인 컨텐츠 영역 */}
      <main className="flex-1 p-5 overflow-y-auto">
        {viewMode === 'select-method' ? (
          <div className="space-y-6 pt-2">
            <div>
              <h2 className="text-2xl font-extrabold text-gray-900">
                어떤 방식으로<br />병원을 등록할까요?
              </h2>
              <p className="text-sm text-gray-500 mt-2">
                편리한 방법을 선택하시면 빠르고 쉽게 도와드릴게요.
              </p>
            </div>

            <div className="space-y-3.5 pt-2">
              <MethodDirectInput onSelect={() => handleSelectMethod('direct')} />
              <MethodReceiptOCR onSelect={() => handleSelectMethod('ocr')} />
              <MethodVoiceInput onSelect={() => handleSelectMethod('voice')} />
            </div>
          </div>
        ) : (
          <div>
            {currentStep === 1 && (
              <Step1_SearchHospital
                formData={formData}
                updateFormData={updateFormData}
                onNext={goToNextStep}
              />
            )}

            {currentStep === 2 && (
              <Step2_SelectDateTime
                formData={formData}
                updateFormData={updateFormData}
                onNext={goToNextStep}
                onPrev={goToPrevStep}
              />
            )}

            {currentStep === 3 && (
              <Step3_DoctorAndMemo
                formData={formData}
                updateFormData={updateFormData}
                onSubmit={submitForm}
                onPrev={goToPrevStep}
              />
            )}

            {currentStep === 4 && (
              <Step4_Complete
                formData={formData}
                onGoHome={() => (onBack ? onBack() : resetForm())}
                onAddAnother={() => {
                  resetForm();
                  setViewMode('select-method');
                }}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default HospitalRegisterView;
