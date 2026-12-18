/**
 * 식품의약품안전처 공공데이터포털 의약품 종합 API 연동 서비스
 * 1. 식품의약품안전처_의약품개요정보(e약은요)
 *    - 엔드포인트: https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList
 *    - 프록시: /api/drug/getDrbEasyDrugList
 * 2. 식품의약품안전처_의약품 낱알식별 정보 (전문의약품 + 일반의약품 전수 데이터)
 *    - 엔드포인트: https://apis.data.go.kr/1471000/MdcinGrnIdntfcInfoService03/getMdcinGrnIdntfcInfoList03
 *    - 프록시: /api/drug-identification/getMdcinGrnIdntfcInfoList03
 * 3. 식품의약품안전처_의약품 성분별 1일 최대투여량 정보
 *    - 엔드포인트: https://apis.data.go.kr/1471000/DayMaxDosgQyByIngdService/getDayMaxDosgQyByIngdInq
 *    - 프록시: /api/drug-max-dosage/getDayMaxDosgQyByIngdInq
 */

export interface DrugItem {
  itemSeq: string;          // 품목기준코드 (고유 식별자)
  itemName: string;         // 제품명
  entpName: string;         // 업체명 (제약사)
  efcyQesitm?: string | null;      // 효능/효과
  useMethodQesitm?: string | null; // 사용법/복용법
  atpnWarnQesitm?: string | null;  // 복용 전 경고사항
  atpnQesitm?: string | null;      // 주의사항
  intrcQesitm?: string | null;     // 상호작용
  seQesitm?: string | null;        // 부작용
  depositMethodQesitm?: string | null; // 보관법
  itemImage?: string | null;       // 약품 외형 이미지 URL
  openDe?: string | null;
  updateDe?: string | null;
  // 낱알식별정보(MdcinGrnIdntfcInfoService03) 연동 필드
  etcOtcName?: string | null;      // 전문의약품 | 일반의약품
  className?: string | null;       // 분류명 (부신호르몬제, 해열.진통.소염제 등)
  chart?: string | null;           // 제형 성상 (흰색의 원형정제 등)
  drugShape?: string | null;       // 모양 (원형, 타원형 등)
  colorClass?: string | null;      // 색상 (하양, 노랑 등)
  formCodeName?: string | null;    // 제형코드명 (나정, 필름코팅정 등)
  printFront?: string | null;      // 전면 식별표기
  printBack?: string | null;       // 후면 식별표기
}

export interface DayMaxDosageInfo {
  ingredientCode?: string | null;
  ingredientNameKor: string;
  ingredientNameEng?: string | null;
  formName?: string | null;
  dosageRoute?: string | null;
  dayMaxDosage: string;
  dayMaxDosageUnit?: string | null;
}

// 공공데이터포털 승인 일반 인증키 (Encoding / Decoding 호환)
const FALLBACK_KEY = 'f91ea3a144ff254418bee01b33f1c121d40b93786be7c569108a18e5de9d68f3';

export const getServiceKey = (): string => {
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_DATA_API_KEY) {
    return (import.meta as any).env.VITE_DATA_API_KEY;
  }
  // @ts-ignore
  if (typeof __DATA_API_KEY__ !== 'undefined' && __DATA_API_KEY__) {
    // @ts-ignore
    return __DATA_API_KEY__;
  }
  return FALLBACK_KEY;
};

/**
 * 텍스트에서 불필요한 HTML 태그 및 줄바꿈 정리
 */
export const cleanText = (text?: string | null): string => {
  if (!text) return '';
  return text
    .replace(/<[^>]*>?/gm, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\r/g, '')
    .trim();
};

/**
 * 효능/효과의 첫 1~2 문장 추출 (카드에 읽기 쉽게 표출하기 위함)
 */
export const getBriefEffect = (efcy?: string | null): string => {
  const cleaned = cleanText(efcy);
  if (!cleaned) return '상세 복약 안내를 확인해주세요.';
  const sentences = cleaned.split(/\.\s+/);
  if (sentences.length <= 1) return cleaned;
  return `${sentences[0]}.`;
};

/**
 * 1. e약은요(개요정보) API 호출
 */
