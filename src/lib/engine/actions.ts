/**
 * What one can do today with a thing from a field. The kind of field decides the verb and
 * where the link goes; links are plain searches, so nothing here claims more than a name.
 */
const yt = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
const naver = (q: string) => `https://search.naver.com/search.naver?query=${encodeURIComponent(q)}`;
const map = (q: string) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
const book = (q: string) => `https://www.aladin.co.kr/search/wsearchresult.aspx?SearchWord=${encodeURIComponent(q)}`;

interface Rule {
  prefix: string;
  label: string;
  plan: (name: string) => string;
  href: (name: string) => string;
}

// First match wins, so narrower prefixes come first.
const RULES: Rule[] = [
  { prefix: "content-music", label: "한 곡 들어 보기", plan: (n) => `${n} 한 곡 듣기`, href: (n) => yt(`${n} 대표곡`) },
  { prefix: "content-film", label: "예고편 보기", plan: (n) => `${n} 보기`, href: (n) => yt(`${n} 예고편`) },
  { prefix: "content-tv", label: "예고편 보기", plan: (n) => `${n} 1화 보기`, href: (n) => yt(`${n} 예고편`) },
  { prefix: "content-books", label: "책 찾아보기", plan: (n) => `${n} 첫 장 읽기`, href: book },
  { prefix: "content-manga", label: "책 찾아보기", plan: (n) => `${n} 1권 읽기`, href: book },
  { prefix: "products-books", label: "책 찾아보기", plan: (n) => `${n} 찾아보기`, href: book },
  { prefix: "content-web", label: "첫 화 찾기", plan: (n) => `${n} 첫 화 보기`, href: (n) => naver(`${n} 1화`) },
  { prefix: "content-gaming", label: "플레이 영상 보기", plan: (n) => `${n} 30분 해 보기`, href: (n) => yt(`${n} 플레이`) },
  { prefix: "content-recipes", label: "레시피 보기", plan: (n) => `${n} 레시피 하나 따라 하기`, href: (n) => yt(`${n} 레시피`) },
  { prefix: "content-podcasts", label: "한 편 들어 보기", plan: (n) => `${n} 한 편 듣기`, href: (n) => yt(`${n} 팟캐스트`) },
  { prefix: "content-youtube", label: "영상 하나 보기", plan: (n) => `${n} 영상 하나 보기`, href: yt },
  { prefix: "people-creators", label: "영상 하나 보기", plan: (n) => `${n} 영상 하나 보기`, href: yt },
  { prefix: "people-educators", label: "강의 맛보기", plan: (n) => `${n} 강의 하나 보기`, href: (n) => yt(`${n} 강의`) },
  { prefix: "people-", label: "어떤 사람인지 보기", plan: (n) => `${n} 이야기 하나 찾아 읽기`, href: naver },
  { prefix: "places-", label: "지도에서 보기", plan: (n) => `${n} 다녀올 날 정하기`, href: map },
  { prefix: "services-events-florists", label: "지도에서 보기", plan: (n) => `${n} 들러 보기`, href: map },
  { prefix: "services-fitness", label: "지도에서 보기", plan: (n) => `${n} 하루 체험 알아보기`, href: map },
  { prefix: "services-beauty", label: "지도에서 보기", plan: (n) => `${n} 들러 보기`, href: map },
  { prefix: "events-", label: "일정 찾아보기", plan: (n) => `${n} 일정 확인하기`, href: (n) => naver(`${n} 일정`) },
  { prefix: "software-", label: "써 보기", plan: (n) => `${n} 10분 써 보기`, href: naver },
  { prefix: "digital-metaverse", label: "들어가 보기", plan: (n) => `${n} 10분 둘러보기`, href: naver },
  { prefix: "products-food", label: "찾아보기", plan: (n) => `${n} 맛보기`, href: naver },
  { prefix: "products-", label: "찾아보기", plan: (n) => `${n} 구경하기`, href: naver },
  { prefix: "animals-", label: "영상 보기", plan: (n) => `${n} 영상 하나 보기`, href: yt },
  { prefix: "activities-", label: "하는 법 보기", plan: (n) => `${n} 30분 해 보기`, href: (n) => yt(`${n} 하는 법`) },
  { prefix: "concepts-", label: "쉬운 설명 보기", plan: (n) => `${n} 설명 하나 읽기`, href: (n) => yt(`${n} 쉽게`) },
];
const FALLBACK: Omit<Rule, "prefix"> = { label: "찾아보기", plan: (n) => `${n} 찾아보기`, href: naver };

/** "너의 이름은. (2016년 애니메이션 영화)" searches better without the note in brackets. */
export const plainName = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;

export function actionFor(field: string, name: string) {
  const r = RULES.find((x) => field.startsWith(x.prefix)) ?? FALLBACK;
  const n = plainName(name);
  return { label: r.label, href: r.href(n), plan: r.plan(n) };
}
