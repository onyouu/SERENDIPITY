/**
 * SAMPLE DATASET — NOT GenRank.com data.
 *
 * A small, hand-written world used only when no GENRANK_API_KEY is configured
 * (local development, tests, CI). It mirrors the *shape* of the documented
 * GenRank.com API v2 responses so the whole engine can run end to end, but
 * every count in it is synthetic. The UI marks this mode as "샘플 데이터" on
 * every screen, and nothing produced in this mode may be presented as a
 * GenRank.com finding.
 */

export interface MockCategory {
  key: string;
  ko: string;
  en: string;
  parent?: string;
}

export const TOP: MockCategory[] = [
  { key: "products", ko: "제품", en: "Products" },
  { key: "services", ko: "서비스", en: "Services" },
  { key: "software", ko: "소프트웨어 및 디지털 제품", en: "Software & digital products" },
  { key: "content", ko: "콘텐츠 및 미디어", en: "Content & media" },
  { key: "people", ko: "인물", en: "People" },
  { key: "places", ko: "장소 및 위치", en: "Places" },
  { key: "orgs", ko: "조직", en: "Organizations" },
  { key: "events", ko: "이벤트 및 경험", en: "Events & experiences" },
  { key: "nature", ko: "동물 및 자연", en: "Animals & nature" },
  { key: "digital-assets", ko: "디지털 및 가상 자산", en: "Digital assets" },
  { key: "concepts", ko: "개념 및 지식", en: "Concepts & knowledge" },
  { key: "activities", ko: "활동 및 실천", en: "Activities" },
];