async function fetchEasyDrugList(
  query: string,
  numOfRows = 15
): Promise<{ items: DrugItem[]; totalCount: number }> {
  const serviceKey = getServiceKey();
  const encodedQuery = encodeURIComponent(query.trim());

  const proxyUrl = `/api/drug/getDrbEasyDrugList?serviceKey=${serviceKey}&itemName=${encodedQuery}&type=json&numOfRows=${numOfRows}&pageNo=1`;
  const directUrl = `https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList?serviceKey=${serviceKey}&itemName=${encodedQuery}&type=json&numOfRows=${numOfRows}&pageNo=1`;

  let responseData: any = null;
  try {
    const res = await fetch(proxyUrl);
    if (res.ok) {
      responseData = await res.json();
    } else {
      const directRes = await fetch(directUrl);
      if (directRes.ok) responseData = await directRes.json();
    }
  } catch {
    try {
      const directRes = await fetch(directUrl);
      if (directRes.ok) responseData = await directRes.json();
    } catch (e) {
      console.warn('[fetchEasyDrugList failed]', e);
    }
  }

  if (!responseData?.body?.items) {
    return { items: [], totalCount: 0 };
  }

  const raw = responseData.body.items;
  const items: DrugItem[] = Array.isArray(raw) ? raw : [raw];
  const totalCount = Number(responseData.body.totalCount) || items.length;
  return { items, totalCount };
}

/**
 * 2. 낱알식별정보(전문의약품 포함) API 호출
 */
async function fetchPillIdentificationList(
  query: string,
  numOfRows = 15
): Promise<{ items: any[]; totalCount: number }> {
  const serviceKey = getServiceKey();
  const encodedQuery = encodeURIComponent(query.trim());

  const proxyUrl = `/api/drug-identification/getMdcinGrnIdntfcInfoList03?serviceKey=${serviceKey}&item_name=${encodedQuery}&type=json&numOfRows=${numOfRows}&pageNo=1`;
  const directUrl = `https://apis.data.go.kr/1471000/MdcinGrnIdntfcInfoService03/getMdcinGrnIdntfcInfoList03?serviceKey=${serviceKey}&item_name=${encodedQuery}&type=json&numOfRows=${numOfRows}&pageNo=1`;

  let responseData: any = null;
  try {
    const res = await fetch(proxyUrl);
    if (res.ok) {
      responseData = await res.json();
    } else {
      const directRes = await fetch(directUrl);
      if (directRes.ok) responseData = await directRes.json();
    }
  } catch {
    try {
      const directRes = await fetch(directUrl);
      if (directRes.ok) responseData = await directRes.json();
    } catch (e) {
      console.warn('[fetchPillIdentificationList failed]', e);
    }
  }

  if (!responseData?.body?.items) {
    return { items: [], totalCount: 0 };
  }

  const raw = responseData.body.items;
  const items: any[] = Array.isArray(raw) ? raw : [raw];
  const totalCount = Number(responseData.body.totalCount) || items.length;
  return { items, totalCount };
}

/**
 * 의약품 통합 검색
 * - e약은요(상비약/개요) + 낱알식별(전문의약품 전수) 2가지 공공데이터를 동시 병합 조회
 */
export async function searchDrugsFromApi(
  query: string,
  numOfRows = 20
): Promise<{ items: DrugItem[]; totalCount: number }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { items: [], totalCount: 0 };
  }

  const [easyDrugRes, pillIdRes] = await Promise.allSettled([
    fetchEasyDrugList(trimmed, numOfRows),
    fetchPillIdentificationList(trimmed, numOfRows),
  ]);

  const drugMap = new Map<string, DrugItem>();

  // 1) e약은요 결과 매핑
  if (easyDrugRes.status === 'fulfilled' && easyDrugRes.value.items.length > 0) {
    easyDrugRes.value.items.forEach((item) => {
      if (item.itemSeq) {
        drugMap.set(String(item.itemSeq), { ...item });
      }
    });
  }

  // 2) 낱알식별정보 결과 병합 (전문의약품 추가 및 제형/식별/외형이미지 보강)
  if (pillIdRes.status === 'fulfilled' && pillIdRes.value.items.length > 0) {
    pillIdRes.value.items.forEach((pill: any) => {
      const seq = String(pill.ITEM_SEQ || '');
      if (!seq) return;

      const existing = drugMap.get(seq);
      if (existing) {
        // 기존 e약은요 데이터에 낱알식별 세부정보 보강
        if (!existing.itemImage && pill.ITEM_IMAGE) {
          existing.itemImage = pill.ITEM_IMAGE;
        }
        existing.etcOtcName = pill.ETC_OTC_NAME || existing.etcOtcName;
        existing.className = pill.CLASS_NAME || existing.className;
        existing.chart = pill.CHART || existing.chart;
        existing.drugShape = pill.DRUG_SHAPE || existing.drugShape;
        existing.colorClass = pill.COLOR_CLASS1 || existing.colorClass;
        existing.formCodeName = pill.FORM_CODE_NAME || existing.formCodeName;
        existing.printFront = pill.PRINT_FRONT || existing.printFront;
        existing.printBack = pill.PRINT_BACK || existing.printBack;
      } else {
        // e약은요에 없는 전문의약품(소론도정 등) 새로 등록
        const categoryDesc = pill.CLASS_NAME
          ? `[${pill.ETC_OTC_NAME || '전문의약품'}] ${pill.CLASS_NAME}${pill.CHART ? ` · ${pill.CHART}` : ''}`
          : `[${pill.ETC_OTC_NAME || '전문의약품'}] ${pill.CHART || '처방전 확인 필요'}`;

        drugMap.set(seq, {
          itemSeq: seq,
          itemName: pill.ITEM_NAME,
          entpName: pill.ENTP_NAME,
          itemImage: pill.ITEM_IMAGE || null,
          efcyQesitm: categoryDesc,
          useMethodQesitm: pill.CHART ? `성상: ${pill.CHART}` : null,
          etcOtcName: pill.ETC_OTC_NAME || '전문의약품',
          className: pill.CLASS_NAME,
          chart: pill.CHART,
          drugShape: pill.DRUG_SHAPE,
          colorClass: pill.COLOR_CLASS1,
          formCodeName: pill.FORM_CODE_NAME,
          printFront: pill.PRINT_FRONT,
          printBack: pill.PRINT_BACK,
        });
      }
    });
  }

  const items = Array.from(drugMap.values());
  const totalCount = items.length;

  return { items, totalCount };
}

