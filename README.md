<p align="center"><img src="public/logo.svg" width="72" alt=""></p>

<h1 align="center">Serendipity</h1>

<p align="center"><b>Discover what you didn't know you were looking for.</b><br>찾고 있던 것 너머의 가능성을 발견하다.</p>

<p align="center">
배포 주소: <i>배포 후 기입</i> · 데모 영상: <i>업로드 후 기입</i> · 데이터 출처: <a href="https://www.genrank.com">GenRank.com</a>
</p>

![탐색 화면](docs/images/explore.png)

Serendipity는 관심사나 고민을 한 문장으로 적으면, GenRank.com이 측정한 **AI 답변 속 관계**를 따라 걸어 생각하지 못했던 먼 분야까지 데려다주는 탐색 엔진입니다. 어떤 연결이든 실제로 관측된 관계로만 이어지고, 그 근거를 숫자와 질문으로 보여 줍니다.

> 현재 저장소의 기본 실행은 **샘플 데이터**입니다. `GENRANK_API_KEY`를 설정하면 같은 코드가 실제 GenRank API로 동작합니다. 샘플 데이터로 동작할 때 화면에는 "샘플 데이터" 표시가 붙습니다.

## 어떤 문제를 푸나요

새 아이디어를 찾을 때 검색이나 AI 채팅은 대개 **이미 가까운 답**을 줍니다. "혼자 공부하는 학생을 위한 서비스"를 물으면 스터디카페, 플래너 앱처럼 같은 분야 안의 답이 돌아옵니다. 정말 새로운 아이디어는 다른 분야의 경험을 빌려 올 때 생기는데, 어느 분야가 **멀면서도 실제로 이어져 있는지** 알기 어렵습니다.

GenRank.com은 여러 AI 서비스가 사람들의 질문에 어떤 대상을 함께 답하는지를 매주 측정합니다. 같은 답에 함께 오른 대상들은 분야의 경계를 넘어 이어져 있습니다. Serendipity는 이 관계를 길로 삼아 걷습니다.

**누구를 위한가**: 아이디어를 찾는 학생·창업 준비생·기획자, 탐구 주제를 찾는 학생, 콘텐츠 기획자.

## 어떻게 쓰나요

| 단계 | 하는 일 |
|---|---|
| 씨앗 | 문장을 적으면 이어질 GenRank 분야 후보를 고르고, 왜 골랐는지 보여 줍니다. |
| 펼치기 | 별자리 지도의 가운데가 시작 분야입니다. 바깥 고리일수록 분류 체계에서 먼 분야입니다. 점을 두 번 누르면 주변이 펼쳐집니다. |
| 걷기 | 탐색 성향 다이얼(익숙한 연결 / 균형 잡힌 탐색 / 예상 밖의 연결)이 걷는 방식을 실제로 바꾸고, 바로 전 결과와 무엇이 달라졌는지 보여 줍니다. |
| 다리 | 멀리 떨어진 분야를 적으면 두 분야를 잇는 관측된 경로를 최대 3개 찾습니다. |
| 불꽃 | 경로를 아이디어 카드로 만듭니다. "관측된 사실"과 "창의적 해석"을 나눠 보여 주고, 노트 저장, 공유 링크, 이미지 저장을 지원합니다. |

| 아이디어 카드 | 두 분야 잇기 | 모바일 |
|---|---|---|
| ![](docs/images/idea-card.png) | ![](docs/images/bridge.png) | ![](docs/images/mobile.png) |

## GenRank 데이터를 어떻게 쓰나요

| API | 쓰는 곳 |
|---|---|
| `/categories`, `/categories?q=` | 분류 트리(거리 계산), 씨앗 후보 |
| `/categories/{key}/graph` | 분야 안 동시 언급 관계 (답변 수, AI 서비스 수, 질문 수) |
| `/categories/{key}/questions` | 카드의 "사람들이 AI에게 묻는 질문" |
| `/entities/{id}/overview` | 대상이 순위에 오른 다른 분야 = 분야를 건너는 다리 |
| `/entities/search` | 문장 속 고유명사로 씨앗 찾기 |
| `/models`, `/runs` | 측정 주차와 AI 서비스 표시 |

- 경로와 점수에는 **관측된 관계만** 씁니다. 카드를 만들 때와 공유 링크를 열 때 서버가 각 관계를 API로 다시 확인합니다.
- 인증(`Authorization: Bearer`)은 서버에서만 합니다. 한국어 인덱스(`language=ko`)만 쓰고 영어 인덱스와 섞지 않습니다.
- 응답은 6시간 캐시합니다(순위는 주 단위로 바뀜). 원자료를 그대로 재배포하지 않고, 화면에 필요한 관계만 가공해 보여 줍니다. 사이트 스크래핑은 하지 않습니다.

## 알고리즘 요약

이종 그래프(분야·대상·질문·출처) → 다이얼에 따라 열어 볼 대상 선택 → 두 걸음 확장 → 허브 보정 개인화 PageRank → 근거가 가장 강한 경로(Dijkstra, −ln 가중치) → Serendipity 점수 → 다양성 선택.

```
S = R^(1 − 0.6w) · (0.05 + N)^(2w) · B^w · E · H^(0.8w)
R 관련성 · N 분류 체계상 새로움 · B 큰 분야를 건너는 정도 · E 관계 근거 · H 허브 보정 · w 다이얼
```

