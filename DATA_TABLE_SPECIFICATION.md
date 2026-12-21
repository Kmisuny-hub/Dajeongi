# 다정이 (Dajeongi) 데이터 테이블 정의서 (최종 수정본)

본 문서는 사용자의 요청 사항에 따라 **휴대폰 번호 + 생년월일 기반 로그인 ID 체계**, **보호자 성함/관계 분리**, **병원 일정 메모(`memo`) 단일 필드 통합**, **안심 활동 로그 연동 규격**을 반영하여 재정의한 데이터 테이블 정의서입니다.

---

## 1. 회원 및 가족 연동 테이블 (`dajeongi_users`)
> **설계 원칙**: 비밀번호 없이 **생년월일(8자리)**과 **휴대폰 번호**로 간편하게 로그인하는 서비스 정책에 따라, 회원의 Primary Key(`id`)는 **`[휴대폰번호(11자리)]_[생년월일(8자리)]`** 복합 고유키로 자동 생성됩니다.

| 필드명 (Field) | 타입 (Type) | 필수 여부 | 설명 및 규격 | 예시 값 (Example) |
| :--- | :--- | :---: | :--- | :--- |
| **`id`** | `string` | **PK** | **회원 고유 식별자**<br>규격: `{phone11자리}_{birthDate8자리}` | `"01087654321_19540101"` |
| `name` | `string` | 필수 | 회원 성함 (시니어 또는 보호자) | `"일할매"` |
| `phone` | `string` | 필수 | 휴대폰 번호 (하이픈 포함 13자리) | `"010-8765-4321"` |
| `birthDate` | `string` | 필수 | 생년월일 (YYYY-MM-DD 포맷) | `"1954-01-01"` |
| `calendarType` | `'SOLAR' \| 'LUNAR'` | 필수 | 양력 / 음력 구분 | `"SOLAR"` |
| `role` | `'SENIOR' \| 'GUARDIAN'` | 필수 | 사용자 모드/역할 (어르신 / 보호자) | `"SENIOR"` |
| `pairCode` | `string` | 선택 | 자녀 연동용 6자리 초대코드 | `"782914"` |
| **`guardianName`** | `string` | 선택 | **연결된 보호자 성함 (순수 성함만 저장)** | **`"김민수"`** |
| **`guardianRelation`**| `string` | 선택 | **보호자와의 가족 관계** | **`"아들"`** |
| `guardianPhone` | `string` | 선택 | 연결된 보호자 연락처 | `"010-9999-8888"` |
| `emergencyPhone`| `string` | 선택 | SOS 긴급 통화 번호 (1터치 전화 발신) | `"010-8765-4321"` |
| `batteryLevel` | `number` | 선택 | 시니어 단말기 배터리 잔량 (%) | `92` |
| `isCharging` | `boolean` | 선택 | 시니어 단말기 충전 중 여부 | `true` |
| `lastActiveTime` | `string` | 선택 | 최근 활동 시간 문구 | `"방금 전"` |
| `createdAt` | `string` | 필수 | 계정 생성 일시 (ISO-8601) | `"2026-12-01T09:00:00.000Z"` |

---

## 2. 복약관리 테이블 (`dajeongi_{userId}_medications`)
> **설계 원칙**: 사용자의 로그인 ID(`{phone}_{birthDate}`)를 기준으로 데이터 스토리지를 완벽히 격리하며, 개별 복약 카드 역시 해당 유저 ID를 접두어로 사용하는 고유 식별자를 갖습니다.

| 필드명 (Field) | 타입 (Type) | 필수 여부 | 설명 및 규격 | 예시 값 (Example) |
| :--- | :--- | :---: | :--- | :--- |
| **`id`** | `string` | **PK** | **약 아이템 고유 식별자**<br>규격: `med_{userId}_{순번}` | `"med_01087654321_19540101_01"` |
| **`userId`** | `string` | **FK** | **소속 시니어 ID (휴대폰번호_생년월일)** | **`"01087654321_19540101"`** |
| `seniorId` | `string` | 선택 | 하위 호환용 시니어 ID 필드 | `"01087654321_19540101"` |
| `name` | `string` | 필수 | 처방 약 명칭 (대표 약명 외 N개) | `"소론도정 외 5개"` |
| `hospitalName` | `string` | 필수 | 처방 병원/의원 명칭 | `"한국병원 내과"` |
| `timeSlot` | `'MORNING' \| 'LUNCH' \| 'DINNER' \| 'BEDTIME'` | 필수 | 복약 시간대 구분 | `"MORNING"` |
| `scheduledTime` | `string` | 필수 | 예정 복약 시각 (HH:mm) | `"08:30"` |
| `isTaken` | `boolean` | 필수 | 오늘 해당 약 복약 완료 여부 | `true` |
| `takenAt` | `string` | 선택 | 실제 복약 체크 시각 (HH:mm) | `"08:32"` |
| `pills` | `string[]` | 필수 | 약봉지 내 구성 알약 목록 | `["흰색 원형 알약 (소론도정 5mg)", "노란색 타원형 알약"]` |
| `dosageText` | `string` | 선택 | 1회 투약량 및 복약 타이밍 문구 | `"아침 식후 30분, 1포 복용"` |
| `precautions` | `string` | 선택 | 시니어 친화적 주의사항 / 복용법 | `"충분한 미온수와 함께 천천히 복용하세요."` |
| `imageUrl` | `string` | 선택 | 크롭된 실물 약/약포지 사진 Base64 Data URL | `"data:image/jpeg;base64,..."` |
| `registeredBy` | `'SENIOR' \| 'GUARDIAN'` | 필수 | 등록 주체 (어르신 직접 / 보호자 대리) | `"SENIOR"` |
| `createdAt` | `string` | 필수 | 처방약 등록 일시 (ISO-8601) | `"2026-12-21T08:30:00.000Z"` |
| `history` | `MedicineHistoryItem[]` | 선택 | 날짜별 복약 체크 이력 배열 | `[{ date: "12/21", time: "08:32", isTaken: true }]` |

