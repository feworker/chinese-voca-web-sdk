// Run on a locally served test page. Does not create an AudioContext or play sound.
import { ChineseVoca } from "../dist/sdk.js";
window.acceptance = {
  userAgent: navigator.userAgent,
  tests: [],
  state: "initial",
};
const report = (name, value) =>
  window.acceptance.tests.push({ name, ...value });
const sdk = new ChineseVoca({
  workerUrl: new URL("../dist/worker.js", import.meta.url),
});
window.testSDK = sdk;
let resources;
window.prepareAcceptance = async () => {
  try {
    resources = {};
    for (const [key, p] of Object.entries({
      engine: "runtime/engine.js",
      wasm: "runtime/engine.wasm",
      bindings: "runtime/bindings.js",
      model: "private-model/model.int8.onnx",
      voices: "private-model/voices.bin",
      tokens: "private-model/tokens.txt",
      lexicon: "private-model/lexicon-zh.txt",
    }))
      resources[key] = await (await fetch("../" + p)).blob();
    sdk.workerUrl = await (await fetch("../dist/worker.js")).blob();
    const start = performance.now();
    await sdk.load(resources);
    report("load", { ok: true, elapsedMs: performance.now() - start });
    window.acceptance.state = "loaded";
  } catch (e) {
    window.acceptance.state = "error";
    report("load", { ok: false, error: String(e) });
  }
};
window.runAcceptance = async () => {
  try {
    for (const voice of ["zf_001", "zf_002", "zm_010"]) {
      const a = await sdk.synthesize("你好。", { voice });
      report("real-voice-" + voice, {
        ok: a.pcm.some((x) => x !== 0) && a.sampleRate === 24000,
        samples: a.pcm.length,
        sampleRate: a.sampleRate,
        elapsedMs: a.elapsedMs,
        signature: Array.from(a.pcm.slice(1000, 1008)),
      });
    }
    for (const [name, text, options] of [
      ["invalid-text", "", {}],
      ["invalid-speed", "你好", { speed: 0 }],
      ["invalid-voice", "你好", { voice: "unknown" }],
    ]) {
      try {
        await sdk.synthesize(text, options);
        report(name, { ok: false });
      } catch (e) {
        report(name, { ok: true, code: e.code });
      }
    }
    const running = sdk.synthesize("今天我们一起来阅读中文。");
    const handled = running.catch((e) => e.code);
    try {
      await sdk.synthesize("你好");
      report("concurrent", { ok: false });
    } catch (e) {
      report("concurrent", { ok: e.code === "BUSY", code: e.code });
    }
    sdk.cancel();
    report("cancel", {
      ok: (await handled) === "CANCELLED",
      workerTerminated: sdk.worker === null,
    });
    const again = await sdk.synthesize("你好。", { voice: "zf_002" });
    report("reuse-after-cancel", {
      ok: again.pcm.length > 0,
      samples: again.pcm.length,
    });
    await sdk.load(resources);
    await sdk.load(resources);
    report("repeat-load", { ok: sdk.state === "ready" });
    await sdk.dispose();
    await sdk.dispose();
    report("repeat-dispose", {
      ok: sdk.worker === null && sdk.resources === null,
    });
    await sdk.load(resources);
    const a = await sdk.synthesize("再见。");
    report("reload-after-dispose", { ok: a.pcm.length > 0 });
    await sdk.dispose();
    window.acceptance.state = "done";
  } catch (e) {
    report("uncaught", { ok: false, error: String(e), stack: e.stack });
    window.acceptance.state = "error";
  }
};
