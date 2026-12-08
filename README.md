# 다정이 (Dajeongi) 🧡

> **어르신의 복약·병원 일정과 자녀의 안심을 이어주는 모바일 웹서비스**  
> 70대 이상 고령 사용자와 4060 자녀 보호자를 위한 원터치 건강 케어 플랫폼

---

## 👥 3인 협업 개발 역할 분담 및 브랜치 매핑

본 프로젝트는 3인의 개발자가 각자의 브랜치에서 독립적으로 개발하고 나중에 `main` 브랜치로 병합할 때 충돌(Conflict)이 발생하지 않도록 기능별 폴더 구조가 분리되어 있습니다.

| 개발자 | 역할 및 전담 기능 | 담당 디렉토리 | 작업 Git 브랜치 |
| :--- | :--- | :--- | :--- |
| **개발자 A** | **홈 대시보드 및 상세 페이지 전담**<br>• 시니어 홈 대시보드 (`SeniorDashboard.tsx`)<br>• 보호자 홈 대시보드 (`GuardianDashboard.tsx`)<br>• 약 상세 페이지 (`MedicineDetail.tsx`)<br>• 병원 진료 일정 상세 페이지 (`HospitalDetail.tsx`) | `src/features/dashboard/` | `feat/dev-a-dashboard` |
| **개발자 B** | **회원가입, 로그인 및 가족 연동 전담**<br>• 카카오 간편 로그인 & 빠른 로그인 (`Login.tsx`)<br>• 회원가입 및 프로필 설정 (`Signup.tsx`)<br>• 6자리 초대코드 및 1:N 기기 연동 (`Pairing.tsx`)<br>• 계정 및 가족 관리 (`AccountManagement.tsx`) | `src/features/auth/` | `feat/dev-b-auth` |
| **개발자 C** | **약 및 병원 일정 등록 (OCR/STT) 전담**<br>• 약 등록 (사진 OCR / 직접 입력) (`MedicineRegister.tsx`)<br>• 병원 일정 등록 (사진 OCR / 음성 STT / 직접 입력) (`HospitalRegister.tsx`)<br>• 문서 활자 카메라 스캐너 (`OcrScanner.tsx`)<br>• 마이크 음성인식 말로 등록 (`VoiceInputStt.tsx`) | `src/features/register/` | `feat/dev-c-register` |
| **공통 영역** | **설정 및 기본 보조 페이지**<br>• 글자 크기, 알림 소리/진동 설정 (`Settings.tsx`)<br>• 이용 가이드 (`UserGuide.tsx`), FAQ (`Faq.tsx`), 개인정보방침 (`PrivacyPolicy.tsx`) | `src/features/settings/`<br>`src/components/`<br>`src/store/` | `feat/common-settings`<br>*(3인 중 자율 분담 or 개발자 B 연계)* |

---

## 🚀 빠른 시작

```bash
# 1. 패키지 설치
npm install

# 2. 로컬 개발 서버 실행 (기본 포트: 3000)
npm run dev

# 3. 모바일 기기 접속 테스트
npm run dev -- --host

# 4. 프로덕션 빌드 검증
npm run build
```

자세한 Git 브랜치 및 Merge 가이드는 [COLLABORATION.md](file:///c:/Users/MISUN/OneDrive/Desktop/Dajeongi/COLLABORATION.md)를 참고해 주세요.
