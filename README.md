<p align="center"><img src="public/logo.svg" width="72" alt=""></p>

<h1 align="center">Serendipity</h1>

<p align="center">AI가 이어 놓은 세계를 탐색하는 인터랙티브 노선도</p>

<p align="center">
<a href="https://serendipity-ygty.vercel.app">열어 보기</a> · 데이터 출처: <a href="https://www.genrank.com">GenRank.com</a>
</p>

[![시연 영상 (67초)](docs/video/thumbnail.png)](https://youtu.be/P2D2otRi5L8)

위 그림을 누르면 시연 영상이 열립니다.

![첫 화면](docs/images/home.png)

AI가 답할 때 여러 분야에서 함께 떠올리는 이름이 있습니다. Serendipity는 그 이름을 환승역 삼아 분야들을 지하철 노선도로 잇습니다. 검색하지 않고 노선과 역을 눌러 가며, 서로 무관해 보이던 것들이 어떻게 이어져 있는지 발견하는 지도입니다.

## 누가 언제 쓰나

늘 보던 분야의 소식과 추천만 맴도는 사람이, 자기 전이나 이동 중 몇 분 동안 모르는 세상을 구경하고 싶을 때 엽니다. 찾을 말을 정하지 않아도 오늘의 발견에서 시작해 옆 역으로 계속 갈 수 있습니다. 오늘의 발견은 날마다, 역은 매주 바뀌어 다시 올 이유가 됩니다.

## 탐색하기

| 한 노선 | 한 역 | 휴대폰 |
|---|---|---|
| ![](docs/images/line.png) | ![](docs/images/station.png) | ![](docs/images/phone.png) |

- **전체 지도**: 대분야 12개 노선이 만나는 자리에 두 분야에 모두 있는 이름이 있습니다.
- **들어가기**: 노선을 누르거나 확대하면 세부 노선이, 역을 누르면 그 이름이 있는 모든 분야와 함께 언급된 이름이 열립니다.
- **오늘의 발견**: 같은 분야에 한 번도 함께 있지 않은 두 이름을 잇는 길입니다. 닌텐도 스위치는 향수 만들기와 경주 골굴사를 거쳐 양양 낙산사로 이어집니다.
- **이어 보기**: 역에서 다른 이름을 골라 둘 사이의 길을 찾습니다.
- **건네기**: 찾은 길을 휴대폰 공유 화면이나 주소로 보내고, 그림으로 저장합니다. 마지막 역에서 다시 이어 갈 수 있습니다.
- **근거**: 모든 화면 아래에 측정한 주와 원본인 GenRank의 카테고리, 이름 페이지 링크가 있습니다. 순위와 답변 수, GenRank 상세 링크는 "GenRank 측정값 보기"를 열면 나옵니다.

노선은 GenRank 한국어 사이트의 카테고리 554개 전체입니다. 2026-12-20 주 지도는 말단 분야 492개를 모두 읽어 환승역 2,468개를 찾았습니다. 한도 때문에 다 읽지 못한 주에는 빠진 노선을 열 때 API로 읽습니다. 문제 분석, 수집 범위와 한계, 연결 품질 기준은 [docs/DESIGN.md](docs/DESIGN.md)에 있습니다.

## 쓰는 GenRank API

| API | 쓰는 곳 | 언제 |
|---|---|---|
| `/categories/{key}/graph` | 분야에 속한 이름, 같은 답변에 함께 나온 이름 | 매주 한 번, 미리 읽지 않은 노선은 열 때 (1주일 저장) |
| `/models`, `/runs` | 측정한 AI 서비스, 새 주가 나왔는지 | 매주 한 번 |
| `/entities/{id}/overview` | 역의 최근 순위 흐름 | 측정값을 열 때, 6시간 저장 |
| `/entities/search` | 지도에 없는 이름과 별명 | 찾을 때 |

한국어 순위만 씁니다. 저장소에는 환승역과 분야마다 잘 알려진 이름 10개까지만 둡니다. 연결 품질과 지도 배치는 Serendipity가 만든 것이며 GenRank.com의 평가가 아닙니다.

## 실행

```bash
npm ci
npm run dev        # http://localhost:3000, 키가 없어도 저장된 지도로 움직입니다
```

| 환경 변수 | 설명 |
|---|---|
| `GENRANK_API_KEY` | 미리 읽지 않은 노선 열기, 순위 흐름, 지도에 없는 이름 찾기, `npm run atlas`에 필요합니다. 서버에서만 읽습니다. |
| `NEXT_PUBLIC_SITE_URL` | Vercel이 정한 주소가 아닌 도메인을 쓸 때 |
| `SERENDIPITY_REQUESTS_PER_MINUTE` | GenRank를 부르는 요청의 IP별 분당 한도 (기본 20) |

배포와 매주 갱신은 [docs/DEPLOY.md](docs/DEPLOY.md)에 있습니다.

## 검증

```bash
npm run typecheck && npm test     # 단위 테스트
npm run build && npm run e2e      # 브라우저 테스트 (데스크톱, Pixel 7)
```

단위 테스트는 커밋된 지도에도 돕니다. 환승역이 정말 두 노선이 만나는 자리에 있고 두 분야에 모두 있는지, 모든 노선에 닿을 수 있는지, 이름표가 겹치지 않는지 봅니다. 브라우저 테스트는 입력 없이 탐색하기, 확대로 들어가고 축소로 나오기, 뒤로 가기, 검색 실패, 스크립트가 꺼진 화면, 키가 응답에 섞이지 않는지, axe-core WCAG 2.1 A/AA 자동 검사를 봅니다. 실제 사용자 테스트는 아직 하지 않았습니다.

## 쓴 것

- 데이터: [GenRank.com](https://www.genrank.com) API v2
- 라이브러리: Next.js, React, Tailwind CSS, Zod, Vitest, Playwright, axe-core, tsx
- 글꼴: IBM Plex Sans KR (SIL OFL)
- AI 도구: 기획, 코드, 문서에 Claude Code를 썼습니다. 서비스는 생성형 AI를 부르지 않습니다.

[고친 과정](docs/IMPROVEMENT_LOG.md) · 라이선스: MIT (코드). 데이터는 GenRank.com의 것입니다.
