# 공모전 제출 자료

GenRank 2027 개발 부문 제출 양식에 그대로 옮겨 적는 내용입니다.

| 항목 | 값 |
|---|---|
| 작품 이름 | Serendipity |
| GitHub 커밋 주소 | https://github.com/onyouu/SERENDIPITY/commit/(제출할 때 main의 전체 SHA) |
| 배포 주소 | https://serendipity-ygty.vercel.app |
| 시연 영상 주소 | 새 영상을 유튜브에 올린 뒤 적습니다. https://youtu.be/EI2fsEGK9eE 는 예전 화면이므로 쓰지 않습니다. |

## 설명 (2,000자 이내)

<!-- description:start -->
Serendipity는 AI가 이어 놓은 세계를 걸어 다니는 노선도입니다. AI가 답할 때 전혀 다른 분야에서 함께 나오는 이름이 있습니다. 템플스테이는 라이프 이벤트에도, 종교 활동에도 나옵니다. 이런 이름을 환승역으로, 분야를 노선으로 그렸습니다.

[누가 언제 쓰나]
늘 보던 추천만 맴도는 사람이 자기 전이나 이동 중 몇 분, 모르는 세상을 구경하고 싶을 때 엽니다. 찾을 말을 정하지 않아도 됩니다. 오늘의 발견은 날마다, 역은 매주 바뀝니다.

[써 보는 순서]
1. 첫 화면에서 오늘의 발견을 읽고 "이 길을 지도에서 보기"를 누릅니다. 같은 노선에 한 번도 함께 있지 않은 두 이름이 어떤 역을 거쳐 만나는지 보입니다.
2. "GenRank 측정값 보기"를 열면 그 길의 순위, 답변 수, GenRank 원본 링크가 나옵니다.
3. "마지막 역에서 더 이어 가기"로 궁금한 이름까지 길을 잇고, "공유하기"나 "그림으로 저장"으로 건넵니다.
4. 전체 지도로 돌아와 노선을 누르거나 확대합니다. 대분야, 세부 노선, 역 순서로 들어갑니다. 휴대폰에서는 두 손가락으로 벌립니다.
5. 역에서 옆 역을 눌러 계속 걷습니다. 템플스테이에서 명상 앱 마보를 지나 정신건강의학과 노선에 닿습니다.

[GenRank API를 어디에 썼나]
- /categories/{key}/graph: 분야에 속한 이름이 역, 같은 답변에 함께 나온 이름이 옆 역이 됩니다. 두 분야 이상에 있는 이름을 찾아 환승역을 만듭니다. 이 서비스의 중심 데이터입니다.
- /models, /runs: 측정한 AI 서비스와 새 측정 주를 확인합니다.
- /entities/{id}/overview: 측정값을 열 때 최근 순위 흐름을 보여 줍니다.
- /entities/search: 지도에 없는 이름과 별명을 찾습니다.
노선은 한국어 카테고리 554개입니다. 말단 분야 492개 가운데 432개는 미리 읽었고(2026-12-20 주, 환승역 2,106개), 나머지는 누르는 순간 API로 읽습니다. 샘플 데이터는 없습니다.

[연결을 고르는 기준]
양쪽 분야에서 충분히 언급됐는지, 어디에나 나오는 이름은 아닌지, 두 분야가 얼마나 먼지를 따집니다. 함께 나왔다는 사실만 말하고 원인이나 닮음으로 풀이하지 않습니다.

[실행]
npm ci 다음 npm run dev. 키가 없어도 저장된 실제 지도로 움직입니다. GENRANK_API_KEY를 넣으면 미리 읽지 않은 노선과 순위 흐름까지 열립니다. 검증은 npm test, npm run build, npm run e2e입니다.

데이터 출처: GenRank.com
<!-- description:end -->

## 쓴 AI 도구와 남의 자료

기획, 코드, 문서, 시연 영상 제작에 Claude Code(Anthropic)를 썼습니다. 서비스는 생성형 AI를 부르지 않습니다. 글꼴은 IBM Plex Sans KR(SIL OFL)입니다. 라이브러리는 Next.js, React, Tailwind CSS, Zod입니다. 영상의 소리는 코드로 합성했고 남의 음원을 쓰지 않았습니다.

## 유튜브

**제목**: Serendipity: AI가 이어 놓은 세계를 걷는 노선도

**설명**

AI에게 물으면, 전혀 다른 두 분야에서 같은 이름이 나올 때가 있습니다. Serendipity는 그 이름을 환승역으로, 분야를 노선으로 그린 지도입니다. 검색하지 않고 노선과 역을 눌러 가며, 무관해 보이던 것들이 어떻게 이어져 있는지 발견합니다.

열어 보기: https://serendipity-ygty.vercel.app
코드: https://github.com/onyouu/SERENDIPITY

데이터 출처: GenRank.com (2026-12-20 주 측정). 연결과 배치는 Serendipity의 해석입니다.
GenRank 2027 공모전 개발 부문 출품작입니다.

**태그**: Serendipity, GenRank, AI, 노선도, 데이터 시각화, 공모전

## 영상 다시 만들기

```bash
npm run build && npx next start -p 3001      # GENRANK_API_KEY가 있어야 마지막 노선이 열립니다
BASE_URL=http://localhost:3001 node scripts/record-demo.cjs out
python3 scripts/cut-demo.py out demo.mp4     # ffmpeg, numpy
```
