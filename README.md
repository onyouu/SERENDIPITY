<p align="center"><img src="public/logo.svg" width="72" alt=""></p>

<h1 align="center">Serendipity</h1>

<p align="center">좋아하는 것에서 타고, 낯선 곳에서 내리세요.</p>

<p align="center">
<a href="https://serendipity-ygty.vercel.app">열어 보기</a> · 데이터 출처: <a href="https://www.genrank.com">GenRank.com</a>
</p>

![첫 화면](docs/images/home.png)

쉬는 날인데 또 보던 것만 고르게 될 때 쓰는 노선도입니다. 좋아하는 것 하나를 적으면 안 가 본 분야까지 가는 길을 찾아 주고, 도착하면 오늘 해 볼 하나를 고르게 합니다.

## 어떻게 이어지나요

GenRank.com은 매주 AI 서비스들에 같은 질문을 던져, 답변에 나온 이름으로 분야별 순위를 매깁니다. 순위 여러 개를 겹치면 두 분야에 함께 있는 이름이 보입니다. Serendipity는 그것을 지하철 노선도로 그립니다.

| 노선도 | 데이터 |
|---|---|
| 노선 | 분야 |
| 역 번호 | 그 분야의 순위 |
| 환승역 | 두 분야 이상의 순위에 함께 있는 이름 |
| 도착지에서 할 것 | 마지막 환승역과 같은 답변에 함께 나온 이름 |

2026-12-20 주 지도에는 분야 234개와 환승역 973곳이 있습니다. 등산에서 떠나면 이렇게 갑니다.

> 산 및 등산로 → **제주 올레길** (22위 / 60위) → 라이프 이벤트 및 경험 → **템플스테이** (4위 / 1위) → 영적 및 종교 활동 → **마보** (18위 / 1위) → 명상 및 마음챙김 앱

| 노선 | 분야 하나 | 고르고 날짜 정하기 |
|---|---|---|
| ![](docs/images/route-phone.png) | ![](docs/images/line-phone.png) | ![](docs/images/trip.png) |

## 할 수 있는 것

- **노선 찾기**: 환승 횟수로 얼마나 멀리 갈지 정합니다. 도착지도 적으면 두 곳을 잇습니다.
- **약속 잡기**: 도착지의 세 가지 가운데 하나와 날짜를 골라 캘린더에 넣거나 주소로 나눕니다.
- **탑승 기록**: 해 본 것에 표시하고, 내린 곳에서 이어 탑니다. 기록은 브라우저에만 남습니다.
- **오늘의 노선**: 날마다 바뀝니다. 새 순위가 나온 주에는 새로 열린 환승역도 보여 줍니다.
- **분야와 환승역 페이지**: 저마다 주소, 제목, 공유 이미지가 있습니다.

순위 옆에는 답변 수, 측정한 주, GenRank 상세 페이지 링크가 붙습니다. 길이 없으면 지어내지 않고 없다고 말합니다.

## 쓰는 GenRank API

| API | 쓰는 곳 | 언제 |
|---|---|---|
| `/categories/{key}/graph` | 순위, 답변 수, 같은 답변에 함께 나온 이름 | 매주 한 번 |
| `/categories`, `/models`, `/runs` | 분야의 거리, 측정한 AI 서비스, 새 주가 나왔는지 | 매주 한 번 |
| `/entities/{id}/overview` | 환승역의 최근 순위 흐름 | 화면을 열 때, 6시간 저장 |
| `/entities/search` | 지도에 없는 이름과 별명 | 찾을 때 |

한국어 순위만 씁니다. 저장소에는 분야마다 상위 10개와 환승역만 두고 전체 순위는 GenRank.com으로 연결합니다. 경로와 점수는 Serendipity가 만든 것이며 GenRank.com의 평가가 아닙니다. 길을 고르는 식은 [docs/ALGORITHM.md](docs/ALGORITHM.md)에 있습니다.

## 실행

```bash
npm ci
npm run dev        # http://localhost:3000, 키가 없어도 저장된 지도로 움직입니다
```

| 환경 변수 | 설명 |
|---|---|
| `GENRANK_API_KEY` | 순위 흐름, 지도에 없는 이름 찾기, `npm run atlas`에 필요합니다. 서버에서만 읽습니다. |
| `NEXT_PUBLIC_SITE_URL` | Vercel이 정한 주소가 아닌 도메인을 쓸 때 |
| `SERENDIPITY_REQUESTS_PER_MINUTE` | GenRank를 부르는 요청의 IP별 분당 한도 (기본 20) |

배포와 매주 갱신은 [docs/DEPLOY.md](docs/DEPLOY.md)에 있습니다.

## 검증

```bash
npm run typecheck && npm test     # 단위 테스트
npm run build && npm run e2e      # 브라우저 테스트 (데스크톱, Pixel 7)
npm run eval                      # 환승 횟수별 비교
```

브라우저 테스트는 검색부터 기록까지의 흐름, 자바스크립트가 꺼진 검색, 없는 환승을 넣은 주소, 키가 응답에 섞이지 않는지, 가로 넘침, axe-core WCAG 2.1 A/AA 자동 검사를 봅니다. 비교 결과와 그 한계는 [docs/EVALUATION.md](docs/EVALUATION.md)에 있습니다. 실제 사용자 테스트는 아직 하지 않았습니다.

## 쓴 것

- 데이터: [GenRank.com](https://www.genrank.com) API v2
- 라이브러리: Next.js, React, Tailwind CSS, Zod, Vitest, Playwright, axe-core, tsx
- 글꼴: IBM Plex Sans KR (SIL OFL)
- AI 도구: 기획, 코드, 문서에 Claude Code를 썼습니다. 서비스는 생성형 AI를 부르지 않습니다.

[고친 과정](docs/IMPROVEMENT_LOG.md) · 라이선스: MIT (코드). 데이터는 GenRank.com의 것입니다.