/** Leaf categories with the sample entities "ranked" in each, most mentioned first. */
export const LEAVES: Array<MockCategory & { entities: string[]; questions?: string[] }> = [
  { key: "products-toys", parent: "products", ko: "장난감", en: "Toys", entities: ["레고", "피셔프라이스", "젤리캣", "실바니안 패밀리", "마그네타일", "뽀로로 장난감"] },
  { key: "products-stem-toys", parent: "products", ko: "교육용 및 STEM 완구", en: "STEM toys", entities: ["마그네타일", "맥포머스", "레고 에듀케이션", "아두이노", "마이크로비트", "봇리 2.0", "큐브로이드"] },
  { key: "products-board-games", parent: "products", ko: "보드게임 및 퍼즐", en: "Board games", entities: ["할리갈리", "루미큐브", "스플렌더", "카탄", "다빈치 코드", "딕싯", "아줄", "레고"] },
  { key: "products-stationery", parent: "products", ko: "문구 및 필기구", en: "Stationery", entities: ["모나미", "제트스트림", "라미", "몰스킨", "무인양품", "로이텀"] },
  { key: "products-headphones", parent: "products", ko: "헤드폰 및 이어폰", en: "Headphones", entities: ["에어팟 프로", "소니 WH-1000XM6", "보스 QC", "젠하이저", "마샬"] },
  { key: "products-instruments", parent: "products", ko: "악기", en: "Musical instruments", entities: ["야마하 디지털 피아노", "펜더", "칼림바", "우쿨렐레", "롤랜드"] },
  {
    key: "services-study-cafe", parent: "services", ko: "스터디카페 및 독서실", en: "Study cafes",
    entities: ["작심스터디카페", "토즈 스터디센터", "르하임스터디카페", "그린램프라이브러리", "하우스터디", "열품타"],
    questions: ["혼자 공부하기 좋은 스터디카페 추천해 줘", "집중 잘 되는 독서실 프랜차이즈 어디야?", "시험 기간에 가기 좋은 스터디카페는?"],
  },
  { key: "services-online-tutoring", parent: "services", ko: "온라인 강의 및 과외", en: "Online learning", entities: ["메가스터디", "EBS", "클래스101", "인프런", "콴다", "밀크T"] },
  { key: "services-coworking", parent: "services", ko: "공유 오피스", en: "Coworking", entities: ["패스트파이브", "위워크", "스파크플러스", "집무실", "토즈 스터디센터"] },
  {
    key: "services-travel", parent: "services", ko: "여행 플랫폼", en: "Travel platforms",
    entities: ["마이리얼트립", "여기어때", "트리플", "에어비앤비", "클룩", "템플스테이"],
    questions: ["혼자 여행 갈 때 쓰기 좋은 여행 앱 추천해 줘", "색다른 여행 경험을 예약할 수 있는 플랫폼은?", "국내 여행 숙소 예약 앱 뭐가 좋아?"],
  },
  { key: "services-libraries", parent: "services", ko: "도서관 및 북카페", en: "Libraries & book cafes", entities: ["별마당 도서관", "국립중앙도서관", "현대카드 라이브러리", "최인아책방", "서울도서관", "츠타야"] },
  {
    key: "software-productivity", parent: "software", ko: "생산성 및 노트 앱", en: "Productivity apps",
    entities: ["노션", "굿노트", "열품타", "포레스트", "옵시디언", "투두이스트", "엔델"],
  },
  { key: "software-language", parent: "software", ko: "외국어 학습 앱", en: "Language learning apps", entities: ["듀오링고", "스픽", "말해보카", "케이크", "링글"] },
  {
    key: "software-music-streaming", parent: "software", ko: "음악 스트리밍", en: "Music streaming",
    entities: ["멜론", "스포티파이", "유튜브 뮤직", "지니뮤직", "벅스"],
  },
  {
    key: "software-ai-music", parent: "software", ko: "AI 음악 생성 도구", en: "AI music tools",
    entities: ["수노", "유디오", "엔델", "브레인fm", "AIVA"],
    questions: ["AI로 음악 만드는 서비스 추천해 줘", "가사만 넣으면 노래 만들어 주는 AI 있어?", "공부할 때 듣는 AI 음악 앱 뭐가 좋아?"],
  },
  { key: "software-wellness", parent: "software", ko: "명상 및 웰니스 앱", en: "Wellness apps", entities: ["마보", "캄", "헤드스페이스", "엔델", "브레인fm"] },
  { key: "software-games", parent: "software", ko: "모바일 게임", en: "Mobile games", entities: ["마인크래프트", "브롤스타즈", "쿠키런: 킹덤", "로블록스", "포켓몬 GO", "모여봐요 동물의 숲"] },
  { key: "software-collab", parent: "software", ko: "협업 도구", en: "Collaboration tools", entities: ["슬랙", "노션", "피그마", "잔디", "미로", "트렐로"] },
  { key: "content-podcasts", parent: "content", ko: "팟캐스트", en: "Podcasts", entities: ["지대넓얇", "삼프로TV", "듣똑라", "김영하의 책 읽는 시간", "셜록현준"] },
  { key: "content-documentaries", parent: "content", ko: "다큐멘터리", en: "Documentaries", entities: ["나의 문어 선생님", "코스모스", "플래닛 어스", "지구 위 생명", "인사이드 빌 게이츠"] },
  { key: "content-webtoons", parent: "content", ko: "웹툰", en: "Webtoons", entities: ["나 혼자만 레벨업", "유미의 세포들", "이태원 클라쓰", "신의 탑", "여신강림"] },
  { key: "people-scientists", parent: "people", ko: "과학자", en: "Scientists", entities: ["찰스 다윈", "마리 퀴리", "리처드 파인만", "칼 세이건", "앨런 튜링", "최재천"] },
  { key: "people-composers", parent: "people", ko: "작곡가", en: "Composers", entities: ["모차르트", "히사이시 조", "바흐", "류이치 사카모토", "정재일", "브라이언 이노"] },
  { key: "places-museums", parent: "places", ko: "박물관 및 미술관", en: "Museums", entities: ["국립중앙박물관", "리움미술관", "국립과천과학관", "국립현대미술관", "뮤지엄 산", "서대문자연사박물관"] },
  { key: "places-attractions", parent: "places", ko: "관광 명소", en: "Attractions", entities: ["N서울타워", "경복궁", "국립중앙박물관", "서울숲", "별마당 도서관", "감천문화마을"] },
  { key: "places-parks", parent: "places", ko: "국립공원", en: "National parks", entities: ["설악산 국립공원", "지리산", "한라산", "북한산", "옐로스톤 국립공원", "갈라파고스 제도"] },
  { key: "orgs-communities", parent: "orgs", ko: "온라인 커뮤니티", en: "Online communities", entities: ["디시인사이드", "에펨코리아", "클리앙", "뽐뿌", "레딧", "디스콰이엇"] },
  { key: "orgs-research", parent: "orgs", ko: "연구 기관", en: "Research institutes", entities: ["KAIST", "한국과학기술연구원", "국립생태원", "막스플랑크 연구소", "산타페 연구소"] },
  { key: "events-festivals", parent: "events", ko: "문화 축제", en: "Festivals", entities: ["화천 산천어축제", "진해군항제", "부산국제영화제", "서울재즈페스티벌", "펜타포트 락 페스티벌"] },
  { key: "events-exhibitions", parent: "events", ko: "전시 및 박람회", en: "Exhibitions & fairs", entities: ["서울리빙디자인페어", "서울국제도서전", "CES", "지스타", "코엑스 일러스트레이션페어"] },
  { key: "events-competitions", parent: "events", ko: "해커톤 및 경진대회", en: "Hackathons & competitions", entities: ["글로벌 게임잼", "캐글", "정보올림피아드", "대한민국 학생 발명전시회", "주니어 해커톤"] },
  { key: "nature-wildlife", parent: "nature", ko: "야생 동물", en: "Wildlife", entities: ["수달", "북극곰", "문어", "갈라파고스 핀치", "바키타"] },
  { key: "nature-plants", parent: "nature", ko: "반려식물", en: "House plants", entities: ["몬스테라", "스투키", "금전수", "이끼 테라리움", "틸란드시아"] },
  { key: "digital-nft", parent: "digital-assets", ko: "NFT 및 디지털 수집품", en: "NFTs", entities: ["CryptoPunks", "Bored Ape Yacht Club", "OpenSea", "아트 블록스", "업비트 NFT"] },
  { key: "concepts-psychology", parent: "concepts", ko: "심리 및 행동", en: "Psychology", entities: ["MBTI", "에니어그램", "성장 마인드셋", "몰입 (플로우)", "그릿", "빅파이브"] },
  { key: "concepts-design", parent: "concepts", ko: "예술 및 디자인 이론", en: "Design theory", entities: ["바우하우스", "미니멀리즘", "모더니즘", "기능주의", "생성 예술", "와비사비"] },
  { key: "concepts-career", parent: "concepts", ko: "커리어 및 직무 개발", en: "Career development", entities: ["홀랜드 직업적성 이론", "계획된 우연 이론", "강점 혁명", "커리어 앵커"] },
  {
    key: "concepts-learning", parent: "concepts", ko: "학습 이론 및 공부법", en: "Learning science",
    entities: ["포모도로 기법", "간격 반복", "메타인지", "파인만 학습법", "인출 연습", "몰입 (플로우)", "성장 마인드셋"],
    questions: ["혼자 공부할 때 효과적인 공부법 알려줘", "집중력 높이는 공부 방법 추천해 줘", "암기 잘 되는 학습법 뭐가 있어?"],
  },
  {
    key: "concepts-evolution", parent: "concepts", ko: "진화 및 생물학 개념", en: "Evolution & biology",
    entities: ["자연선택", "종의 기원", "이기적 유전자", "공진화", "유전 알고리즘", "찰스 다윈"],
    questions: ["진화론을 쉽게 설명한 책 추천해 줘", "자연선택과 관련된 유명한 사례 알려줘", "진화 개념을 다른 분야에 응용한 예가 있어?"],
  },
  { key: "activities-social", parent: "activities", ko: "사교 활동", en: "Social activities", entities: ["보드게임 카페", "방탈출", "독서 모임", "볼링", "트레바리", "문토"] },
  { key: "activities-skills", parent: "activities", ko: "학습 및 스킬 개발", en: "Skill development", entities: ["Python", "토익", "노마드코더", "컴퓨터활용능력", "듀오링고", "요양보호사"] },
  { key: "activities-spiritual", parent: "activities", ko: "영적 및 명상 활동", en: "Spiritual practice", entities: ["템플스테이", "명상", "요가", "마음수련", "싱잉볼 명상"] },
  { key: "activities-outdoor", parent: "activities", ko: "아웃도어 활동", en: "Outdoor activities", entities: ["등산", "캠핑", "백패킹", "탐조", "플로깅", "서핑"] },
];

