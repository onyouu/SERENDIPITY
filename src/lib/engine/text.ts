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
  "나", "내", "저", "우리", "싶어", "싶다", "만들고", "만들다", "만들기", "만드는", "위한", "위해", "새로운", "새로", "형태", "형태의", "경험",
  "하고", "결합", "결합하고", "연결", "연결하고", "있는", "없는", "같은", "어떤", "무엇", "뭔가", "좀", "그리고", "또는", "것", "수",
  "the", "a", "an", "and", "or", "to", "of", "for", "with", "in", "on", "i", "want", "make", "build", "new", "my",
]);

/** Concept lexicon: user words -> words that tend to appear in category names. */
export const LEXICON: Record<string, string[]> = {
  공부: ["학습", "스터디", "공부법", "독서실"],
  학습: ["공부", "학습", "교육", "스킬"],
  학생: ["학습", "교육", "스터디", "공부"],
  혼자: ["스터디", "명상", "독서"],
  교육: ["학습", "강의", "교육", "STEM"],
  음악: ["음악", "작곡가", "악기", "스트리밍"],
  인공지능: ["AI"],
  ai: ["AI"],
  도서관: ["도서관", "북카페", "독서"],
  책: ["도서관", "독서", "북카페"],
  진화: ["진화", "생물학", "자연선택"],
  생물: ["생물학", "동물", "진화"],
  소프트웨어: ["소프트웨어", "앱", "협업", "디지털"],
  앱: ["앱", "소프트웨어"],
  여행: ["여행", "관광", "명소"],
  게임: ["게임", "보드게임"],
  운동: ["아웃도어", "스포츠", "운동"],
  명상: ["명상", "웰니스", "영적"],
  디자인: ["디자인", "예술"],
  창업: ["커리어", "공유 오피스", "협업"],
  일: ["커리어", "직무", "협업"],
  협업: ["협업", "공유 오피스"],
  자연: ["자연", "국립공원", "야생"],
  동물: ["동물", "야생"],
  식물: ["식물", "반려식물"],
  영화: ["영화", "다큐멘터리"],
  과학: ["과학", "과학자", "STEM", "연구"],
  친구: ["사교", "모임"],
  모임: ["사교", "모임", "커뮤니티"],
  집중: ["공부법", "몰입", "스터디"],
  심리: ["심리", "행동"],
  돈: ["금융", "은행", "투자"],
  아이: ["장난감", "완구", "교육"],
  어린이: ["장난감", "완구", "교육"],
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
    .map(stripParticles)
    .filter((t) => t.length >= 2 || /[a-z0-9]/.test(t))
    .filter((t) => !STOP.has(t));
}

/** Keywords in input order, de-duplicated, with lexicon expansions appended (weight < 1). */
export function keywords(text: string): Array<{ term: string; weight: number; from?: string }> {
  const out = new Map<string, { term: string; weight: number; from?: string }>();
  for (const t of tokenize(text)) {
    if (!out.has(t)) out.set(t, { term: t, weight: 1 });
    for (const [k, syns] of Object.entries(LEXICON)) {
      if (t === k || t.startsWith(k)) {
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
