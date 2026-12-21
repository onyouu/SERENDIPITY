# 공모전 제출 자료 (초안)

> 최종 제출은 사용자가 검토한 뒤 직접 합니다. 배포 주소, 커밋 URL, 영상 주소는 실제로 만들어진 뒤에 채웁니다.

| 항목 | 값 |
|---|---|
| 작품명 | Serendipity |
| 한 줄 소개 | Discover what you didn't know you were looking for. / 찾고 있던 것 너머의 가능성을 발견하다. |
| 배포 주소 | https://serendipity-ygty.vercel.app |
| GitHub 커밋 URL | https://github.com/onyouu/SERENDIPITY/commit/(제출 시점 전체 SHA) |
| 시연 영상 | https://youtu.be/EI2fsEGK9eE (샘플 데이터로 녹화, 68초) |
| 사용한 AI 도구 | Claude Code (Anthropic): 코드, 문서, 이미지 구성. 서비스 실행 중에는 생성형 AI를 쓰지 않음 |

## 100자 소개
관심사 한 문장을 적으면 GenRank가 측정한 AI 답변 속 관계를 따라 먼 분야까지 걸어가, 근거가 붙은 새 아이디어 카드를 만들어 주는 탐색 엔진입니다.

## 300자 소개
검색과 AI 채팅은 대개 같은 분야 안의 가까운 답을 줍니다. Serendipity는 GenRank.com이 매주 측정하는 "AI 답변에 함께 오른 대상"과 "대상이 순위에 오른 분야"를 길로 삼아, 시작 분야에서 멀지만 실제로 이어진 분야를 찾아 줍니다. 탐색 성향 다이얼이 걷는 방식을 바꾸고, 모든 경로는 서버가 API로 다시 확인합니다. 결과는 관측된 사실과 창의적 해석을 나눈 아이디어 카드로 저장하고 공유할 수 있습니다.

## 700자 소개
새 아이디어는 다른 분야의 경험을 빌려 올 때 생기지만, 검색과 AI 채팅은 대개 같은 분야 안의 가까운 답만 돌려줍니다. 어느 분야가 멀면서도 실제로 이어져 있는지는 알기 어렵습니다.

Serendipity는 GenRank.com의 측정 데이터로 이 문제를 풉니다. 여러 AI 서비스가 같은 답에 함께 언급한 대상, 그리고 한 대상이 순위에 오른 여러 분야는 분야의 경계를 넘는 다리가 됩니다. 사용자가 "혼자 공부하는 학생을 위한 서비스를 만들고 싶어"처럼 한 문장을 적으면, 이어질 분야를 고른 뒤 별자리 지도 위에서 관계를 따라 걷습니다.

탐색 성향 다이얼(익숙한 연결, 균형 잡힌 탐색, 예상 밖의 연결)은 결과의 순서만 바꾸지 않습니다. 열어 볼 대상, 허브 보정, 점수 식의 지수를 바꿔서 걷는 방식 자체를 바꿉니다. 어느 다이얼에서도 근거가 약한 연결은 올라오지 않습니다. 멀리 떨어진 두 분야를 직접 이어 볼 수도 있습니다.

찾은 경로는 아이디어 카드가 됩니다. 카드는 서버가 API로 다시 확인한 관측된 사실(언급 수, 순위, 함께 오른 질문)과 Serendipity가 쓴 창의적 해석을 나눠 보여 줍니다. 생성형 AI를 호출하지 않아 지어낸 사실이 없고, 카드는 노트에 저장하거나 링크와 이미지로 공유할 수 있습니다.

## 자세한 설명

**문제.** 아이디어를 찾는 사람은 검색창이나 AI 채팅에 묻습니다. 돌아오는 답은 질문과 같은 분야 안에 머뭅니다. 다른 분야를 빌려 오고 싶어도 어느 분야가 멀면서 실제로 이어져 있는지 알 방법이 없습니다.

**데이터.** GenRank.com은 여러 AI 서비스에 같은 질문을 던지고, 답에 오른 대상과 함께 언급된 대상, 대상이 순위에 오른 분야를 매주 측정합니다. Serendipity는 이 측정값으로 분야·대상·질문·출처를 잇는 그래프를 만듭니다. 쓰는 API는 `/categories`, `/categories/{key}/graph`, `/categories/{key}/questions`, `/entities/{id}/overview`, `/entities/search`, `/models`, `/runs`입니다.

**방법.** 다이얼에 따라 열어 볼 대상을 고르고, 두 걸음 확장한 그래프에서 허브를 보정한 개인화 PageRank를 돌립니다. 근거가 가장 강한 경로를 찾은 뒤 관련성, 분류 체계상 새로움, 큰 분야를 건너는 정도, 근거, 허브 보정을 곱한 점수로 순위를 매깁니다. 경로에는 관측된 관계만 쓰고, 카드를 만들 때 서버가 API로 다시 확인합니다.