근거 E는 어떤 다이얼에서도 지수 1로 남습니다. 멀리 가도 근거 없는 연결은 올라오지 않습니다. 자세한 내용은 [docs/ALGORITHM.md](docs/ALGORITHM.md)에 있습니다.

## 구조

```
브라우저 (Next.js App Router, React 19)
  ├─ /            소개와 씨앗 입력
  ├─ /explore     별자리 지도 + 발견 목록 + 다리 + 카드
  ├─ /idea        공유된 카드 (서버에서 경로 재검증)
  ├─ /notes       별자리 노트 (브라우저 localStorage)
  └─ /about       작동 방식, 출처, 사용 도구
서버 라우트 (Node.js)
  /api/seed · /api/wander · /api/bridge · /api/expand · /api/spark · /api/status
  └─ 엔진 (src/lib/engine) ─ GenRank 클라이언트 (src/lib/genrank)
       캐시 6h · 동시 3 · 429 재시도 · 스키마 검증(zod) · 키는 서버 환경 변수에만
```

## 실행하기

```bash
npm ci
cp .env.example .env.local   # 키가 없으면 비워 두세요. 샘플 데이터로 동작합니다.
npm run dev                  # http://localhost:3000
```

| 환경 변수 | 설명 |
|---|---|
| `GENRANK_API_KEY` | GenRank API 키 (`grk_…`). 비우면 샘플 데이터 |
| `GENRANK_LANGUAGE` | `ko` (기본) |
| `NEXT_PUBLIC_SITE_URL` | 공유 이미지에 쓰는 배포 주소 |
| `SERENDIPITY_REQUESTS_PER_MINUTE` | IP별 분당 요청 예산 (기본 20) |

## 테스트와 검증

```bash
npm run typecheck   # 타입 검사
npm test            # 단위·통합 테스트 (Vitest)
npm run build && npm run e2e   # 브라우저 테스트 (Playwright, 데스크톱 1440×900 + Pixel 7)
npm run eval        # 키워드 검색·그래프 근접도와 비교 평가
```

2026-12-21 샘플 데이터 기준 결과입니다.

- 타입 검사 통과, `next build` 통과
- 단위·통합 테스트 42개 통과: API 클라이언트 재시도와 한도, 조사, 씨앗, 점수, 경로, 검증, 다이얼이 결과를 바꾸는지, 다리, 카드 문장
- 브라우저 테스트 31개 통과, 기기별 건너뜀 5개
  - 흐름: 첫 화면, 키보드만으로 시작, 다이얼 → 카드 → 노트 → 공유 링크, 다리, 이어지지 않는 다리는 지어내지 않고 안내, 펼치기, 빈 결과 안내, 가로 넘침 없음, 404
  - 보안: 잘못된 입력 400, 조작된 경로 거부, 응답과 번들에 키 없음, 보안 헤더
  - 접근성: axe-core WCAG 2.1 A/AA 자동 검사 위반 0건 (첫 화면, 탐색, 카드, 노트, 소개)
- 비교 평가: 다이얼을 예상 밖으로 둘수록 다른 큰 분야 도달률이 80%에서 100%로, 평균 분류 거리가 3.60에서 4.00으로 오릅니다. 근거 확보율은 96% 이상을 유지합니다. 키워드 검색은 관측 경로가 있는 결과가 20%입니다. 전체 표와 한계는 [docs/EVALUATION.md](docs/EVALUATION.md)에 있습니다.

실제 API 키로 다시 검증한 결과는 키를 받은 뒤 이 절에 덧붙입니다.

## 한계

- 함께 언급되었다는 사실은 기능이 비슷하거나 인과관계가 있다는 뜻이 아닙니다. 카드가 이 점을 함께 적습니다.
- 아이디어 문장은 경로 구조를 템플릿에 넣어 만듭니다. 외부 LLM을 쓰지 않아 지어낸 사실은 없지만, 표현이 반복될 수 있습니다.
- 샘플 데이터는 작은 손으로 만든 세계라서 결과 폭이 좁습니다.
- 사용자 연구는 아직 하지 않았습니다.

## 개인정보

입력한 문장은 서버에 저장하지 않습니다. 노트는 브라우저 안(localStorage)에만 남습니다. 공유 링크에 문장을 넣을지는 사용자가 고릅니다(기본은 넣지 않음).

## 사용한 것

- 데이터: [GenRank.com](https://www.genrank.com) API v2.11
- 라이브러리: Next.js, React, TypeScript, Tailwind CSS, Zod, html-to-image (MIT), Vitest, Playwright, tsx (MIT / Apache-2.0)
- 글꼴: Gowun Batang, IBM Plex Sans KR (SIL Open Font License, Google Fonts)
- AI 도구: 코드, 문서, 이미지 구성 작업에 Anthropic의 Claude Code(Claude)를 사용했습니다. 서비스는 실행 중에 생성형 AI를 호출하지 않습니다.
- 이미지: 로고와 스크린샷, 공유 이미지는 이 저장소에서 직접 만든 것입니다. 외부 이미지와 음악은 쓰지 않았습니다.

[개선 기록](docs/IMPROVEMENT_LOG.md) · [알고리즘](docs/ALGORITHM.md) · [평가](docs/EVALUATION.md)

라이선스: MIT (코드). 화면에 표시되는 데이터의 출처는 GenRank.com입니다.
