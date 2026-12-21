import { useState } from 'react';
import { HospitalFormData, RegisterMethod, RegisterStep } from '../types';

const INITIAL_FORM_DATA: HospitalFormData = {
  method: 'direct',
  hospitalName: '',
  department: '',
  address: '',
  telephone: '',
  visitDate: new Date().toISOString().split('T')[0],
  visitTime: '10:00',
  isRoutine: false,
  alarmMinutesBefore: 60,
  doctorName: '',
  purpose: '',
  memo: '',
};

export const useHospitalForm = (onComplete?: (data: HospitalFormData) => void) => {
  const [currentStep, setCurrentStep] = useState<RegisterStep>(1);
  const [formData, setFormData] = useState<HospitalFormData>(INITIAL_FORM_DATA);

  const updateFormData = (fields: Partial<HospitalFormData>) => {
    setFormData((prev) => ({ ...prev, ...fields }));
  };

  const setMethod = (method: RegisterMethod) => {
    setFormData((prev) => ({ ...prev, method }));
  };

  const goToNextStep = () => {
    setCurrentStep((prev) => Math.min(prev + 1, 4) as RegisterStep);
  };

  const goToPrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1) as RegisterStep);
  };

  const resetForm = () => {
    setFormData(INITIAL_FORM_DATA);
    setCurrentStep(1);
  };

  const submitForm = () => {
    if (onComplete) {
      onComplete(formData);
    }
  };

  return {
    currentStep,
    setCurrentStep,
    formData,
    updateFormData,
    setMethod,
    goToNextStep,
    goToPrevStep,
    resetForm,
    submitForm,
  };
};
