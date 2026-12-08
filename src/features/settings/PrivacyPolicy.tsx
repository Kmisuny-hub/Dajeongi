import React from 'react';
import { ShieldCheck, Lock, FileText } from 'lucide-react';

export const PrivacyPolicy: React.FC = () => {
  return (
    <div className="p-6 space-y-5 animate-fade-in text-xs text-slate-600 leading-relaxed">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-6 h-6 text-orange-600" />
        <h2 className="text-xl font-black text-slate-800">개인정보 및 건강정보 처리방침</h2>
      </div>

      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4 font-medium">
        <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-start gap-2 text-emerald-900">
          <Lock className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
          <span>
            다정이는 어르신의 처방전, 약봉투 사진, 병원 예약 일정을 의료 민감정보로 엄격하게 분리하여 보호합니다.
          </span>
        </div>

        <div>
          <h4 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-1">
            <FileText className="w-4 h-4 text-orange-500" />
            1. 수집하는 개인정보 항목
          </h4>
          <p>
            • 기본 회원정보: 성함, 휴대폰 번호, 연령, 가족 관계<br />
            • 건강 및 복약정보: 복용 약 명칭, 병원 진료과목, 예약 일시, 처방전/약봉투 스캔 이미지<br />
            • 기기 연동정보: 6자리 초대코드, 단말기 배터리 잔량
          </p>
        </div>

        <div>
          <h4 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-1">
            <FileText className="w-4 h-4 text-orange-500" />
            2. 정보의 이용 목적
          </h4>
          <p>
            • 시니어 복약 정시 알림 및 음성 가이드 제공<br />
            • 자녀 보호자 대상 실시간 복약 여부 및 진료일 모니터링<br />
            • 긴급 SOS 상황 시 등록된 보호자 번호로의 빠른 통화 연결
          </p>
        </div>

        <div>
          <h4 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-1">
            <FileText className="w-4 h-4 text-orange-500" />
            3. 보유 및 파기
          </h4>
          <p>
            회원 탈퇴 또는 가족 연동 해제 시 등록된 모든 의료 사진 및 일정 데이터는 즉시 영구 파기됩니다.
          </p>
        </div>
      </div>
    </div>
  );
};