**결과.** 샘플 데이터 비교 평가에서 다이얼을 '예상 밖'으로 두면 다른 큰 분야 도달률이 80%에서 100%로 오르고, 근거 확보율은 96% 이상을 유지했습니다. 키워드 검색은 관측 경로가 있는 결과가 20%였습니다. 실제 데이터 결과는 키를 받은 뒤 다시 측정합니다.

**정직성.** 사실과 해석을 나눠 표시합니다. 함께 언급되었다는 것이 인과나 유사성을 뜻하지 않는다고 카드에 적습니다. 입력 문장은 저장하지 않습니다.

## English description

Serendipity is an exploration engine for ideas that live outside your own field. Type one sentence about what you care about. Serendipity maps it to GenRank.com categories, then walks the relations GenRank measures every week: entities that AI services mention together in the same answer, and the other categories each entity ranks in. Those relations become bridges between distant fields.

An exploration dial (familiar / balanced / unexpected) changes how the walk is done, not just the order of results: which entities are opened, how hubs are discounted, and the exponents of the scoring formula. Evidence keeps full weight at every setting, so far-away suggestions are never unsupported. You can also ask for paths between two distant fields.

Every path is re-verified against the API on the server before it becomes an idea card. The card separates observed facts (mention counts, ranks, the measured questions where two entities appeared together) from a clearly labelled creative interpretation. No generative AI runs at request time. Data source: GenRank.com.

## 30초 영상 대본

| 시간 | 화면 | 말/자막 |
|---|---|---|
| 0–5초 | 첫 화면, 별자리 배경 | 검색은 늘 가까운 답을 줍니다. |
| 5–12초 | 문장 입력 → 지도가 그려짐 | 혼자 공부하는 학생을 위한 서비스. Serendipity는 AI 답변 속 관계를 따라 걷습니다. |
| 12–20초 | 다이얼을 '예상 밖의 연결'로 | 다이얼을 돌리면 더 먼 분야로 건너갑니다. 모든 길은 GenRank가 측정한 관계입니다. |
| 20–27초 | 아이디어 카드 | 관측된 사실과 창의적 해석을 나눈 아이디어 카드. |
| 27–30초 | 로고, 출처 | 찾고 있던 것 너머의 가능성. 데이터 출처: GenRank.com |

## 1분 영상 대본

| 시간 | 화면 | 말/자막 |
|---|---|---|
| 0–8초 | 첫 화면 | 새 아이디어는 다른 분야에서 옵니다. 그런데 검색과 AI 채팅은 같은 분야 안의 답만 줍니다. |
| 8–18초 | 문장 입력, 씨앗 후보와 고른 이유 | 한 문장을 적으면 GenRank 분야와 이어 줍니다. 왜 이 분야를 골랐는지도 보여 줍니다. |
| 18–30초 | 지도와 경로 애니메이션, 발견 목록 | 가운데가 시작 분야, 바깥 고리일수록 먼 분야. 학습 이론에서 간격 반복, 듀오링고를 거쳐 스킬 개발로 건너갑니다. 숫자는 모두 AI 답변에서 측정된 값입니다. |
| 30–38초 | 다이얼 전환, 새로 나타난 분야 | 다이얼은 걷는 방식 자체를 바꿉니다. 멀리 가도 근거 없는 연결은 올라오지 않습니다. |
| 38–46초 | 두 분야 잇기 (학습 → 진화) | 멀리 떨어진 두 분야 사이의 길도 찾습니다. |
| 46–55초 | 아이디어 카드, 노트 저장, 공유 | 길은 아이디어 카드가 됩니다. 서버가 다시 확인한 사실과, 그 위에 쓴 해석을 나눠서. |
| 55–60초 | 로고 | Serendipity. 찾고 있던 것 너머의 가능성을 발견하다. 데이터 출처: GenRank.com |

## SNS 소개 문구

> 검색은 늘 가까운 답을 줍니다. Serendipity는 GenRank.com이 측정한 AI 답변 속 관계를 따라 먼 분야까지 걸어가, 근거가 붙은 아이디어 카드를 만들어 줍니다. 다이얼 하나로 '익숙한 연결'부터 '예상 밖의 연결'까지. https://serendipity-ygty.vercel.app

## GitHub 저장소 소개 (About)

> Exploration engine that walks AI-answer relations measured by GenRank.com to find distant but evidenced connections, and turns them into idea cards. Next.js · TypeScript.

주제(topics): `genrank`, `nextjs`, `graph`, `serendipity`, `idea-generation`, `pagerank`