/** Extra co-mention pairs that cross category borders: [a, b, answers]. */
export const CROSS_PAIRS: Array<[string, string, number]> = [
  ["열품타", "포레스트", 14],
  ["엔델", "포모도로 기법", 9],
  ["브라이언 이노", "엔델", 6],
  ["브레인fm", "몰입 (플로우)", 7],
  ["듀오링고", "포켓몬 GO", 4],
  ["듀오링고", "간격 반복", 8],
  ["마인크래프트", "레고 에듀케이션", 7],
  ["마인크래프트", "Python", 5],
  ["찰스 다윈", "갈라파고스 제도", 12],
  ["갈라파고스 핀치", "찰스 다윈", 10],
  ["유전 알고리즘", "생성 예술", 5],
  ["생성 예술", "아트 블록스", 8],
  ["산타페 연구소", "유전 알고리즘", 4],
  ["최재천", "국립생태원", 11],
  ["파인만 학습법", "리처드 파인만", 13],
  ["트레바리", "별마당 도서관", 4],
  ["츠타야", "현대카드 라이브러리", 9],
  ["템플스테이", "명상", 15],
  ["탐조", "갈라파고스 핀치", 3],
  ["서울국제도서전", "최인아책방", 6],
  ["노션", "옵시디언", 18],
  ["클래스101", "칼림바", 4],
  ["코스모스", "칼 세이건", 16],
  ["나의 문어 선생님", "문어", 9],
  ["계획된 우연 이론", "독서 모임", 3],
  ["몰입 (플로우)", "등산", 3],
  ["보드게임 카페", "할리갈리", 12],
  ["방탈출", "국립과천과학관", 3],
  ["캐글", "Python", 9],
  ["글로벌 게임잼", "마인크래프트", 4],
  ["류이치 사카모토", "명상", 3],
  ["바우하우스", "무인양품", 5],
  ["와비사비", "이끼 테라리움", 3],
  ["MBTI", "트레바리", 4],
  ["작심스터디카페", "열품타", 11],
  ["토즈 스터디센터", "패스트파이브", 6],
  ["에어비앤비", "템플스테이", 4],
  ["플로깅", "서울숲", 4],
];

