// Records the 1920x1080 demo video against a running Serendipity (local or deployed).
// Usage: BASE_URL=https://<deploy> node scripts/record-demo.cjs
//        then: ffmpeg -i <out>/*.webm -c:v libx264 -pix_fmt yuv420p -crf 20 demo.mp4
// SEED and BRIDGE can be changed so the demo uses fields that exist in the live index.
const { chromium } = require('playwright');
const base = process.env.BASE_URL || 'http://localhost:3000';
const SEED = process.env.SEED || '혼자 공부하는 학생들을 위한 서비스를 만들고 싶어';
const BRIDGE = process.env.BRIDGE || '진화';
const OUT = process.env.OUT || 'demo-video';
async function cap(p, text) {
  await p.evaluate((t) => {
    let el = document.getElementById('__cap');
    if (!el) { el = document.createElement('div'); el.id='__cap';
      el.style.cssText='position:fixed;left:50%;bottom:36px;transform:translateX(-50%);z-index:99999;background:rgba(11,16,32,.88);color:#f8fafc;font:500 30px "IBM Plex Sans KR",sans-serif;padding:14px 28px;border-radius:12px;border:1px solid #2a3557;max-width:1500px;text-align:center;pointer-events:none;transition:opacity .3s';
      }
    (document.querySelector('dialog[open]') || document.body).appendChild(el);
    el.style.opacity = t ? '1' : '0'; if (t) el.textContent = t;
  }, text);
}
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } } });
  const p = await ctx.newPage();
  const t0 = Date.now(); const mark = (l) => console.log(((Date.now()-t0)/1000).toFixed(1), l);
  await p.goto(base + '/'); await p.waitForTimeout(800); mark('landing');
  await cap(p, '새 아이디어는 다른 분야에서 옵니다. 그런데 검색은 늘 가까운 답을 줍니다.');
  await p.waitForTimeout(5000);
  await cap(p, '관심사를 한 문장으로 적어 봅니다.');
  const input = p.getByLabel('관심사나 고민');
  await input.click(); await input.pressSequentially(SEED, { delay: 70 });
  await p.waitForTimeout(600); await p.keyboard.press('Enter');
  await p.getByRole('button', { name: '이 연결로 아이디어 만들기' }).first().waitFor(); mark('explore');
  await p.waitForTimeout(500);
  await cap(p, 'GenRank 분야와 이어지고, 왜 그 분야를 골랐는지 보여 줍니다.');
  await p.waitForTimeout(4500);
  await cap(p, '가운데가 시작 분야, 바깥 고리일수록 먼 분야. 모든 길은 AI 답변에서 측정된 관계입니다.');
  await p.waitForTimeout(6000);
  await cap(p, '다른 시작 분야도 고를 수 있습니다.');
  await p.getByRole('group', { name: '다른 시작 분야' }).getByRole('button').first().click();
  await p.getByRole('button', { name: '이 연결로 아이디어 만들기' }).first().waitFor(); await p.waitForTimeout(3500);
  await cap(p, '연결을 누르면 지도 위에 그 길이 그려집니다.');
  await p.locator('aside ol > li button[aria-pressed]').nth(1).click(); await p.waitForTimeout(2500);
  await p.locator('aside ol > li button[aria-pressed]').nth(0).click(); await p.waitForTimeout(2000);
  await cap(p, '다이얼을 돌리면 걷는 방식 자체가 바뀝니다. 근거 없는 연결은 올라오지 않습니다.');
  await p.getByRole('radio', { name: '익숙한 연결' }).click();
  await p.getByRole('button', { name: '이 연결로 아이디어 만들기' }).first().waitFor(); await p.waitForTimeout(3000);
  await p.getByRole('radio', { name: '예상 밖의 연결' }).click();
  await p.getByRole('button', { name: '이 연결로 아이디어 만들기' }).first().waitFor(); await p.waitForTimeout(5000); mark('dial');
  await cap(p, '멀리 떨어진 두 분야 사이의 길도 찾습니다.');
  const bi = p.getByLabel('이어 볼 분야');
  await bi.scrollIntoViewIfNeeded(); await bi.click(); await bi.pressSequentially(BRIDGE, { delay: 120 });
  await p.getByRole('button', { name: '잇기', exact: true }).click();
  await p.getByRole('button', { name: '이 다리로 아이디어 만들기' }).first().waitFor(); await p.waitForTimeout(6000); mark('bridge');
  await cap(p, '찾은 길은 아이디어 카드가 됩니다.');
  await p.getByRole('button', { name: '이 다리로 아이디어 만들기' }).first().click();
  const dlg = p.getByRole('dialog'); await dlg.waitFor(); await p.waitForTimeout(1200);
  await cap(p, '다시 확인한 관측된 사실과 창의적 해석을 나눠 보여 줍니다.');
  await p.waitForTimeout(5000);
  await dlg.evaluate((d) => d.scrollTo({ top: 520, behavior: 'smooth' })); await p.waitForTimeout(5000);
  await dlg.evaluate((d) => d.scrollTo({ top: 99999, behavior: 'smooth' })); await p.waitForTimeout(1500);
  await cap(p, '노트에 저장하고, 링크나 이미지로 공유할 수 있습니다.');
  await dlg.getByRole('button', { name: '노트에 저장' }).click(); await p.waitForTimeout(2500); mark('card');
  await dlg.getByRole('button', { name: '닫기' }).click();
  await p.goto(base + '/notes'); await cap(p, ''); await p.waitForTimeout(2500);
  await p.goto(base + '/'); await p.waitForTimeout(500);
  await cap(p, 'Serendipity · 찾고 있던 것 너머의 가능성을 발견하다 · 데이터 출처: GenRank.com');
  await p.waitForTimeout(5500); mark('end');
  await ctx.close(); await b.close();
})();
