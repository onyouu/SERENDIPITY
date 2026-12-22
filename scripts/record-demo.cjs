/**
 * Films the demo from the running site. Needs Playwright and ffmpeg.
 *   npm run build && npx next start -p 3001 &   BASE_URL=http://localhost:3001 node scripts/record-demo.cjs out/
 * Real screens, real data: only the cursor and the caption strip are added.
 */
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const BASE = process.env.BASE_URL ?? "http://localhost:3001";
const OUT = process.argv[2] ?? "demo-video";
const ONLY = process.argv[3];
const STRIP = 92;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (...args) => execFileSync("ffmpeg", ["-y", "-v", "error", ...args], { stdio: "inherit" });

/** Records what the page paints, with the time of every frame. */
async function film(page, name, size, act) {
  const dir = join(OUT, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const file = `${String(frames.length).padStart(5, "0")}.jpg`;
    writeFileSync(join(dir, file), Buffer.from(data, "base64"));
    frames.push({ file, at: metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  const start = Date.now() / 1000;
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, maxWidth: size[0], maxHeight: size[1] });
  await act(cdp);
  const end = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (frames[i + 1]?.at ?? end) - (i ? f.at : Math.min(start, f.at))).toFixed(4)}`);
  writeFileSync(join(dir, "list.txt"), `${list.join("\n")}\nfile '${frames[frames.length - 1].file}'\n`);
  run("-f", "concat", "-i", join(dir, "list.txt"), "-vf", `scale=${size[0]}:${size[1]}:flags=lanczos,fps=30`, "-c:v", "libx264", "-crf", "14", "-preset", "veryfast", "-pix_fmt", "yuv420p", join(OUT, `${name}.mp4`));
  console.log(name, frames.length, "frames", (end - start).toFixed(1), "s");
}

const dress = (strip, cursor) => {
  const css = document.createElement("style");
  css.textContent = `
    .explorer{height:calc(100dvh - ${strip}px)!important}
    #strip{position:fixed;left:0;right:0;bottom:0;height:${strip}px;background:#14171c;color:#fff;display:flex;align-items:center;gap:18px;padding:0 34px;font:700 27px/1.3 var(--font-sans);z-index:99;word-break:keep-all}
    #strip i{flex:none;width:22px;height:22px;border-radius:50%;background:#ffd400;border:5px solid #fff}
    #strip span{transition:opacity .25s}
    #hand{position:fixed;left:0;top:0;z-index:100;pointer-events:none;filter:drop-shadow(0 2px 3px #0006)}
    .tap{position:fixed;z-index:98;width:20px;height:20px;margin:-10px;border-radius:50%;border:4px solid #14171c;pointer-events:none;animation:tap .5s forwards}
    @keyframes tap{to{transform:scale(3.2);opacity:0}}`;
  document.head.append(css);
  const bar = Object.assign(document.createElement("div"), { id: "strip", innerHTML: "<i></i><span></span>" });
  document.documentElement.append(bar);
  if (!cursor) return;
  const hand = Object.assign(document.createElement("div"), { id: "hand", innerHTML: '<svg width="30" height="36" viewBox="0 0 20 24"><path d="M2 1v18l5-4.6 3.4 7.6 3.2-1.4-3.4-7.4H17z" fill="#fff" stroke="#14171c" stroke-width="1.6"/></svg>' });
  document.documentElement.append(hand);
  addEventListener("mousemove", (e) => (hand.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 1}px)`), true);
  addEventListener("mousedown", (e) => {
    const t = Object.assign(document.createElement("div"), { className: "tap" });
    t.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
    document.documentElement.append(t);
    setTimeout(() => t.remove(), 600);
  }, true);
};
const say = async (page, text) => {
  await page.evaluate(() => (document.querySelector("#strip span").style.opacity = 0));
  await sleep(220);
  await page.evaluate((t) => Object.assign(document.querySelector("#strip span"), { textContent: t }).style.opacity = 1, text);
};