export const DOMAINS: Record<string, Array<[string, string]>> = {
  products: [["coupang.com", "shopping"], ["namu.wiki", "reference"], ["blog.naver.com", "social"], ["danawa.com", "directory"], ["youtube.com", "social"]],
  services: [["place.naver.com", "directory"], ["blog.naver.com", "social"], ["namu.wiki", "reference"], ["brunch.co.kr", "media"], ["kin.naver.com", "community"]],
  software: [["namu.wiki", "reference"], ["play.google.com", "directory"], ["brunch.co.kr", "media"], ["reddit.com", "community"], ["youtube.com", "social"], ["wikipedia.org", "reference"]],
  content: [["namu.wiki", "reference"], ["youtube.com", "social"], ["wikipedia.org", "reference"], ["hani.co.kr", "media"]],
  people: [["wikipedia.org", "reference"], ["namu.wiki", "reference"], ["youtube.com", "social"], ["yes24.com", "shopping"]],
  places: [["visitkorea.or.kr", "public"], ["place.naver.com", "directory"], ["namu.wiki", "reference"], ["blog.naver.com", "social"]],
  orgs: [["namu.wiki", "reference"], ["wikipedia.org", "reference"], ["korea.kr", "public"], ["reddit.com", "community"]],
  events: [["visitkorea.or.kr", "public"], ["namu.wiki", "reference"], ["instagram.com", "social"], ["blog.naver.com", "social"]],
  nature: [["wikipedia.org", "reference"], ["namu.wiki", "reference"], ["youtube.com", "social"], ["korea.kr", "public"]],
  "digital-assets": [["namu.wiki", "reference"], ["reddit.com", "community"], ["coindesk.com", "media"], ["wikipedia.org", "reference"]],
  concepts: [["wikipedia.org", "reference"], ["namu.wiki", "reference"], ["brunch.co.kr", "media"], ["yes24.com", "shopping"], ["kin.naver.com", "community"]],
  activities: [["blog.naver.com", "social"], ["namu.wiki", "reference"], ["place.naver.com", "directory"], ["youtube.com", "social"], ["kin.naver.com", "community"]],
};

export const MODELS = [
  { model_id: "sample/chatgpt", name: "ChatGPT", provider: "OpenAI", weight: 0.22 },
  { model_id: "sample/naver-ai-briefing", name: "네이버 AI 브리핑", provider: "NAVER", weight: 0.2 },
  { model_id: "sample/google-ai-overviews", name: "구글 AI 개요", provider: "Google", weight: 0.18 },
  { model_id: "sample/gemini", name: "Gemini", provider: "Google", weight: 0.15 },
  { model_id: "sample/naver-ai-tab", name: "네이버 AI탭", provider: "NAVER", weight: 0.13 },
  { model_id: "sample/claude", name: "Claude", provider: "Anthropic", weight: 0.12 },
];

