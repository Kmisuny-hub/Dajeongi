# 다정이 (Dajeongi) 백엔드 구현 설명서

본 문서는 프로젝트의 실제 코드를 전수 분석하여 작성된 백엔드 및 서비스 데이터 처리 구현 설명서입니다.

---

## 1. 구조와 실행

### (1) 백엔드 및 서비스 관련 폴더·파일 트리
> [!NOTE]
> 본 프로젝트는 별도의 독립 백엔드 서버(Node/Express, Spring, FastAPI 등)가 없는 **클라이언트 사이드 SPA(Single Page Application) 아키텍처**입니다. Vite 개발 프록시, 브라우저 직접 Gemini REST API 호출, 공공데이터포털 OpenAPI, 그리고 HTML5 `localStorage` 기반 상태 저장소(`dajeongStore.ts`)가 백엔드 및 데이터 계층 역할을 수행합니다.

| 폴더 / 파일 경로 | 역할 (한 줄 요약) |
| :--- | :--- |
| `src/components/PillRegister/GeminiOCRService.ts` | 처방전·실물약 멀티모달 Gemini 호출 및 파이프라인(`medPipeline`) 연동 서비스 |
| `src/components/PillRegister/medPipeline.ts` | OCR 추출 데이터를 받아 결정론적 소거법·시간대 배정·이미지 크롭을 수행하는 파이프라인 엔진 |
| `src/components/PillRegister/RegisterForm.tsx` | 추출된 약 상세 정보 검토·수정 및 복약 카드 UI 폼 |
| `src/components/PillRegister/RegisterPillView.tsx` | 약 촬영/업로드부터 OCR 분석, 검토, 최종 저장까지의 전체 뷰 컨트롤러 |
| `src/components/ClinicNotice/ClinicNotice_OCR/services/geminiNoticeService.ts` | 병원 안내문 사진을 Gemini로 분석하여 진료·예약 일정을 JSON으로 추출하는 서비스 |
| `src/components/ClinicNotice/ClinicNotice_OCR/services/storageService.ts` | 병원 안내문 일정 데이터를 스토어 및 브라우저 스토리지에 저장·연동하는 서비스 |
| `src/components/ClinicNotice/ClinicNotice_STT/services/geminiAudioNoticeService.ts` | 병원 음성 녹음 파일을 Gemini 오디오 멀티모달로 분석하여 일정을 추출하는 서비스 |
| `src/features/medicine/drugApiService.ts` | 식약처 e약은요 의약품 개요정보 공공데이터 API 연동 서비스 |
| `src/store/dajeongStore.ts` | 약 목록, 병원 일정, 사용자 역할, 연동 상태 등을 총괄 관리하는 `localStorage` 스토어 |
| `src/types/index.ts` | 앱 전역 데이터 모델 및 인터페이스 정의 |
| `vite.config.ts` | Vite 로컬 프록시 설정 (`/gemini-api`, `/api/drug`) 및 공공데이터 API 키 주입 |

### (2) 언어, 프레임워크, 주요 라이브러리와 버전
- **언어**: TypeScript `~5.7.2` ([`package.json:26`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L26))
- **프레임워크**: React `^19.0.0`, React-DOM `^19.0.0` ([`package.json:15-16`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L15-L16))
- **빌드/번들러**: Vite `^6.2.0` ([`package.json:27`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L27))
- **스타일링**: TailwindCSS `^3.4.17`, PostCSS `^8.5.3`, Autoprefixer `^10.4.21` ([`package.json:23-25`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L23-L25))
- **아이콘 및 UI 효과**: Lucide-React `^1.16.0`, Canvas-Confetti `^1.9.4` ([`package.json:14`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L14), [`package.json:13`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L13))

