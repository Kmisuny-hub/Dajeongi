// =================================================================
// [C담당자 - Register] GeminiOCRService.ts
// medPipeline.ts 기반 멀티모달 Gemini OCR & 파이프라인 연동 서비스
// 100% 동적 파이프라인 (DocExtraction -> PhysObject[] -> runPipeline -> materializeImages)
// =================================================================

import {
  DocExtraction,
  PhysObject,
  PipelineResult,
  ScheduledCard,
  ImageRef,
  SLOT_KO,
  normalizeTiming,
  runPipeline,
  materializeImages,
  normalizeImage,
} from './medPipeline';

export * from './medPipeline';

export interface PipelineExecutionOutput {
  result: PipelineResult;
  images: Map<ScheduledCard, string | null> | null;
  rawDoc?: DocExtraction;
  rawObjects?: PhysObject[];
}

const CANDIDATE_CONFIGS = [
  { apiVersion: 'v1beta', model: 'gemini-3.5-flash' },
  { apiVersion: 'v1beta', model: 'gemini-3.5-flash-lite' },
  { apiVersion: 'v1beta', model: 'gemini-flash-latest' },
  { apiVersion: 'v1beta', model: 'gemini-pro-latest' },
];

function getApiKey(): string {
  const envObj = (import.meta as unknown as { env: Record<string, string> }).env || {};
  let apiKey = envObj.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY || '';

  // @ts-ignore
  if (!apiKey && typeof __GEMINI_API_KEY__ !== 'undefined' && __GEMINI_API_KEY__) {
    // @ts-ignore
    apiKey = __GEMINI_API_KEY__;
  }

  if (!apiKey || apiKey.trim() === '' || apiKey === 'YOUR_GEMINI_API_KEY') {
    const keyError = new Error('VITE_GEMINI_API_KEY가 비어있습니다. .env 환경설정을 확인해 주세요.');
    console.error('Gemini OCR Detailed Error:', keyError);
    throw keyError;
  }

  return apiKey.trim();
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: 'image/jpeg', base64: dataUrl };
}

function parseJsonSafely<T>(rawText: string): T {
  const trimmed = rawText.trim();
  // 1. ```json ... ``` 코드 블록 추출
  const mdMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (mdMatch) {
    try {
      return JSON.parse(mdMatch[1]) as T;
    } catch {
      // 계속 다음 시도로 진행
    }
  }
  // 2. { ... } 또는 [ ... ] 가장 바깥쪽 블록 추출
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
    } catch {
      // 계속
    }
  }
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    try {
      return JSON.parse(trimmed.slice(firstBracket, lastBracket + 1)) as T;
    } catch {
      // 계속
    }
  }
  return JSON.parse(trimmed.replace(/```json|```/g, '').trim()) as T;
}

async function callGeminiJSON<T>(prompt: string, dataUrl: string): Promise<T> {
  const apiKey = getApiKey();
  const { mimeType, base64 } = parseDataUrl(dataUrl);

  const errorLogs: string[] = [];

  for (const cfg of CANDIDATE_CONFIGS) {
    const endpoint = `https://generativelanguage.googleapis.com/${cfg.apiVersion}/models/${cfg.model}:generateContent?key=${apiKey}`;

    for (let attempt = 1; attempt <= 2; attempt++) {
      // 1회차: JSON 모드 강제, 2회차/오류 시: 일반 텍스트 모드로 생성 후 JSON 정규식 파싱 (500 에러 방지)
      const useJsonMime = attempt === 1;
      const body = {
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.0,
          ...(useJsonMime ? { responseMimeType: 'application/json' } : {}),
        },
      };

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          let errorDetails = '';
          try {
            const errJson = await response.json();
            errorDetails = errJson?.error?.message || JSON.stringify(errJson);
          } catch {
            errorDetails = await response.text().catch(() => response.statusText);
          }
          const logMsg = `[${cfg.model}(${cfg.apiVersion}) 시도 ${attempt}] HTTP ${response.status}: ${errorDetails}`;
          console.warn(`[GeminiOCRService] ${logMsg}`);
          errorLogs.push(logMsg);

          // 500, 503, 429 등 서버 오류 시 500ms 대기 후 재시도
          if (attempt === 1 && (response.status === 500 || response.status === 503 || response.status === 429)) {
            await new Promise(r => setTimeout(r, 600));
            continue;
          }
          break; // 404 등은 다음 모델로 즉시 전환
        }

        const data = await response.json();
        const rawJsonText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!rawJsonText) {
          throw new Error('Gemini 응답 텍스트가 비어있습니다.');
        }

        try {
          return parseJsonSafely<T>(rawJsonText);
        } catch (parseErr) {
          throw new Error(
            `Gemini 응답 JSON 구문 분석 실패: ${(parseErr as Error).message}\n[원본 텍스트]: ${rawJsonText}`
          );
        }
      } catch (networkErr: any) {
        const logMsg = `[${cfg.model}(${cfg.apiVersion}) 시도 ${attempt}] 네트워크 오류: ${networkErr?.message || networkErr}`;
        console.warn(`[GeminiOCRService] ${logMsg}`);
        errorLogs.push(logMsg);
        if (attempt === 1) {
          await new Promise(r => setTimeout(r, 600));
          continue;
        }
      }
    }
  }

  const finalErrorMessage = errorLogs.length > 0 ? errorLogs[0] : 'Gemini API 호출에 실패했습니다.';
  console.error('Gemini OCR HTTP Status Error:', errorLogs);
  throw new Error(`Gemini API 호출 오류: ${finalErrorMessage}`);
}