/**
 * Related leaves. In the sample world an entity is also weakly "ranked" (a few mentions)
 * in one or two related leaves, the way a real AI answer sometimes names a study app
 * in a question about focus music. Keeps the sample graph connected without random noise.
 */
export const NEIGHBORS: Record<string, string[]> = {
  "products-toys": ["products-board-games", "products-stem-toys", "software-games"],
  "products-stem-toys": ["activities-skills", "events-competitions", "services-online-tutoring"],
  "products-board-games": ["activities-social", "software-games", "products-toys"],
  "products-stationery": ["services-study-cafe", "concepts-design", "software-productivity"],
  "products-headphones": ["software-music-streaming", "services-study-cafe", "software-wellness"],
  "products-instruments": ["people-composers", "software-ai-music", "services-online-tutoring"],
  "services-study-cafe": ["concepts-learning", "services-coworking", "software-productivity", "services-libraries"],
  "services-online-tutoring": ["activities-skills", "concepts-learning", "software-language"],
  "services-coworking": ["software-collab", "services-study-cafe", "concepts-career"],
  "services-travel": ["places-attractions", "activities-outdoor", "events-festivals", "activities-spiritual"],
  "services-libraries": ["activities-social", "places-attractions", "content-podcasts", "events-exhibitions"],
  "software-productivity": ["concepts-learning", "software-collab", "concepts-psychology"],
  "software-language": ["activities-skills", "software-games", "concepts-learning"],
  "software-music-streaming": ["software-ai-music", "people-composers", "events-festivals", "content-podcasts"],
  "software-ai-music": ["people-composers", "concepts-design", "products-instruments", "software-wellness"],
  "software-wellness": ["activities-spiritual", "concepts-psychology", "software-music-streaming"],
  "software-games": ["events-competitions", "content-webtoons", "products-board-games"],
  "software-collab": ["services-coworking", "concepts-career", "orgs-communities"],
  "content-podcasts": ["services-libraries", "people-scientists", "concepts-career"],
  "content-documentaries": ["nature-wildlife", "people-scientists", "places-parks"],
  "content-webtoons": ["software-games", "orgs-communities", "concepts-psychology"],
  "people-scientists": ["concepts-evolution", "orgs-research", "content-documentaries", "concepts-learning"],
  "people-composers": ["software-music-streaming", "events-festivals", "content-documentaries"],
  "places-museums": ["events-exhibitions", "places-attractions", "concepts-design", "people-scientists"],
  "places-attractions": ["services-travel", "places-museums", "events-festivals"],
  "places-parks": ["activities-outdoor", "nature-wildlife", "services-travel"],
  "orgs-communities": ["content-webtoons", "digital-nft", "software-collab"],
  "orgs-research": ["people-scientists", "concepts-evolution", "events-competitions"],
  "events-festivals": ["places-attractions", "software-music-streaming", "services-travel"],
  "events-exhibitions": ["places-museums", "concepts-design", "services-libraries"],
  "events-competitions": ["activities-skills", "software-games", "orgs-research"],
  "nature-wildlife": ["content-documentaries", "places-parks", "concepts-evolution"],
  "nature-plants": ["concepts-design", "activities-spiritual", "products-stationery"],
  "digital-nft": ["concepts-design", "orgs-communities", "software-games"],
  "concepts-psychology": ["concepts-career", "activities-social", "concepts-learning", "software-wellness"],
  "concepts-design": ["places-museums", "digital-nft", "products-stationery", "concepts-evolution"],
  "concepts-career": ["concepts-psychology", "activities-skills", "content-podcasts"],
  "concepts-learning": ["concepts-psychology", "services-study-cafe", "software-productivity", "people-scientists"],
  "concepts-evolution": ["people-scientists", "nature-wildlife", "concepts-design", "orgs-research"],
  "activities-social": ["products-board-games", "concepts-psychology", "services-libraries"],
  "activities-skills": ["services-online-tutoring", "concepts-career", "software-language"],
  "activities-spiritual": ["software-wellness", "services-travel", "activities-outdoor"],
  "activities-outdoor": ["places-parks", "nature-wildlife", "activities-spiritual"],
};