/**
 * 약품명에서 성분명(괄호 안 텍스트) 자동 추출
 * 예: "타이레놀정500밀리그램(아세트아미노펜)" -> "아세트아미노펜"
 * 예: "소론도정(프레드니솔론)" -> "프레드니솔론"
 */
export function extractIngredientName(drugName: string): string | null {
  if (!drugName) return null;
  const match = drugName.match(/\(([^)]+)\)/);
  if (match && match[1]) {
    // 괄호 안에 함량이 포함되어 있는 경우 분리
    const cleaned = match[1].replace(/[\d.,\s]+(mg|g|ml|밀리그램|그램|마이크로그램)/gi, '').trim();
    return cleaned || match[1].trim();
  }
  return null;
}

/**
 * 3. 의약품 성분별 1일 최대투여량 정보 API 연동
 * @param ingredientName 성분명 한글 (예: '아세트아미노펜', '프레드니솔론')
 */
export async function fetchDayMaxDosageByIngredient(
  ingredientName: string
): Promise<DayMaxDosageInfo[]> {
  const trimmed = ingredientName.trim();
  if (!trimmed) return [];

  const serviceKey = getServiceKey();
  const encodedName = encodeURIComponent(trimmed);

  const proxyUrl = `/api/drug-max-dosage/getDayMaxDosgQyByIngdInq?serviceKey=${serviceKey}&DRUG_CPNT_KOR_NM=${encodedName}&type=json&numOfRows=10&pageNo=1`;
  const directUrl = `https://apis.data.go.kr/1471000/DayMaxDosgQyByIngdService/getDayMaxDosgQyByIngdInq?serviceKey=${serviceKey}&DRUG_CPNT_KOR_NM=${encodedName}&type=json&numOfRows=10&pageNo=1`;

  let responseData: any = null;
  try {
    const res = await fetch(proxyUrl);
    if (res.ok) {
      responseData = await res.json();
    } else {
      const directRes = await fetch(directUrl);
      if (directRes.ok) responseData = await directRes.json();
    }
  } catch {
    try {
      const directRes = await fetch(directUrl);
      if (directRes.ok) responseData = await directRes.json();
    } catch (e) {
      console.warn('[fetchDayMaxDosageByIngredient failed]', e);
    }
  }

  if (!responseData?.body?.items) {
    return [];
  }

  const raw = responseData.body.items;
  const items: any[] = Array.isArray(raw) ? raw : [raw];

  return items.map((it: any) => ({
    ingredientCode: it.CPNT_CD,
    ingredientNameKor: it.DRUG_CPNT_KOR_NM,
    ingredientNameEng: it.DRUG_CPNT_ENG_NM,
    formName: it.FOML_NM,
    dosageRoute: it.DOSAGE_ROUTE_CODE,
    dayMaxDosage: it.DAY_MAX_DOSG_QY ? String(parseFloat(it.DAY_MAX_DOSG_QY)) : '0',
    dayMaxDosageUnit: it.DAY_MAX_DOSG_QY_UNIT || '정',
  }));
}

/**
 * 특정 약의 1일 최대투여량 안전 기준 조회
 */
export async function fetchDayMaxDosageForDrug(
  drugName: string
): Promise<DayMaxDosageInfo | null> {
  const ingredient = extractIngredientName(drugName);
  const target = ingredient || drugName.replace(/(정|캡슐|연질캡슐|시럽|이알서방정).*$/, '').trim();
  if (!target) return null;

  const results = await fetchDayMaxDosageByIngredient(target);
  if (results.length === 0) return null;

  // 경구(먹는 약) 우선, 최대 투여량이 있는 항목 우선 반환
  const oralMatch = results.find(
    (r) => (r.dosageRoute?.includes('경구') || !r.dosageRoute) && parseFloat(r.dayMaxDosage) > 0
  );
  return oralMatch || results[0];
}