// ─────────────────────────────────────────────────────────────────
// 호출 A. 문서 추출 → DocExtraction
// ─────────────────────────────────────────────────────────────────
export async function extractDocument(docDataUrl: string): Promise<DocExtraction> {
  const prompt = `이 사진은 한국 약국에서 조제된 약 처방전 및 복약안내문(약제비 계산서·영수증 포함)입니다.
사진에 보이는 글자와 손글씨(펜 표시, 동그라미, 체크 등)를 정밀하게 분석하여 JSON으로 옮기세요. 추측하거나 없는 내용을 지어내지 마세요.

★ [핵심 1] 식전/식후 복약 시점 (docTiming) 판독 요령 (95% 이상 손글씨 표기됨):
처방전/영수증의 우측 하단 '복약안내/용법' 영역(예: "1일 N회 N일분", "아침 점심 저녁" 인쇄 바로 아래)을 반드시 확인하세요.
그 부근에 나열 인쇄된 4가지 보기:
[식전30분]  [식후즉시]  [식후30분]  [취침전]
이 중에서 약사가 볼펜/사인펜으로 '동그라미(원/타원)'를 친 단어를 정확히 판독하세요.
- [식후즉시]에 원형/타원형 동그라미가 둘러싸고 있으면 ➔ 반드시 "식후 즉시" (옆의 '식후30분' 글씨와 절대 혼동하지 마세요!)
- [식후30분]에 원형/타원형 동그라미가 둘러싸고 있으면 ➔ "식후 30분"
- [식전30분]에 원형/타원형 동그라미가 둘러싸고 있으면 ➔ "식전 30분"
- 동그라미나 체크 표시가 전혀 없으면 ➔ null
(※ 주의: 약 효능 설명란의 인쇄된 문장('식후 복용' 등)은 절대로 읽지 말고, 오직 우측 하단 보기 중 펜으로 동그라미 친 글자만 인식하세요.)

★ [핵심 2] 기타 필드 안내:
- hospitalName: 처방전을 발행한 '의료기관명'(예: ○○내과의원, ○○병원). 약국 이름(예: ○○약국)은 절대로 넣지 마세요. 없으면 null.
- dispenseDate, endDate: '조제일', '복약만료일'을 YYYY-MM-DD 형식으로. 없으면 null.
- docHandwrittenSlots: 문서 전체의 복용 시간대(아침, 점심, 저녁, 취침전)에 동그라미나 체크가 있으면 해당 시간대 목록 (morning, lunch, dinner, bedtime). 없으면 null.
- mainTable: 본문 약 목록 표의 각 줄을 위에서부터 순서대로.
- receiptTable: 영수증 쪽 약 표의 각 줄. 없으면 빈 배열.
- rawName: 인쇄된 약 이름 그대로. 이름이 …로 잘려 있으면 잘린 그대로.
- dose, freq, days: 표의 '투약량', '횟수', '일수' 열에 적힌 숫자.
- colorText: 약 설명에 적힌 색상 글씨(예: "하양", "황색"). 없으면 null.
- shapeFromImage: 약 사진에서 모양이 뚜렷할 때만 round / oblong / oval / other.
- handwrittenSlots: 특정 약 줄 옆에 약사가 별도로 적은 시간대. 없으면 null.
- handwrittenTiming: 특정 약 줄에 별도로 적힌 식전/식후 표기 ("식전 30분" | "식후 30분" | "식후 즉시" | null).
- prnMarked: 용법·횟수 칸에 '필요시', '통증시' 등이 표시되어 있으면 true, 아니면 false.
- nameBox, thumbnailBox: 약 이름 글씨 위치, 약 사진 위치 [ymin, xmin, ymax, xmax] (0~1000 정수).

[응답 JSON 스키마]
{
  "hospitalName": string | null,
  "dispenseDate": string | null,
  "endDate": string | null,
  "docTiming": "식전 30분" | "식후 30분" | "식후 즉시" | null,
  "docHandwrittenSlots": ("morning" | "lunch" | "dinner" | "bedtime")[] | null,
  "mainTable": [
    {
      "rawName": string,
      "dose": number | null,
      "freq": number | null,
      "days": number | null,
      "colorText": string | null,
      "shapeFromImage": "round" | "oblong" | "oval" | "other" | null,
      "handwrittenSlots": ("morning" | "lunch" | "dinner" | "bedtime")[] | null,
      "handwrittenTiming": "식전 30분" | "식후 30분" | "식후 즉시" | null,
      "prnMarked": boolean,
      "nameBox": [number, number, number, number] | null,
      "thumbnailBox": [number, number, number, number] | null
    }
  ],
  "receiptTable": [
    {
      "rawName": string,
      "dose": number | null,
      "freq": number | null,
      "days": number | null,
      "colorText": string | null,
      "shapeFromImage": "round" | "oblong" | "oval" | "other" | null,
      "handwrittenSlots": ("morning" | "lunch" | "dinner" | "bedtime")[] | null,
      "handwrittenTiming": "식전 30분" | "식후 30분" | "식후 즉시" | null,
      "prnMarked": boolean,
      "nameBox": [number, number, number, number] | null,
      "thumbnailBox": [number, number, number, number] | null
    }
  ]
}`;

  const res = await callGeminiJSON<DocExtraction>(prompt, docDataUrl);
  return {
    hospitalName: res.hospitalName || null,
    dispenseDate: res.dispenseDate || null,
    endDate: res.endDate || null,
    docTiming: normalizeTiming(res.docTiming),
    docHandwrittenSlots: Array.isArray(res.docHandwrittenSlots) ? res.docHandwrittenSlots : null,
    mainTable: Array.isArray(res.mainTable) ? res.mainTable : [],
    receiptTable: Array.isArray(res.receiptTable) ? res.receiptTable : [],
  };
}