async function desktop(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  let at = [980, 560];
  const move = async (x, y, ms = 650) => {
    const n = Math.max(8, Math.round(ms / 16));
    const [x0, y0] = at;
    const t0 = Date.now();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      await page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e);
      await sleep(Math.max(0, t0 + t * ms - Date.now()));
    }
    at = [x, y];
  };
  const to = async (target, ms) => {
    await target.scrollIntoViewIfNeeded();
    const b = await target.boundingBox();
    await move(b.x + Math.min(b.width / 2, 120), b.y + b.height / 2, ms);
  };
  const press = async (target, ms) => {
    await to(target, ms);
    await sleep(180);
    await page.mouse.down();
    await sleep(70);
    await page.mouse.up();
  };
  const map = page.getByRole("group", { name: /노선도$/ });
  const line = (name) => map.getByRole("link", { name: `${name} 노선으로 들어가기`, exact: true });
  const stop = (name) => map.getByRole("link", { name: new RegExp(`^${name}(,|$)`) }).first();
  const h1 = (t) => page.getByRole("heading", { level: 1, name: t }).waitFor();
  const panel = page.getByRole("complementary");

  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(`(${dress})(${STRIP}, true)`);
  await page.evaluate((t) => (document.querySelector("#strip span").textContent = t), "AI에게 물으면, 전혀 다른 두 분야에서 같은 이름이 나올 때가 있습니다.");
  await page.mouse.move(...at);
  await sleep(500);

  await film(page, "desktop", [1920, 1080], async () => {
    await sleep(3200);
    await say(page, "Serendipity는 그 이름을 환승역으로, 분야를 노선으로 그린 지도입니다.");
    await to(line("콘텐츠 및 미디어"));
    await sleep(900);
    await to(line("활동 및 실천"), 900);
    await sleep(700);
    await say(page, "검색하지 않고, 노선을 눌러 들어갑니다.");
    await press(line("이벤트 및 경험"), 500);
    await h1("이벤트 및 경험");
    await sleep(1500);
    await press(line("라이프 이벤트 및 경험"));
    await h1("라이프 이벤트 및 경험");
    await sleep(1500);
    await press(stop("템플스테이"));
    await h1("템플스테이");
    await say(page, "템플스테이는 라이프 이벤트 분야에도, 종교 활동 분야에도 나옵니다.");
    await sleep(3000);
    await say(page, "옆 역으로 계속 가면 명상 앱을 지나 정신건강의학과에 닿습니다.");
    await press(stop("마보"));
    await h1("마보");
    await sleep(2300);
    await press(panel.getByRole("link", { name: "트로스트", exact: true }).first());
    await h1("트로스트");
    await sleep(2000);
    await press(page.getByRole("navigation", { name: "지금 있는 곳" }).getByRole("link", { name: "전체 지도" }));
    await h1("AI가 이어 놓은 세계");
    await say(page, "오늘의 발견은 같은 노선에 한 번도 함께 있지 않은 두 이름을 날마다 잇습니다.");
    await sleep(2200);
    await press(page.getByRole("link", { name: "이 길을 지도에서 보기" }));
    await page.waitForURL(/\/path\//);
    await sleep(2800);
    await say(page, "모든 연결에 GenRank.com이 잰 순위와 답변 수, 원본 링크가 붙습니다.");
    await press(page.getByText("GenRank 측정값 보기"));
    await sleep(500);
    for (let i = 0; i < 22; i++) {
      await page.mouse.wheel(0, 14);
      await sleep(16);
    }
    await sleep(2600);
    await say(page, "궁금한 이름을 직접 골라 이어 볼 수도 있습니다.");
    await press(page.getByRole("button", { name: "마지막 역에서 더 이어 가기" }));
    await sleep(500);
    await page.keyboard.type("서도호", { delay: 130 });
    await sleep(900);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("h1").textContent.includes("서도호"));
    await move(560, 560, 600);
    await sleep(2800);
    await say(page, "찾은 길은 주소로 보내거나 그림으로 저장합니다.");
    await press(page.getByRole("button", { name: "공유하기" }));
    await sleep(1900);
    await say(page, "미리 읽지 않은 노선은 누르는 순간 GenRank API에서 역을 불러옵니다.");
    await press(page.getByRole("combobox").first());
    await page.keyboard.type("노동 전문 변호사", { delay: 90 });
    await sleep(900);
    await page.keyboard.press("Enter");
    await h1("노동 전문 변호사");
    await move(700, 600, 500);
    await sleep(2800);
  });
  await context.close();
}