---

## 3. 병원 일정 테이블 (`dajeongi_{userId}_hospitals`)
> **설계 원칙**: 기존에 분리되어 있던 `fastingRequired`(금식 여부), `fastingNote`(금식 지침), `memo`(메모) 3개 필드를 **`memo` 단일 필드로 완전 통합**하여, 검사 안내·금식 수칙·준비물을 한곳에서 직관적으로 관리합니다.

| 필드명 (Field) | 타입 (Type) | 필수 여부 | 설명 및 규격 | 예시 값 (Example) |
| :--- | :--- | :---: | :--- | :--- |
| **`id`** | `string` | **PK** | **병원 일정 고유 식별자**<br>규격: `hosp_{userId}_{순번}` | `"hosp_01087654321_19540101_01"` |
| **`userId`** | `string` | **FK** | **소속 시니어 ID (휴대폰번호_생년월일)** | **`"01087654321_19540101"`** |
| `seniorId` | `string` | 선택 | 하위 호환용 시니어 ID 필드 | `"01087654321_19540101"` |
| `hospitalName` | `string` | 필수 | 병원 및 클리닉 명칭 | `"한국병원"` |
| `department` | `string` | 필수 | 진료과목 | `"내과"` |
| `doctorName` | `string` | 선택 | 담당 의료진/교수 성함 | `"김진료 과장"` |
| `date` | `string` | 필수 | 진료 예약일 (YYYY-MM-DD 포맷) | `"2026-12-22"` |
| `time` | `string` | 필수 | 진료 예약 시각 (HH:mm 또는 오전/오후) | `"오전 10:00"` |
| `dDay` | `number` | 필수 | 방문일까지 남은 D-Day 잔여일수 | `1` |
| **`memo`** | `string` | 선택 | **통합 안내 메모 (금식 지침, 주의사항, 준비물 등 일체 통합)** | **`"진료 전 혈액검사 예정 (아침 식사 및 물 절대 금식 필수), 혈압약은 새벽 6시 전 소량의 물과 함께 복용 가능"`** |
| `location` | `string` | 선택 | 병원 내 진료실 위치 | `"본관 2층 소화기내과 4번 진료실"` |
| `guideImageUrl` | `string` | 선택 | 병원 안내문 스캔/촬영 사진 Base64 | `"data:image/jpeg;base64,..."` |
| `registeredBy` | `'SENIOR' \| 'GUARDIAN'` | 필수 | 등록 주체 (어르신 직접 / 보호자 대리) | `"GUARDIAN"` |

---

## 4. 안심 활동 로그 테이블 (`dajeongi_{userId}_logs`)
> **설계 원칙**: 회원의 로그인 ID(`{phone}_{birthDate}`)를 기준으로 시니어의 모든 복약 완복, 병원 예약, 안심콜 및 SOS 호출 로그를 기록하며, 홈 화면 신호등과 보호자 안심 리포트의 단일 진실 공급원(Single Source of Truth)으로 동작합니다.

| 필드명 (Field) | 타입 (Type) | 필수 여부 | 설명 및 규격 | 예시 값 (Example) |
| :--- | :--- | :---: | :--- | :--- |
| **`id`** | `string` | **PK** | **로그 고유 식별자**<br>규격: `log_{userId}_{timestamp}` | `"log_01087654321_19540101_20261221_083200"` |
| **`userId`** | `string` | **FK** | **소속 시니어 ID (휴대폰번호_생년월일)** | **`"01087654321_19540101"`** |
| `seniorId` | `string` | 필수 | 하위 호환용 시니어 ID 필드 | `"01087654321_19540101"` |
| `category` | `'MEDICINE' \| 'HOSPITAL' \| 'SYSTEM' \| 'CALL'` | 필수 | 활동 로그 대분류 | `"MEDICINE"` |
| `action` | `string` | 필수 | 상세 활동 유형 코드 (`TAKEN`, `CREATE`, `SOS` 등) | `"TAKEN"` |
| `message` | `string` | 필수 | 홈 화면 및 알림 피드에 노출되는 친근한 한 줄 메시지 | `"한국병원 내과 소론도정 외 5개 아침 복약 완료 🧡"` |
| `timestamp` | `string` | 필수 | 이벤트 발생 시각 (ISO-8601) | `"2026-12-21T08:32:15.000Z"` |
| `metadata` | `Record<string, any>` | 선택 | 부가 정보 (복약 슬롯, 병원명, D-Day 등) | `{"timeSlot": "MORNING", "takenAt": "08:32"}` |