// ─────────────────────────────────────────────────────────────────
// 호출 B. 실물 관찰 → PhysObject[]
// ─────────────────────────────────────────────────────────────────
export async function observePhoto(photoDataUrl: string): Promise<PhysObject[]> {
  const prompt = `이 사진에서 약과 관련된 물체를 하나씩 따로 찾으세요. 보이는 것만 적고, 알 수 없으면 null로 두세요.
물체 종류는 세 가지뿐입니다.
- pouch: 약포지(투명 약봉투) 한 칸. 여러 칸이 세로 또는 가로로 이어져 있으면 각 봉투 칸마다 하나씩 따로 분리하세요(전체 띠를 하나로 묶지 마세요).
- syrup: 물약 스틱 파우치(길쭉한 1회용 스틱 파우치, 예: 코데닝시럽 등) 또는 물약 병 하나.
- ptp: PTP 블리스터 알약 판 또는 약 이름이 적힌 종이곽 상자 하나.
그 밖의 물체는 무시하세요.

각 물체마다:
- id: 임의의 짧은 문자열 (예: "pouch_1", "syrup_1")
- type: 'pouch' | 'syrup' | 'ptp'
- box: 그 물체 하나만 정확히 감싸는 좌표 [ymin, xmin, ymax, xmax] (0~1000 정수). 옆 칸이나 주변 배경이 최소한으로 들어가게.
- label: pouch일 때, 그 봉투 칸 한가운데나 글씨 영역에 인쇄되거나 손으로 쓴 시간대 글씨. 아침=morning, 점심=lunch, 저녁=dinner, 취침전=bedtime. 인쇄된 번호(004, 002 등)나 시간대 글씨를 보고 판별. 모르면 null.
- nameText: syrup·ptp일 때 포장에 적힌 제품명 전체(예: "코데닝시럽", "코데닝", "20mL" 등). 없으면 null.
- pills: pouch일 때 그 칸 안에 들어있는 알약(정제, 캡슐) 조각을 하나씩 모두 찾으세요. 캡슐(투톤 색상), 작은 알약, 겹쳐 있는 알약도 꼼꼼히 세어주세요. 각각 color(white, yellow, orange, pink, red, brown, green, blue, purple, gray, black, transparent), shape(round, oblong, oval, other), isHalf(true/false).
- pillCountReliable: 알약들이 뚜렷하게 보여 개수를 셀 수 있으면 true, 심하게 가려지거나 겹쳐서 불확실하면 false.

[응답 JSON 스키마]:
{
  "objects": [
    {
      "id": string,
      "type": "pouch" | "syrup" | "ptp",
      "box": [number, number, number, number],
      "label": "morning" | "lunch" | "dinner" | "bedtime" | null,
      "nameText": string | null,
      "pills": [
        {
          "color": "white" | "yellow" | "orange" | "pink" | "red" | "brown" | "green" | "blue" | "purple" | "gray" | "black" | "transparent" | null,
          "shape": "round" | "oblong" | "oval" | "other" | null,
          "isHalf": boolean | null
        }
      ] | null,
      "pillCountReliable": boolean
    }
  ]
}`;

  const res = await callGeminiJSON<{ objects?: PhysObject[] } | PhysObject[]>(prompt, photoDataUrl);
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.objects)) return res.objects;
  return [];
}

