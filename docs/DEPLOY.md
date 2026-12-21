# 배포와 시연 영상

## 1. Vercel 배포 (저장소 주인이 직접)

복제(clone)가 아니라 **이 저장소를 그대로 가져오기(import)** 해야 제출 커밋 URL이 `onyouu/SERENDIPITY`에 남습니다.

1. https://vercel.com/new/import?s=https://github.com/onyouu/SERENDIPITY 를 엽니다. GitHub 계정으로 로그인하고, 저장소 접근을 묻으면 `SERENDIPITY`만 허용합니다.
2. Framework Preset은 Next.js로 자동 인식됩니다. 빌드 설정은 바꾸지 않습니다.
3. **Environment Variables**에 두 개를 넣습니다.
   - `GENRANK_API_KEY` = 발급받은 `grk_…` 키 (서버에서만 쓰이며 브라우저로 나가지 않습니다)
   - `GENRANK_LANGUAGE` = `ko`
4. Deploy를 누릅니다. 끝나면 `https://<프로젝트>.vercel.app` 주소가 생깁니다.
5. 그 주소를 `NEXT_PUBLIC_SITE_URL`에도 넣고 Redeploy 하면 공유 이미지 주소가 정확해집니다. (넣지 않아도 Vercel 기본 주소를 씁니다.)

확인: 화면 아래의 데이터 표시가 "샘플 데이터"가 아니라 GenRank 주차로 바뀌면 실제 API를 쓰는 중입니다.

## 2. 실제 데이터 확인

```bash
GENRANK_API_KEY=grk_... npm run eval   # docs/evaluation-live.json 생성
```

## 3. 시연 영상 다시 찍기

```bash
BASE_URL=https://<배포 주소> node scripts/record-demo.cjs
ffmpeg -i demo-video/*.webm -c:v libx264 -pix_fmt yuv420p -crf 20 serendipity-demo.mp4
```

실제 색인에 없는 분야명이면 `SEED`, `BRIDGE` 환경변수로 바꿉니다.

## 4. YouTube 업로드 (계정 주인이 직접)

- 공개 범위: **공개** 또는 **일부 공개** (심사위원이 로그인 없이 볼 수 있어야 함)
- 제목: `Serendipity — 찾고 있던 것 너머의 가능성을 발견하다 | GenRank 공모전 2027 개발 부문`
- 설명:

```
관심사 한 문장에서 출발해, AI 답변 속에서 실제로 측정된 관계만 따라 먼 분야까지 걸어가고, 두 분야를 잇는 다리를 찾아 아이디어 카드로 만드는 탐험 도구입니다.

서비스: <배포 주소>
코드: https://github.com/onyouu/SERENDIPITY
데이터 출처: GenRank.com
화면 자막과 녹화는 Playwright로 자동 생성했고, 음악은 쓰지 않았습니다.
```

- 썸네일: `docs/images/video-thumbnail.png`
