// Real installed Chrome, supplementing Orca's real-page visual/PCM verification.
// --mute-audio prevents output to the user's speakers; Web Audio itself stays real.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root = process.cwd(),
  out = path.join(root, "evidence");
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--mute-audio"],
});
const result = {
  browser: browser.version(),
  mode: "real Chrome headless, audio muted",
  checks: [],
  layouts: [],
  contrast: {},
  requests: [],
};
const check = (name, value = true) => {
  assert(value, name);
  result.checks.push({ name, ok: true });
};
async function screenshot(page, name) {
  await page.screenshot({
    path: path.join(out, name + ".png"),
    fullPage: true,
  });
}
async function colors(page) {
  return page.evaluate(() => {
    const read = (name) => {
      const e = document.createElement("span");
      e.style.color = `hsl(var(--${name}))`;
      document.body.append(e);
      const c = getComputedStyle(e).color;
      e.remove();
      return c
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
    };
    const lum = (c) =>
      c
        .map((x) => {
          x /= 255;
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        })
        .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => {
      const x = lum(read(a)),
        y = lum(read(b));
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    return {
      foregroundCard: ratio("foreground", "card"),
      mutedCard: ratio("muted-foreground", "card"),
      primaryCard: ratio("primary", "card"),
      primaryAccent: ratio("primary", "accent"),
      primaryButton: ratio("primary-foreground", "primary"),
      destructiveCard: ratio("destructive", "card"),
      background: read("background"),
      card: read("card"),
    };
  });
}
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
  });
  await context.addInitScript(() => {
    const Native = window.AudioContext;
    window.audioContextsCreated = 0;
    window.audioSourcesStarted = 0;
    window.AudioContext = class extends Native {
      constructor(...a) {
        super(...a);
        window.audioContextsCreated++;
      }
      createBufferSource() {
        const source = super.createBufferSource(),
          start = source.start.bind(source);
        source.start = (...a) => {
          window.audioSourcesStarted++;
          window.lastAudioEvidence = {
            samples: source.buffer.length,
            sampleRate: source.buffer.sampleRate,
            nonzero: source.buffer.getChannelData(0).some((x) => x !== 0),
          };
          return start(...a);
        };
        return source;
      }
    };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  page.on("request", (r) => result.requests.push(r.url()));
  await page.goto("http://127.0.0.1:8769/site/index.html");
  check(
    "Chinese title/lang",
    (await page.title()) === "中文离线语音 · Chinese Voca" &&
      (await page.locator("html").getAttribute("lang")) === "zh-CN",
  );
  check(
    "disabled before load",
    await page.getByRole("button", { name: "朗读", exact: true }).isDisabled(),
  );
  await screenshot(page, "desktop-default");
  await page.getByRole("button", { name: "选择本地文件" }).focus();
  await page.keyboard.press("Tab");
  const focus = await page.evaluate(() => ({
    id: document.activeElement.id,
    visible: document.activeElement.matches(":focus-visible"),
    shadow: getComputedStyle(document.activeElement).boxShadow,
  }));
  check(
    "real native keyboard focus ring",
    focus.id === "text" && focus.visible && focus.shadow !== "none",
  );
  result.focus = focus;
  await screenshot(page, "desktop-focus");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  check(
    "keyboard selects second voice with check",
    (await page
      .getByRole("button", { name: /女声二/ })
      .getAttribute("aria-pressed")) === "true",
  );
  await page.getByRole("button", { name: /女声一/ }).click();
  await page.getByRole("button", { name: /女声二/ }).hover();
  await screenshot(page, "desktop-hover");
  for (const width of [1280, 1024, 768]) {
    await page.setViewportSize({ width, height: 1000 });
    const layout = await page.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      buttons: [...document.querySelectorAll("button")].map(
        (b) => b.getBoundingClientRect().height,
      ),
    }));
    check(
      "layout " + width,
      layout.scrollWidth <= layout.width &&
        layout.buttons.every((h) => h >= 32),
    );
    result.layouts.push(layout);
    if (width !== 1280) await screenshot(page, "layout-" + width);
  }
  await page.setViewportSize({ width: 1280, height: 1000 });
  const textarea = page.getByRole("textbox", { name: "朗读内容" });
  await textarea.fill("一行中文\n".repeat(80));
  await textarea.evaluate((e) => {
    e.setSelectionRange(0, 0);
    e.scrollTop = 0;
  });
  for (let i=0;i<20;i++) await textarea.press("ArrowDown");
  result.innerScroll = await textarea.evaluate((e) => ({
    scrollTop: e.scrollTop,
    scrollHeight: e.scrollHeight,
    clientHeight: e.clientHeight,
    selectionStart: e.selectionStart,
  }));
  check("inner textarea keyboard scrolling", result.innerScroll.scrollTop > 0);
  await textarea.fill("你好。");
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const phone = await mobile.newPage();
  await phone.goto("http://127.0.0.1:8769/site/index.html");
  const m = await phone.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    coarse: matchMedia("(pointer:coarse)").matches,
    overscroll: getComputedStyle(document.documentElement).overscrollBehavior,
    buttons: [...document.querySelectorAll("button")].map((b) => ({
      label: b.innerText,
      height: b.getBoundingClientRect().height,
    })),
  }));
  check(
    "390px mobile layout and 44px touch targets",
    m.width === 390 &&
      m.scrollWidth === 390 &&
      m.coarse &&
      m.buttons.every((b) => b.height >= 44),
  );
  check("root overscroll disabled", m.overscroll === "none");
  result.layouts.push(m);
  await screenshot(phone, "mobile-default");
  result.contrast.light = await colors(phone);
  await phone.evaluate(() => document.documentElement.classList.add("dark"));
  await phone.waitForFunction(() => [...document.querySelectorAll("button")].every(e=>e.getAnimations().length===0));
  result.contrast.dark = await colors(phone);
  await screenshot(phone, "mobile-dark");
  for (const [theme, c] of Object.entries(result.contrast))
    for (const [name, value] of Object.entries(c))
      if (typeof value === "number")
        check("contrast " + theme + " " + name, value >= 4.5);
  check(
    "dark card lifted from background",
    result.contrast.dark.card.reduce((a, b) => a + b, 0) >
      result.contrast.dark.background.reduce((a, b) => a + b, 0),
  );
  result.scrollbar = await phone.evaluate(
    () =>
      getComputedStyle(
        document.querySelector("textarea"),
        "::-webkit-scrollbar-thumb",
      ).backgroundColor,
  );
  check("transparent scrollbar thumb", result.scrollbar === "rgba(0, 0, 0, 0)");
  await phone.emulateMedia({ reducedMotion: "reduce" });
  check(
    "reduced motion disables transitions",
    (await phone
      .getByRole("button", { name: /女声一/ })
      .evaluate((e) => getComputedStyle(e).transitionDuration)) === "0s",
  );
  await phone.emulateMedia({ media: "print" });
  check(
    "print hides chrome and editable textarea",
    !(await phone.locator("header").isVisible()) &&
      !(await phone.locator("textarea").isVisible()),
  );
  await mobile.close();
  const names = [
    "model.int8.onnx",
    "voices.bin",
    "tokens.txt",
    "lexicon-zh.txt",
    "engine.js",
    "engine.wasm",
    "bindings.js",
  ];
  const picker = page.locator("input[type=file]");
  await picker.setInputFiles(
    names.map((name) => ({
      name,
      mimeType: "application/octet-stream",
      buffer: Buffer.from("invalid"),
    })),
  );
  await page.getByRole("button", { name: "加载模型", exact: true }).click();
  await page.getByRole("alert").waitFor({ state: "visible" });
  check(
    "wrong resource hashes show a Chinese error",
    (await page.getByRole("alert").innerText()).includes("资源校验或推理失败"),
  );
  await screenshot(page, "resource-error");
  await picker.setInputFiles(
    names.map((name) =>
      path.join(
        root,
        ["engine.js", "engine.wasm", "bindings.js"].includes(name)
          ? "runtime"
          : "private-model",
        name,
      ),
    ),
  );
  await page.getByRole("button", { name: "加载模型", exact: true }).click();
  check(
    "loading disables editing but enables stop",
    (await textarea.isDisabled()) &&
      !(await page
        .getByRole("button", { name: "停止", exact: true })
        .isDisabled()),
  );
  await screenshot(page, "loading");
  await page.getByRole("button", { name: "停止", exact: true }).click();
  check(
    "stop during loading reports cancellation",
    (await page.locator("[role=status]").first().innerText()).includes(
      "已停止",
    ),
  );
  await page.getByRole("button", { name: "加载模型", exact: true }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector("[role=status]")
        .textContent.includes("模型已就绪"),
    null,
    { timeout: 120000 },
  );
  check(
    "real seven-File load enables reading",
    !(await page
      .getByRole("button", { name: "朗读", exact: true })
      .isDisabled()),
  );
  check(
    "no audio context or playback at load",
    await page.evaluate(
      () =>
        window.audioContextsCreated === 0 && window.audioSourcesStarted === 0,
    ),
  );
  check(
    "works without cross-origin isolation",
    await page.evaluate(() => crossOriginIsolated === false),
  );
  await screenshot(page, "loaded");
  await context.route("**/*", (route) => route.abort());
  result.networkBlocked = true;
  await page.getByRole("button", { name: "朗读", exact: true }).click();
  await screenshot(page, "generating");
  await page.getByRole("button", { name: "停止", exact: true }).click();
  check(
    "UI stops inference or active playback",
    (await page.locator("[role=status]").first().innerText()).includes(
      "已停止",
    ),
  );
  const count = await page.evaluate(() => window.audioSourcesStarted);
  await page.getByRole("button", { name: "朗读", exact: true }).click();
  await page.waitForFunction(
    (previous) => window.audioSourcesStarted > previous,
    count,
    { timeout: 120000 },
  );
  result.audio = await page.evaluate(() => window.lastAudioEvidence);
  check(
    "real muted Web Audio plays nonzero 24 kHz generated PCM after offline cancel/reuse",
    result.audio.nonzero &&
      result.audio.samples > 0 &&
      result.audio.sampleRate === 24000,
  );
  await page.getByRole("button", { name: "停止", exact: true }).click();
  await screenshot(page, "stopped-after-playback");
  check(
    "no implicit external HTTP requests",
    result.requests
      .filter((u) => /^https?:/.test(u))
      .every((u) => new URL(u).hostname === "127.0.0.1"),
  );
  result.state = "passed";
  console.log(
    JSON.stringify(
      {
        state: result.state,
        browser: result.browser,
        checks: result.checks.length,
        audio: result.audio,
      },
      null,
      2,
    ),
  );
} catch (e) {
  result.state = "failed";
  result.error = String(e);
  throw e;
} finally {
  fs.writeFileSync(
    path.join(out, "ui-acceptance.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  await browser.close();
}