// ─────────────────────────────────────────────────────────────────
// 호출 C. 크롭 재확인 → CropVerifier
// ─────────────────────────────────────────────────────────────────
export async function verifyCrop(cropDataUrl: string, expect: ImageRef['expect']): Promise<boolean> {
  try {
    let question = '';
    if (expect.kind === 'label') {
      question = `이 이미지 속 약봉투 한 칸에 적힌 시간대 글씨가 '${SLOT_KO[expect.slot]}'(${expect.slot})이고, 다른 시간대 글씨는 보이지 않나요?`;
    } else if (expect.kind === 'name') {
      question = `이 이미지 속 제품명이 '${expect.name}'과 같은 약인가요?`;
    } else if (expect.kind === 'pouch') {
      question = `이 이미지에는 약포지 한 칸만 담겨 있나요? 다른 칸의 글씨나 다른 물체가 보이면 아니오.`;
    } else {
      return true;
    }

    const prompt = `${question}
오직 다음 JSON 형식으로만 응답하세요:
{ "verified": true } 또는 { "verified": false }`;

    const res = await callGeminiJSON<{ verified?: boolean }>(prompt, cropDataUrl);
    return Boolean(res?.verified);
  } catch (err) {
    console.warn('[GeminiOCRService] verifyCrop 실패:', err);
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────
// 전체 통합 파이프라인 실행 함수
// ─────────────────────────────────────────────────────────────────
export async function runMedicationPipeline(
  prescriptionFile: Blob,
  pillsFile?: Blob | null
): Promise<PipelineExecutionOutput> {
  const normDoc = await normalizeImage(prescriptionFile);
  const normPhoto = pillsFile ? await normalizeImage(pillsFile) : null;

  const [doc, objects] = await Promise.all([
    extractDocument(normDoc.dataUrl),
    normPhoto ? observePhoto(normPhoto.dataUrl) : Promise.resolve([]),
  ]);

  const result = runPipeline(doc, objects);
  if (result.retake) {
    return {
      result,
      images: null,
      rawDoc: doc,
      rawObjects: objects,
    };
  }

  const images = await materializeImages(
    result,
    {
      photo: normPhoto ? normPhoto.dataUrl : normDoc.dataUrl,
      document: normDoc.dataUrl,
    }
  );

  return {
    result,
    images,
    rawDoc: doc,
    rawObjects: objects,
  };
}
