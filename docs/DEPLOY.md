# 배포와 매주 갱신

## Vercel

1. 저장소를 Vercel에 연결합니다. 빌드 설정은 바꾸지 않습니다.
2. Project Settings → Environment Variables에 `GENRANK_API_KEY`를 넣고 다시 배포합니다.

지도(`data/atlas.json`)는 저장소에 들어 있어 키가 없어도 실제 데이터로 움직입니다. 키가 있으면 세 가지가 더해집니다.

- 미리 읽지 않은 노선을 열 때 역을 바로 불러오기
- 역의 측정값에서 보는 최근 순위 흐름
- 지도에 없는 이름이나 별명 찾기 (예: BTS)

공유 이미지의 주소는 Vercel이 정한 배포 주소를 씁니다. 다른 도메인을 쓰면 `NEXT_PUBLIC_SITE_URL`에 적습니다.

## 매주 갱신

`.github/workflows/atlas.yml`이 월요일과 수요일 새벽에 새 순위가 나왔는지 봅니다. 새 주가 있거나 지난번에 다 읽지 못했으면 모든 분야를 약 500번 호출해 지도를 다시 만들고, 테스트와 빌드가 통과하면 커밋합니다. 그러면 Vercel이 새로 배포합니다.

저장소의 Settings → Secrets and variables → Actions에 `GENRANK_API_KEY`를 넣어야 돌아갑니다. 바로 돌려 보려면 Actions → Weekly atlas → Run workflow를 누릅니다.

직접 돌릴 때는 이렇게 합니다. 분당 30회 한도를 지키느라 18분쯤 걸리고, 멈추면 이어서 합니다.

```bash
GENRANK_API_KEY=grk_... npm run atlas && npm run plan
```