async function phone(browser) {
  const context = await browser.newContext({ viewport: { width: 400, height: 820 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await sleep(400);
  const map = page.getByRole("group", { name: /노선도$/ });
  await film(page, "phone", [800, 1640], async (cdp) => {
    const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const glide = async (n, f) => {
      await touch("touchStart", f(0));
      for (let i = 1; i <= n; i++) {
        await touch("touchMove", f(i / n));
        await sleep(16);
      }
      await touch("touchEnd", []);
    };
    await sleep(1000);
    await glide(45, (t) => [[310 - 190 * t, 260 + 20 * t]]);
    await sleep(500);
    await glide(40, (t) => [[200 - 25 - 45 * t, 230], [200 + 25 + 45 * t, 230]]);
    await sleep(900);
    const b = await map.getByRole("link", { name: /^템플스테이/ }).boundingBox();
    if (b && b.x > 0 && b.x < 390 && b.y < 500) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    else await map.getByRole("link", { name: /환승역/ }).first().dispatchEvent("click");
    await page.waitForURL(/station/);
    await sleep(1500);
    await glide(40, (t) => [[200, 760 - 230 * t]]);
    await sleep(1600);
  });
  await context.close();
}

/** Still pictures drawn with the type of the site: the frame around the phone, and the end. */
async function cards(browser) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
  const strip = (t) => `<div style="position:absolute;left:0;right:0;bottom:0;height:123px;background:#14171c;color:#fff;display:flex;align-items:center;gap:24px;padding:0 45px;font:700 36px var(--font-sans)"><i style="width:29px;height:29px;border-radius:50%;background:#ffd400;border:7px solid #fff;box-sizing:content-box"></i>${t}</div>`;
  const track = (color, y) => `<div style="position:absolute;left:0;right:0;top:${y}px;height:22px;background:${color}"></div>`;
  const draw = async (name, html) => {
    await page.evaluate((h) => (document.body.innerHTML = `<div style="position:fixed;inset:0;font-family:var(--font-sans);color:#14171c">${h}</div>`), html);
    await page.evaluate(() => { document.documentElement.style.background = document.body.style.background = "transparent"; });
    await page.screenshot({ path: join(OUT, `${name}.png`), omitBackground: true });
  };
  // The shadow outside the rounded box paints the ground, so the box itself stays a hole.
  await draw("phone-frame", `<div style="position:absolute;inset:0;overflow:hidden">
    <div style="position:absolute;left:1180px;top:42px;width:432px;height:886px;border-radius:44px;box-shadow:0 0 0 12px #14171c,0 0 0 3000px #f3f5f4"></div>
    <div style="position:absolute;left:150px;top:300px;font-weight:700;font-size:76px;line-height:1.25;letter-spacing:-.02em">휴대폰에서는<br>손가락으로 걷습니다</div>
    <div style="position:absolute;left:150px;top:540px;font-size:36px;line-height:1.6;color:#454c57">끌어서 둘러보고, 벌려서 들어가고,<br>눌러서 역에 내립니다.</div></div>${strip("자기 전이나 이동 중 몇 분, 모르는 세상을 구경하고 싶을 때 엽니다.")}`);
  await draw("end", `<div style="position:absolute;inset:0;background:#fff"></div>${track("#1d4ed8", 742)}
    <div style="position:absolute;left:0;top:742px;width:620px;height:22px;background:#be185d"></div>
    <div style="position:absolute;left:584px;top:717px;width:72px;height:72px;border-radius:50%;background:#ffd400;border:14px solid #14171c;box-sizing:border-box"></div>
    <div style="position:absolute;left:150px;top:230px;font-weight:700;font-size:150px;letter-spacing:-.03em">Serendipity</div>
    <div style="position:absolute;left:156px;top:450px;font-size:50px;color:#454c57">무관해 보이던 것들은 이렇게 이어져 있었습니다</div>
    <div style="position:absolute;left:156px;top:560px;font-weight:700;font-size:44px">serendipity-ygty.vercel.app</div>
    <div style="position:absolute;left:156px;top:850px;font-size:30px;color:#626a76">출처: GenRank.com, 2026-12-20 주 측정. 연결과 배치는 Serendipity의 해석입니다.</div>`);
  await page.close();
}

(async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const parts = { desktop, phone, cards };
  await Promise.all(Object.keys(parts).filter((p) => !ONLY || ONLY.includes(p)).map((p) => parts[p](browser)));
  await browser.close();
})();