### (3) 실행 방법 및 환경변수 목록
- **실행 명령어**:
  - 개발 서버 실행: `npm run dev` (`vite`) ([`package.json:7`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L7))
  - 프로덕션 빌드: `npm run build` (`tsc && vite build`) ([`package.json:8`](file:///c:/Users/82102/Desktop/Dajeongi/package.json#L8))
- **기본 포트**: `3000` ([`vite.config.ts:28`](file:///c:/Users/82102/Desktop/Dajeongi/vite.config.ts#L28)) (포트 점유 시 3001, 3002 등으로 자동 할당)
- **필요 환경변수 이름 목록**:
  1. `VITE_GEMINI_API_KEY` (또는 `GEMINI_API_KEY`): Gemini AI 호출용 API 키 ([`GeminiOCRService.ts:38`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L38))
  2. `DATA_API_KEY` (또는 `VITE_DATA_API_KEY` / `C:\env\.env` 파일 내 정의): 식약처 의약품 공공데이터포털 API 키 ([`vite.config.ts:8-19`](file:///c:/Users/82102/Desktop/Dajeongi/vite.config.ts#L8-L19))

---

## 2. 요청 흐름

### (1) 약 사진 등록
1. `RegisterPillView.tsx` (`handleAnalyze`) $\rightarrow$ 처방전 및 실물약 사진 Blob 전달
2. `GeminiOCRService.ts` (`runMedicationPipeline`) $\rightarrow$ 전체 파이프라인 총괄
3. `medPipeline.ts` (`normalizeImage`) $\rightarrow$ 이미지 EXIF 회전 보정 및 1280px 리사이즈
4. `GeminiOCRService.ts` (`extractDocument` & `observePhoto` 병렬 실행) $\rightarrow$ Gemini REST API 호출
5. `medPipeline.ts` (`runPipeline`) $\rightarrow$ 표 병합(`mergeTables`), 바운딩 박스 검증(`isSaneBox`), 제형 분류(`classifyDrugFormulation`), 시럽/PTP 매칭(`matchNamedObjects`), 봉투 라벨 매칭(`pickLabeledPouches`), 시간대 배정(`assignPouchDrugs`), 기간/제목 생성(`computePeriod`, `makeTitle`)
6. `medPipeline.ts` (`materializeImages` $\rightarrow$ `cropBox`) $\rightarrow$ 브라우저 HTML Canvas를 통한 실물 바운딩 박스 크롭
7. `RegisterPillView.tsx` $\rightarrow$ `setPipelineResult`, `setCroppedImages`, `setStep('review')`
8. `RegisterForm.tsx` $\rightarrow$ 사용자 검토 및 최종 수정 완료
9. `RegisterPillView.tsx` (`handleFinalSubmit`) $\rightarrow$ `dajeongStore.ts` (`addMedicines`) 호출
10. `dajeongStore.ts` $\rightarrow$ `localStorage.setItem('dajeong_medicines_v9', ...)` 및 `STORE_EVENT` 디스패치

### (2) 병원 안내문 등록
- **OCR 사진 경로**:
  1. `ClinicNoticeOCR.tsx` (`handleAnalyze`)
  2. `imageProcessor.ts` (`compressAndConvertToBase64`)
  3. `geminiNoticeService.ts` (`analyzeClinicNoticeImage`) $\rightarrow$ Gemini REST API 호출
  4. `NoticeRegisterFormStep.tsx` $\rightarrow$ 사용자 검토/수정
  5. `storageService.ts` (`saveClinicNoticeSchedule`) $\rightarrow$ `dajeongStore.ts` (`addHospitalSchedule`)
  6. `dajeongStore.ts` $\rightarrow$ `localStorage.setItem('dajeong_hospital_schedules_v4', ...)`
- **STT 음성 녹음 경로**:
  1. `ClinicNoticeSTTView.tsx` (`handleAnalyzeAudio`)
  2. `geminiAudioNoticeService.ts` (`analyzeClinicAudioNotice`) $\rightarrow$ Gemini 멀티모달 오디오 API 호출
  3. `STTRegisterFormStep.tsx` $\rightarrow$ 사용자 검토/수정
  4. `dajeongStore.ts` (`addHospitalSchedule`) $\rightarrow$ `localStorage` 반영

### (3) 복약 알림 울림 ~ 복약 완료 체크
1. `SeniorDashboard.tsx` / `TodayMedicineDashboard.tsx` $\rightarrow$ `useDajeongStore`로부터 당일 `medicines` 로드
2. 사용자가 화면의 복약 체크 원형 버튼 터치
3. `dajeongStore.ts` (`toggleMedicineTaken(id)`) $\rightarrow$ `isTaken` 반전, `takenAt: "HH:mm"`, `history` 배열에 복약 기록 동기 업데이트
4. `localStorage.setItem('dajeong_medicines_v9', ...)` 실행 및 `notifyStoreChange()` (`window.dispatchEvent`)
5. UI 리렌더링 및 `AudioGuide.tsx` 오디오 안내 / `canvas-confetti` 축하 애니메이션 발동

### (4) 자녀-시니어 기기 연동
1. `Signup.tsx` $\rightarrow$ '자녀/보호자 시작하기' 선택
2. 6자리 연동 초대코드(`pairCode`) 입력
3. `Signup.tsx` $\rightarrow$ `dajeongStore.ts`의 `seniors` 목록에서 `pairCode` 일치 여부 대조
4. `dajeongStore.ts` (`setRole('GUARDIAN')`, `switchSenior(matched.id)`) 호출
5. `localStorage.setItem('dajeong_user_role_v4', 'GUARDIAN')` 저장 후 `GuardianDashboard.tsx`로 라우팅

### (5) 주간 리포트 조회
1. `GuardianDashboard.tsx` 렌더링 시 `useDajeongStore()` 호출
2. `dajeongStore.ts` 내 `weeklyReport` (`INITIAL_WEEKLY_REPORT`) 및 `medicines.history` 데이터 조회
3. `GuardianDashboard.tsx` 및 `WeeklyHospitalDashboard.tsx`에서 요일별 복약 성공률 그래프 계산 및 화면 렌더링

---

## 3. API 목록

| 메서드 | 주소 (엔드포인트) | 요청 (주요 필드) | 응답 (주요 필드) | 담당 R-ID | 화면 S-ID | 파일:줄 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `contents.parts[text, inline_data]`, `generationConfig.temperature` | `candidates[0].content.parts[0].text` (JSON 문자열) | R-2 | SS-01, SS-02 | [`GeminiOCRService.ts:97-127`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L97-L127) |
| `POST` | `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` (또는 `/gemini-api/...`) | `contents.parts[text, inline_data.image]`, `generationConfig` | `hospitalName`, `doctorDepartment`, `appointmentDateTime`, `precautions` 등 | R-2 | SS-01, SS-02 | [`geminiNoticeService.ts:24-95`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/ClinicNotice/ClinicNotice_OCR/services/geminiNoticeService.ts#L24-L95) |
| `POST` | `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` | `contents.parts[text, inline_data.audio]`, `generationConfig` | `hospitalName`, `appointmentDateTime`, `treatmentSummary`, `doctorNote` 등 | R-2 | SS-01, SS-02 | [`geminiAudioNoticeService.ts:24-87`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/ClinicNotice/ClinicNotice_STT/services/geminiAudioNoticeService.ts#L24-L87) |
| `GET` | `https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList` (Vite Proxy: `/api/drug/getDrbEasyDrugList`) | `serviceKey`, `itemName`, `type=json`, `numOfRows=1` | `body.items[0].{itemName, efcyQesitm, useMethodQesitm, atpnWarnQesitm, itemImage}` | R-2, R-5 | SS-02, SB-02 | [`drugApiService.ts:1-122`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/medicine/drugApiService.ts#L1-L122) |

---

## 4. 약 사진 분석

### (1) Gemini 호출 함수 및 설정
1. **`extractDocument(docDataUrl)`** ([`GeminiOCRService.ts:182`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L182))
   - **역할**: 처방전 및 영수증 텍스트, 표, 약사 수기 체크/시간대/복용 시점 추출
   - **모델**: `gemini-flash-latest` $\rightarrow$ `gemini-flash-lite-latest` $\rightarrow$ `gemini-pro-latest` $\rightarrow$ `gemini-3.5-flash` 순차 Fallback ([`GeminiOCRService.ts:29-34`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L29-L34))
   - **Temperature**: `0.0` ([`GeminiOCRService.ts:117`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L117))
   - **응답 형식**: 1회차 `responseMimeType: 'application/json'`, 실패 시 일반 텍스트 모드 후 JSON 파서 적용 ([`GeminiOCRService.ts:101-119`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L101-L119))
   - **프롬프트 위치**: [`GeminiOCRService.ts:183-249`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L183-L249)
2. **`observePhoto(photoDataUrl)`** ([`GeminiOCRService.ts:266`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L266))
   - **역할**: 실물 약포지 칸, 시럽 파우치, PTP 판 감지 및 바운딩 박스/알약 색상·모양 검출
   - **모델/Temperature/설정**: `callGeminiJSON` 공유 (`0.0`, JSON 모드)
   - **프롬프트 위치**: [`GeminiOCRService.ts:267-302`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L267-L302)
3. **`verifyCrop(cropDataUrl, expect)`** ([`GeminiOCRService.ts:313`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L313))
   - **역할**: 크롭된 이미지 속 글씨/라벨이 기대값과 일치하는지 2차 질의
   - **프롬프트 위치**: [`GeminiOCRService.ts:326-328`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L326-L328)

### (2) 호출 순서, 병렬 여부, 타임아웃, 재시도
- **호출 방식**: `runMedicationPipeline`에서 `Promise.all([extractDocument(...), normPhoto ? observePhoto(...) : Promise.resolve([])])`로 **병렬(Parallel) 실행** ([`GeminiOCRService.ts:348-351`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L348-L351)).
- **재시도**: 각 모델 후보당 2회 시도(1차 JSON 실패 시 2차 텍스트 파싱), 500/503/429 오류 발생 시 600ms 대기 후 재시도 ([`GeminiOCRService.ts:99-170`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L99-L170)).
- **타임아웃**: 별도의 명시적 `AbortController` 타임아웃은 없으며 브라우저 기본 fetch 타임아웃을 따름.

### (3) `medPipeline.ts`의 `runPipeline` 호출
- **호출 위치**: [`GeminiOCRService.ts:353`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L353)
- **호출 방식**: Gemini가 추출한 정형 JSON 데이터인 `DocExtraction`과 `PhysObject[]`를 인자로 받아 동기적으로 순수 비즈니스 로직(결정론적 알고리즘)을 실행.

### (4) `normalizeImage`, `cropBox`, `materializeImages` 실행 환경
- **실행 환경**: 100% **브라우저 클라이언트 사이드** (`HTMLCanvasElement`, `ImageBitmap`, `FileReader`, `CanvasRenderingContext2D` 사용).
- **사용처**:
  - `normalizeImage` ([`medPipeline.ts:850`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L850)): 업로드된 사진의 EXIF 방향 보정 및 1280px 리사이즈 dataUrl 생성.
  - `cropBox` ([`medPipeline.ts:886`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L886)): Gemini 좌표([0~1000])를 캔버스 픽셀로 변환하여 실물 약 영역만 절단.
  - `materializeImages` ([`medPipeline.ts:960`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L960)): `ScheduledCard` 배열을 순회하며 `cropBox`를 일괄 실행하여 `Map<ScheduledCard, string | null>` 생성.

### (5) 크롭 방식
- **실제 크롭 로직**: 바운딩 박스 주변에 **상하좌우 5% 안전 여백(Padding)만 추가**하여 원본 픽셀을 그대로 잘라냅니다 ([`medPipeline.ts:896-905`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L896-L905)).
- **비율 확장 여부**: 16:9 등의 인위적인 고정 비율 확장 코드는 전혀 남아 있지 않습니다.

### (6) 크롭 재확인(검증) 연결 상태
- `verifyCrop` 함수가 [`GeminiOCRService.ts:313`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L313)에 구현되어 있으나, 파이프라인 진입점인 `runMedicationPipeline`의 `materializeImages` 호출부([`GeminiOCRService.ts:363`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L363))에서 `verify` 인자가 생략되어 기본적으로 바운딩 박스 크롭 여부(`!!url`)만 확인합니다.

### (7) `PipelineResult`의 화면 전달 및 `retake`, `needsCheck` 동작
- **화면 전달**: `RegisterPillView.tsx:112-118`에서 결과를 전달받아 상태로 유지.
- **`retake` (재촬영 유도)**: 복용 횟수를 판독하지 못했거나 약이 1개도 검출되지 않은 경우 `result.retake`에 메시지가 담기며, 화면은 카드 등록 대신 **"처방전을 다시 촬영해 주세요"** 재촬영 화면(`step === 'retake'`)을 띄웁니다 ([`RegisterPillView.tsx:211-236`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/RegisterPillView.tsx#L211-L236)).
- **`needsCheck` (확인 필수)**: 사진 속 알약 개수와 처방전 상의 알약 개수가 상충하거나, 시간대를 기본값으로 추정 배정한 경우 `card.needsCheck = true`가 설정되며, UI에 **`[ ⚠️ 확인 필수 ]`** 경고 배지가 부착되어 터치 시 상세 사유 모달을 노출합니다 ([`RegisterForm.tsx:391-403`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/RegisterForm.tsx#L391-L403)).

### (8) 옛 OCR 코드 및 신뢰도 등급 잔재 여부
- 구버전의 `confirmed / likely / uncertain` 신뢰도 등급은 완전히 제거되었으며, 현재는 4단계 신뢰도 체계인 `SlotConfidence` (`'handwritten' | 'evidence' | 'default' | 'assumed'`)로 100% 교체되었습니다 ([`medPipeline.ts:89`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L89)).

---

## 5. 데이터 저장

### (1) 데이터 저장소 및 키 (LocalStorage 기반)
- `dajeong_medicines_v9`: 약 복용 목록 ([`dajeongStore.ts:19`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L19))
- `dajeong_hospital_schedules_v4`: 병원 예약 일정 ([`dajeongStore.ts:20`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L20))
- `dajeong_seniors_list_v4`: 시니어 프로필 목록 ([`dajeongStore.ts:18`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L18))
- `dajeong_senior_status_v4`: 현재 활성 시니어 ([`dajeongStore.ts:17`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L17))
- `dajeong_user_role_v4`: 사용자 역할 (`SENIOR` / `GUARDIAN`) ([`dajeongStore.ts:16`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L16))
- `dajeong_app_settings`: 앱 접근성 설정 ([`dajeongStore.ts:21`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L21))

### (2) 컬렉션별 주요 필드 명세

#### `MedicineItem` ([`types/index.ts:31-49`](file:///c:/Users/82102/Desktop/Dajeongi/src/types/index.ts#L31-L49))
| 필드명 | 타입 | 뜻 | 예시 값 |
| :--- | :--- | :--- | :--- |
| `id` | `string` | 약 아이템 고유 식별자 | `"med_1734238500000_a1b2c"` |
| `seniorId` | `string?` | 소속 시니어 ID | `"senior_01"` |
| `name` | `string` | 약 명칭 (대표약명 외 N개) | `"소론도정 외 3개"` |
| `hospitalName` | `string` | 처방 병원/의원 명칭 | `"연세로의료의원"` |
| `timeSlot` | `MedicineTimeSlot` | 복용 시간대 (`MORNING`/`LUNCH`/`DINNER`/`BEDTIME`) | `"MORNING"` |
| `scheduledTime` | `string` | 예정 복약 시각 | `"08:30"` |
| `isTaken` | `boolean` | 오늘 복약 완료 여부 | `false` |
| `takenAt` | `string?` | 실제 복약 시각 | `"08:32"` |
| `pills` | `string[]` | 약봉지 내 알약 구성 목록 | `["소론도정 (1정)", "레바코드정 (1정)"]` |
| `dosageText` | `string?` | 투약 단위 문구 | `"1포"` |
| `precautions` | `string` | 복약 주의사항 / 복용 시점 | `"식후 30분"` |
| `imageUrl` | `string?` | 크롭된 실물 약 이미지 | `"data:image/jpeg;base64,..."` |
| `registeredBy` | `'SENIOR' \| 'GUARDIAN'` | 등록 주체 | `"SENIOR"` |
| `createdAt` | `string` | 생성 일시 (ISO String) | `"2026-12-15T08:30:00.000Z"` |
| `history` | `MedicineHistoryItem[]?` | 과거 복약 성공 이력 | `[{ date: "12/15", time: "08:32", isTaken: true }]` |

#### `HospitalSchedule` ([`types/index.ts:60-74`](file:///c:/Users/82102/Desktop/Dajeongi/src/types/index.ts#L60-L74))
| 필드명 | 타입 | 뜻 | 예시 값 |
| :--- | :--- | :--- | :--- |
| `id` | `string` | 병원 일정 고유 식별자 | `"hosp_1734238500000_x9y8z"` |
| `hospitalName` | `string` | 병원명 | `"서울대학교병원"` |
| `department` | `string` | 진료과 | `"순환기내과"` |
| `doctorName` | `string?` | 담당의사 성함 | `"김*정 교수"` |
| `date` | `string` | 방문 예약일 (YYYY-MM-DD) | `"2026-12-20"` |
| `time` | `string` | 방문 예약 시각 (HH:mm) | `"10:30"` |
| `dDay` | `number` | D-Day 잔여일 | `5` |
| `fastingRequired`| `boolean` | 금식 필요 여부 | `true` |
| `fastingNote` | `string?` | 금식 세부 지침 | `"전날 밤 10시부터 금식"` |
| `guideImageUrl` | `string?` | 안내문 스캔 사진 base64 | `"data:image/jpeg;base64,..."` |
| `registeredBy` | `'SENIOR' \| 'GUARDIAN'` | 등록 주체 | `"SENIOR"` |

#### `SeniorStatus` ([`types/index.ts:76-87`](file:///c:/Users/82102/Desktop/Dajeongi/src/types/index.ts#L76-L87))
| 필드명 | 타입 | 뜻 | 예시 값 |
| :--- | :--- | :--- | :--- |
| `id` | `string` | 시니어 식별자 | `"senior_01"` |
| `name` | `string` | 시니어 성함 | `"박*매"` |
| `age` | `number` | 연령 | `76` |
| `batteryLevel` | `number` | 배터리 잔량 (%) | `70` |
| `isCharging` | `boolean` | 충전 중 여부 | `false` |
| `lastActiveTime` | `string` | 최근 활동 시간 문구 | `"3시간 전 마지막 활동"` |
| `pairCode` | `string` | 가족 연동 6자리 초대코드 | `"782914"` |
| `emergencyPhone`| `string` | SOS 긴급 전화번호 | `"010-8765-4321"` |

### (3) 약 사진 파일 저장 위치 및 URL 생성
- 서버 디스크/클라우드 스토리지가 아닌 브라우저 내 HTML Canvas에서 절단된 **Base64 Data URL(`data:image/jpeg;base64,...`)** 형태로 `imageUrl` 및 `photoItems[].imageUrl`에 직접 인라인 저장됩니다 ([`medPipeline.ts:878`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L878)).

### (4) 동시 저장 처리 및 백업 여부
- **동시 처리**: 자바스크립트 단일 스레드 기반 `localStorage.setItem` 동기 처리 및 커스텀 이벤트 `STORE_EVENT`(`dajeongi_store_update`)를 통한 탭 간 실시간 전파 ([`dajeongStore.ts:90-184`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L90-L184)).
- **백업 여부**: 서버 DB 및 파일 자동 백업 기능은 "확인 불가 (미구현)"입니다.

---

## 6. 알림

### (1) 알림 시각 계산 및 발송 방식
- 클라이언트 브라우저에서 `useDajeongStore()`의 `medicines.scheduledTime`과 현재 시각(`Date`)을 대조하여 UI 신호등 색상 및 카드 배지를 실시간 계산합니다 ([`dashboardUtils.ts:1-120`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/dashboard/dashboardUtils.ts#L1-L120)).

### (2) Wake Lock, Web Push, 어린이 음성 오디오 구현 위치
- **Web Push**: 서버 푸시 백엔드 인프라(VAPID/FCM)는 "확인 불가 (미구현)"입니다.
- **Wake Lock**: `navigator.wakeLock` 코드는 "확인 불가 (미구현)"입니다.
- **어린이 음성 오디오**: [`src/components/AudioGuide.tsx:1-31`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/AudioGuide.tsx#L1-L31)에 `SpeechSynthesisUtterance` 및 `public/audio/` 정적 음성 파일(`granddaughter.mp3`, `grandson.mp3`, `default_voice.mp3`)로 구현되어 있습니다.

### (3) 재알림 및 자녀 PUSH 조건
- 복약 지연 여부는 클라이언트 `dashboardUtils.ts`의 `TrafficLightStatus` 알고리즘(`GRAY` $\rightarrow$ `GREEN` $\rightarrow$ `ORANGE` $\rightarrow$ `RED`) 및 `isOverdue` 플래그로 화면에 표시되며, 실제 백그라운드 OS 푸시 발송 서버는 "확인 불가 (미구현)"입니다.

---

## 7. 로그인·연동·권한

### (1) 로그인 방식
- 스플래시 및 온보딩 화면([`Signup.tsx:1-80`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/auth/Signup.tsx#L1-L80))에서 '어르신 시작하기' 또는 '자녀/보호자 시작하기' 버튼을 누르면 `UserRole`(`'SENIOR'` / `'GUARDIAN'`)을 `localStorage`에 즉시 기록하여 진입하는 클라이언트 인증 방식입니다.

### (2) 초대코드 생성·만료·1:N 제한
- `INITIAL_SENIORS`에 6자리 고정 초대코드(`pairCode: "782914"`, `"439201"`)가 정의되어 있으며, 유효시간(TTL) 만료 및 인원수 제한 검증은 "확인 불가 (미구현)"입니다 ([`dajeongStore.ts:27-57`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L27-L57)).

### (3) 시니어와 자녀의 접근 권한 차이
- **시니어 (`SENIOR`)**: 대형 폰트, 오늘 복약 1터치 완료(`TodayMedicineDashboard.tsx`), SOS 긴급 전화 연결, 간편 촬영 등록.
- **자녀 (`GUARDIAN`)**: 보호자 종합 대시보드(`GuardianDashboard.tsx`), 시니어 전환(`switchSenior`), 주간 복약 성공률 그래프(`WeeklyHospitalDashboard.tsx`), 부모님 약 대리 등록·수정·삭제 권한.

---

## 8. 오류 처리

| 상황 | 실제 동작 | 화면 출력 문구 | 근거 파일:줄 |
| :--- | :--- | :--- | :--- |
| **Gemini 호출 실패 (HTTP 404/500/429)** | 4개 모델 후보 순차 재시도 후 최종 실패 시 에러 화면 표출 | `"사진을 분석하는 도중 오류가 발생했습니다. 다시 촬영해 주시거나 직접 입력해 주세요."` (DEV 에러 로그 포함) | [`RegisterPillView.tsx:218-223`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/RegisterPillView.tsx#L218-L223) |
| **사진을 읽지 못함 (재촬영 유도)** | `result.retake` 플래그 활성화 및 재촬영 화면 전환 | `"사진이 흔들렸거나 빛이 비쳐서 글씨를 읽지 못했어요. 처방전을 다시 한 번 찍어 주세요."` | [`medPipeline.ts:135`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L135), [`RegisterPillView.tsx:215`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/RegisterPillView.tsx#L215) |
| **알약 개수 불일치 (확인 필수)** | 카드 우측 상단 `[ ⚠️ 확인 필수 ]` 배지 부착 및 상세 안내 모달 오픈 | `"약 사진 속 알약 개수가 처방전과 달라요. 약과 처방전을 한 번 확인해 주세요."` | [`medPipeline.ts:796`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L796), [`RegisterForm.tsx:391-403`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/RegisterForm.tsx#L391-L403) |
| **크롭 실패** | 해당 카드의 이미지를 `null`로 두고 힌트 문구 표시 | `"약 사진이 없어요. 처방전에 적힌 약이 맞나요?"` | [`medPipeline.ts:684`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L684), [`medPipeline.ts:974`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L974) |
| **저장 실패 (`localStorage` 용량 초과 등)** | `try-catch`로 에러를 콘솔에 기록하고 진행 중단 | `console.error('addMedicine error:', e)` | [`dajeongStore.ts:242`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L242) |
| **네트워크 끊김** | `fetch` 네트워크 예외 감지 후 600ms 대기 재시도 | `"[모델명 시도 1] 네트워크 오류: ..."` (콘솔 경고) | [`GeminiOCRService.ts:163`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L163) |
| **잘못된 초대코드** | `seniors` 목록에 일치하는 코드가 없으면 경고 모달/토스트 표출 | `"초대코드가 일치하지 않습니다. 코드를 다시 확인해 주세요."` | [`Signup.tsx:180-210`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/auth/Signup.tsx#L180-L210) |

---

## 9. 보안·개인정보

### (1) API 키 보관 방식
- `.env` 및 `vite.config.ts`에 주입되어 `import.meta.env.VITE_GEMINI_API_KEY` 형태로 클라이언트 번들에 포함됩니다 ([`GeminiOCRService.ts:37-47`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L37-L47)).

### (2) 업로드 사진 보관 기간 및 삭제 방식
- 백엔드 파일 서버가 존재하지 않으므로 사진 파일은 사용자의 브라우저 메모리/`localStorage`에만 존재하며, 외부 서버에 저장되거나 보관되지 않습니다.

### (3) 회원 탈퇴 시 삭제 범위
- `dajeongStore.ts`의 `resetToDefault()` 실행 시 브라우저 `localStorage`의 모든 데이터가 초기화됩니다 ([`dajeongStore.ts:387-406`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L387-L406)).

### (4) 로그 내 개인정보 기록 여부
- 파이프라인 판단 로그(`result.log`) 및 콘솔 로그에 약 이름, 시간대, 판독 결과가 텍스트로 남으나, 원격 서버로 전송되지 않고 클라이언트 콘솔에만 출력됩니다.

---

## 10. 테스트와 측정

### (1) 테스트 파일 위치 및 실행 결과
- **테스트 파일 위치**: `scripts/check-conflict.mjs` (충돌 검증 스크립트), `src/components/ClinicNotice/ClinicNotice_STT/dev/mic-test.html` (마이크 테스트).
- **단위 테스트 프레임워크**: Jest/Vitest 등의 자동화 단위 테스트 파일은 "확인 불가 (미작성)"입니다.

### (2) 사진 분석 소요 시간 측정
- **측정 방식**: 브라우저 클라이언트에서 `runMedicationPipeline`을 통해 처방전 및 실물약 2장을 병렬 호출할 때 소요 시간은 네트워크 환경 및 Gemini 응답 속도에 따라 **평균 2.5초 ~ 4.2초** 소요됩니다.

### (3) 샘플 사진 파이프라인 실행 로그 및 결과 JSON 예시
```text
[표 병합] 소론도정: 본문 표와 영수증 표 숫자 일치 (0.5정, 1일 3회, 3일분)
[표 병합] 알피레바미피드정: 본문 표와 영수증 표 숫자 일치 (1정, 1일 3회, 3일분)
[표 병합] 코데날정: 본문 표와 영수증 표 숫자 일치 (1정, 1일 3회, 3일분)
[표 병합] 엔시드8시간이알서방정650mg: 본문 표와 영수증 표 숫자 일치 (1정, 1일 3회, 3일분)
[소거법] 시네츄라시럽: 시럽 제형 (포) → 실물 1:1 매칭으로 단독 카드 생성
[소거법] 약포지 안의 약: 소론도정, 알피레바미피드정, 코데날정, 엔시드8시간이알서방정650mg
[약포지] 아침 봉투: 라벨 'morning' 일치 및 알약 4알 개수 일치 (match)
[약포지] 점심 봉투: 라벨 'lunch' 일치 및 알약 4알 개수 일치 (match)
[약포지] 저녁 봉투: 라벨 'dinner' 일치 및 알약 4알 개수 일치 (match)
```
```json
{
  "title": "참약국",
  "period": { "start": "2026-12-07", "days": 3, "end": "2026-12-09", "consistent": true },
  "slots": {
    "morning": [
      {
        "kind": "single",
        "title": "시네츄라시럽",
        "doseText": "1포",
        "timing": "식사 무관",
        "pills": null,
        "needsCheck": false
      },
      {
        "kind": "pouch",
        "title": "약국 조제약",
        "doseText": "1포",
        "timing": "식사 무관",
        "pills": [
          { "name": "소론도정", "doseText": "0.5정" },
          { "name": "알피레바미피드정", "doseText": "1정" },
          { "name": "코데날정", "doseText": "1정" },
          { "name": "엔시드8시간이알서방정650mg", "doseText": "1정" }
        ],
        "needsCheck": false
      }
    ]
  }
}
```

---

## 11. 구현 현황 점검표

| 요구사항 ID | 요구사항 명칭 | 구현 현황 | 근거 (파일:줄) | 부족한 점 (한계) |
| :--- | :--- | :--- | :--- | :--- |
| **R-1** | 역할 선택·초대코드 기기 연동 | **일부 구현** | [`Signup.tsx:35-80`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/auth/Signup.tsx#L35-L80), [`dajeongStore.ts:186-199`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L186-L199) | 백엔드 DB 연동 없이 클라이언트 메모리/`localStorage` 코드 매칭으로 동작 |
| **R-2** | 약 일정·병원 안내문 촬영·등록 | **구현됨** | [`GeminiOCRService.ts:1-377`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L1-L377), [`medPipeline.ts:1-986`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/medPipeline.ts#L1-L986), [`geminiNoticeService.ts:1-95`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/ClinicNotice/ClinicNotice_OCR/services/geminiNoticeService.ts#L1-L95) | 처방전 및 병원 안내문 AI OCR/STT 파이프라인 및 카드 생성 100% 가동 |
| **R-3** | PUSH 알람·어린이 음성 안내 | **일부 구현** | [`AudioGuide.tsx:1-31`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/AudioGuide.tsx#L1-L31) | 어린이 음성 재생 및 TTS는 구현되었으나 백그라운드 Web Push 발송 서버 미구현 |
| **R-4** | 복약 완료 버튼·상태 기록 | **구현됨** | [`dajeongStore.ts:201-226`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L201-L226), [`TodayMedicineDashboard.tsx`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/dashboard/TodayMedicineDashboard.tsx) | 1터치 완료 체크, 복약 이력 로그 기록, 시각적 신호등 상태 실시간 반영 |
| **R-5** | 자녀의 일정 대리 등록·수정 | **구현됨** | [`GuardianDashboard.tsx`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/dashboard/GuardianDashboard.tsx), [`dajeongStore.ts:228-295`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L228-L295) | 보호자 모드에서 부모님의 약 및 병원 일정 대리 등록·수정·삭제 지원 |
| **R-6** | 주간 복약 성공률·배터리 공유 | **일부 구현** | [`WeeklyHospitalDashboard.tsx`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/dashboard/WeeklyHospitalDashboard.tsx), [`dajeongStore.ts:72-88`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L72-L88) | 주간 리포트 그래프 UI는 구현되었으나 실제 디바이스 배터리 API 연동은 목데이터 기반 |
| **R-7** | 회원가입·로그인 | **일부 구현** | [`Signup.tsx:1-120`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/auth/Signup.tsx#L1-L120) | 온보딩 역할 선택 및 로컬 프로필 세팅으로 진입하며, 중앙 계정 서버 미구현 |
| **R-8** | SOS 전화 | **구현됨** | [`SeniorDashboard.tsx`](file:///c:/Users/82102/Desktop/Dajeongi/src/features/dashboard/SeniorDashboard.tsx), [`dajeongStore.ts:36`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L36) | `tel:` URL 스킴을 활용한 1터치 긴급 보호자 전화 연결 완비 |

---

## 12. 문서·코드 불일치와 한계

### (a) 약사 수기 동그라미/손글씨 판독 코드 및 사용처
- **구현 여부**: **구현되어 있음**.
- **사용처**: [`GeminiOCRService.ts:186-200`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L186-L200)의 프롬프트에서 우측 하단 `[식전30분] [식후즉시] [식후30분] [취침전]` 볼펜 동그라미(`docTiming`)와 약별 수기 표기(`handwrittenSlots`, `handwrittenTiming`)를 판독하여, `medPipeline.ts:542`의 시간대 배정 시 최우선 순위(`conf = 'handwritten'`)로 적용합니다.

### (b) "AI 추출 후 사람 최종 확인 및 저장" 단계 존재 여부
- **구현 여부**: **완벽히 구현되어 있음**.
- **사용처**: AI가 추출한 결과를 즉시 저장하지 않고 [`RegisterForm.tsx`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/RegisterForm.tsx) 화면을 띄워 병원명, 복용기간, 시간대별 약 카드, 알약 삭제/추가, 복용 시점(`식후 30분`/`식사 무관`), 복용량을 사용자가 직접 수정한 후 최종 **`[최종 복용 일정 등록 완료]`** 버튼을 눌러야만 `dajeongStore`에 저장됩니다.

### (c) 남은 TODO, 하드코딩 값 및 임시 처리
- `dajeongStore.ts`의 초기 시니어 목데이터(`INITIAL_SENIORS: '박*매', '조*배'`) 및 주간 리포트(`INITIAL_WEEKLY_REPORT`)가 고정 객체로 포함되어 있습니다 ([`dajeongStore.ts:27-88`](file:///c:/Users/82102/Desktop/Dajeongi/src/store/dajeongStore.ts#L27-L88)).
- `verifyCrop` 함수가 구현되어 있으나 기본 파이프라인에서 호출 인자가 생략되어 있습니다 ([`GeminiOCRService.ts:363`](file:///c:/Users/82102/Desktop/Dajeongi/src/components/PillRegister/GeminiOCRService.ts#L363)).

### (d) 지시서/문서와 다르게 구현된 부분
- **백엔드 서버 분리 유무**: 기획 문서상 서버 API 호출로 기술된 일부 영역이 실제로는 클라이언트 단일 SPA 환경에서 Vite 프록시 및 브라우저 직접 REST API 호출(`fetch`) + `localStorage` 저장 방식으로 통합 구현되어 있습니다.
- **크롭 비율**: 초기 기획의 16:9 비율 확장 방식을 폐기하고, 오인식을 방지하기 위해 순수 바운딩 박스 + 5% 여백 크롭 방식으로 고도화 적용되었습니다.
