/**
 * Lightweight Korean/English text handling for seed matching. No external model:
 * particle stripping, stop words, character bigrams and a small hand-written
 * concept lexicon (Serendipity's own, not GenRank data).
 */

const PARTICLES = [
  "에서는", "으로는", "이라는", "라는", "에게", "에서", "으로", "하고", "이랑", "까지", "부터", "처럼", "보다",
  "들을", "들이", "들은", "들의", "들과", "을", "를", "이", "가", "은", "는", "에", "로", "와", "과", "의", "도", "만", "랑", "들",
];
const VERB_ENDINGS = [
  "하고싶어", "싶어요", "싶어", "싶다", "하는", "하고", "하기", "해서", "해요", "한다", "했던", "할", "한", "하려는", "하려고", "되는", "만들고", "만들기", "위한", "위해",
];
const STOP = new Set([
  "나", "내", "저", "우리", "좋아하는", "좋아", "좋아해", "서비스", "사람", "요즘", "보기", "듣기", "하기", "읽기", "싶어", "싶다", "만들고", "만들다", "만들기", "만드는", "위한", "위해", "새로운", "새로", "형태", "형태의", "경험",
  "하고", "결합", "결합하고", "연결", "연결하고", "있는", "없는", "같은", "어떤", "무엇", "뭔가", "좀", "그리고", "또는", "것", "수",
  "the", "a", "an", "and", "or", "to", "of", "for", "with", "in", "on", "i", "want", "make", "build", "new", "my",
]);

/** Concept lexicon: user words -> words that tend to appear in category names. */
export const LEXICON: Record<string, string[]> = {
  공부: ["학습", "스터디", "독서실", "시험"],
  학생: ["학습", "공부", "스터디"],
  음악: ["아티스트", "악기"],
  노래: ["음악", "발라드"],
  인공지능: ["ai"],
  책: ["도서", "문학"],
  독서: ["도서", "문학"],
  소설: ["문학", "웹소설"],
  도서관: ["도서", "박물관"],
  만화: ["웹툰", "애니메이션"],
  애니: ["애니메이션"],
  영화: ["영화", "시네마"],
  드라마: ["드라마"],
  예능: ["예능", "리얼리티"],
  여행: ["관광", "국가", "섬", "도시"],
  바다: ["해변", "섬"],
  산: ["등산로", "국립공원"],
  산책: ["관광 명소", "국립공원"],
  운동: ["피트니스", "스포츠", "러닝"],
  달리기: ["러닝"],
  축구: ["구기", "스포츠"],
  야구: ["구기", "스포츠"],
  농구: ["구기", "스포츠"],
  수영: ["수상 스포츠"],
  자전거: ["사이클링"],
  요가: ["요가", "명상"],
  클라이밍: ["클라이밍"],
  요리: ["레시피", "조리도구"],
  맛집: ["한식당", "카페"],
  빵: ["베이커리", "베이킹"],
  디저트: ["베이커리", "초콜릿"],
  술: ["와인", "맥주", "위스키"],
  식물: ["식물", "원예", "꽃집"],
  꽃: ["꽃집", "원예"],
  미술관: ["박물관", "미술"],
  콘서트: ["엔터테인먼트 이벤트", "아티스트"],
  페스티벌: ["문화 이벤트", "엔터테인먼트 이벤트"],
  축제: ["문화 이벤트", "엔터테인먼트 이벤트"],
  온천: ["스파"],
  향초: ["향수"],
  문구: ["필기구", "노트"],
  차: ["차(티)"],
  운동화: ["신발", "러닝화"],
  피아노: ["악기", "음악학원"],
  패션: ["의류", "주얼리"],
  강아지: ["강아지", "반려견", "반려동물"],
  고양이: ["고양이", "반려동물"],
  동물: ["동물"],
  그림: ["드로잉", "미술"],
  미술: ["미술", "예술"],
  전시: ["박물관", "문화 이벤트"],
  사진: ["사진", "카메라"],
  공연: ["엔터테인먼트 이벤트"],
  뮤지컬: ["엔터테인먼트 이벤트"],
  디자인: ["디자인"],
  코딩: ["코딩", "개발"],
  개발: ["개발", "코딩"],
  역사: ["역사적 인물", "유네스코"],
  과학: ["과학"],
  철학: ["철학"],
  심리: ["심리"],
  명상: ["명상", "영적"],
  친구: ["사교"],
  모임: ["사교", "커뮤니티"],
  레고: ["장난감", "stem"],
  아이: ["장난감", "교육용"],
  영어: ["언어 학습"],
  외국어: ["언어 학습"],
};

export function stripParticles(token: string): string {
  let t = token;
  for (const end of VERB_ENDINGS) {
    if (t.length > end.length + 1 && t.endsWith(end)) {
      t = t.slice(0, -end.length);
      break;
    }
  }
  for (const p of PARTICLES) {
    if (t.length > p.length + 1 && t.endsWith(p)) {
      t = t.slice(0, -p.length);
      break;
    }
  }
  return t;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    // 고양이 is a word of its own, not 고양 with a particle.
    .map((t) => (t in LEXICON ? t : stripParticles(t)))
    .filter((t) => t.length >= 2 || t in LEXICON)
    .filter((t) => !STOP.has(t));
}

/** Keywords in input order, de-duplicated, with lexicon expansions appended (weight < 1). */
export function keywords(text: string): Array<{ term: string; weight: number; from?: string }> {
  const out = new Map<string, { term: string; weight: number; from?: string }>();
  for (const t of tokenize(text)) {
    if (!out.has(t)) out.set(t, { term: t, weight: 1 });
    for (const [k, syns] of Object.entries(LEXICON)) {
      if (t === k) {
        for (const s of syns) {
          const sl = s.toLowerCase();
          if (!out.has(sl)) out.set(sl, { term: sl, weight: 0.6, from: t });
        }
      }
    }
  }
  return [...out.values()];
}

export function bigrams(s: string): Set<string> {
  const t = s.toLowerCase().replace(/\s+/g, "");
  const out = new Set<string>();
  if (t.length === 1) out.add(t);
  for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2));
  return out;
}

/** Dice coefficient on character bigrams: robust to Korean inflection ("공부하는" ~ "공부법"). */
export function similarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return (2 * inter) / (A.size + B.size);
}
