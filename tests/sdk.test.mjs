import { test } from "node:test";
import assert from "node:assert/strict";
import { ChineseVoca, voices } from "../src/sdk.js";
class WorkerStub {
  constructor() {}
  postMessage(m) {
    this.message = m;
  }
  terminate() {
    this.terminated = true;
  }
  reply(data) {
    this.onmessage({ data });
  }
}
globalThis.Worker = WorkerStub;
const make = () =>
  new ChineseVoca({
    workerUrl: new Blob(["worker code"], { type: "text/javascript" }),
  });
const resources = Object.fromEntries(
  ["engine", "wasm", "bindings", "model", "voices", "tokens", "lexicon"].map(
    (k) => [k, new Blob(["bytes"])],
  ),
);
test("voice mapping is frozen and retains upstream indices", () => {
  assert.deepEqual(
    voices.map((v) => v.speaker),
    [3, 4, 59],
  );
  assert.throws(() => (voices[0].speaker = 99));
});
test("invalid parameters are rejected before creating a Worker", async () => {
  const sdk = make();
  for (const [text, options, code] of [
    ["", {}, "INVALID_TEXT"],
    ["你", { voice: "fake" }, "INVALID_VOICE"],
    ["你", { speed: NaN }, "INVALID_SPEED"],
    ["你", { maxDuration: 121 }, "INVALID_DURATION"],
  ])
    await assert.rejects(sdk.synthesize(text, options), (e) => e.code === code);
  assert.equal(sdk.worker, null);
});
test("concurrency, cancel and reload use distinct Workers", async () => {
  const sdk = make();
  const first = sdk.load(resources);
  const w = sdk.worker;
  await assert.rejects(sdk.load(resources), (e) => e.code === "BUSY");
  const rejection = assert.rejects(first, (e) => e.code === "CANCELLED");
  sdk.cancel();
  await rejection;
  assert.equal(w.terminated, true);
  const second = sdk.load(resources);
  sdk.worker.reply({ type: "loaded", sampleRate: 24000, speakers: 103 });
  await second;
  assert.notEqual(sdk.worker, w);
  await sdk.dispose();
  await sdk.dispose();
  assert.equal(sdk.resources, null);
});
test("cancel in sentence callback cannot silently recreate a Worker", async () => {
  const sdk = make();
  const load = sdk.load(resources);
  sdk.worker.reply({ type: "loaded", sampleRate: 24000, speakers: 103 });
  await load;
  const audio = sdk.synthesize("你好。再见。", {
    onSentence: () => sdk.cancel(),
  });
  const rejection = assert.rejects(audio, (e) => e.code === "CANCELLED");
  sdk.worker.reply({
    type: "audio",
    pcm: new Float32Array(24000),
    sampleRate: 24000,
  });
  await rejection;
  assert.equal(sdk.worker, null);
});
test("duration overflow fails without returning oversized output", async () => {
  const sdk = make();
  const p = sdk.load(resources);
  sdk.worker.reply({ type: "loaded", sampleRate: 24000, speakers: 103 });
  await p;
  const audio = sdk.synthesize("你好", { maxDuration: 1 });
  const rejected = assert.rejects(audio, (e) => e.code === "DURATION_LIMIT");
  sdk.worker.reply({
    type: "audio",
    pcm: new Float32Array(24001),
    sampleRate: 24000,
  });
  await rejected;
  await sdk.dispose();
});
test("immediate load after cancel is not cancelled by the previous load's rejection", async () => {
  const sdk = make();
  const first = sdk.load(resources);
  const oldWorker = sdk.worker;
  const rejected = assert.rejects(first, (e) => e.code === "CANCELLED");
  sdk.cancel();
  const second = sdk.load(resources);
  const replacement = sdk.worker;
  oldWorker.reply({ type: "error", message: "stale message" });
  replacement.reply({ type: "loaded", sampleRate: 24000, speakers: 103 });
  await second;
  await rejected;
  assert.equal(sdk.worker, replacement);
  assert.equal(sdk.state, "ready");
  await sdk.dispose();
});
test("speak uses a mono 24 kHz Web Audio buffer and cancel stops it", async () => {
  const original = globalThis.AudioContext;
  let source,
    buffer,
    closed = 0;
  globalThis.AudioContext = class {
    state = "running";
    destination = {};
    async resume() {}
    createBuffer(channels, length, rate) {
      buffer = {
        channels,
        length,
        rate,
        copyToChannel(data, channel) {
          this.copied = data;
          this.channel = channel;
        },
      };
      return buffer;
    }
    createBufferSource() {
      source = {
        connect(target) {
          this.target = target;
        },
        start() {
          this.started = true;
        },
        stop() {
          this.stopped = true;
        },
        disconnect() {
          this.disconnected = true;
        },
      };
      return source;
    }
    async close() {
      this.state = "closed";
      closed++;
    }
  };
  try {
    const sdk = make(),
      load = sdk.load(resources);
    sdk.worker.reply({ type: "loaded", sampleRate: 24000, speakers: 103 });
    await load;
    const speech = sdk.speak("你好。");
    await Promise.resolve();
    await assert.rejects(sdk.speak("再见。"), (e) => e.code === "BUSY");
    sdk.worker.reply({
      type: "audio",
      pcm: new Float32Array(24000),
      sampleRate: 24000,
    });
    await speech;
    assert.equal(buffer.channels, 1);
    assert.equal(buffer.rate, 24000);
    assert.equal(buffer.channel, 0);
    assert.equal(source.started, true);
    sdk.cancel();
    assert.equal(source.stopped, true);
    assert.equal(source.disconnected, true);
    await Promise.all([sdk.dispose(), sdk.dispose()]);
    assert.equal(closed, 1);
  } finally {
    globalThis.AudioContext = original;
  }
});
test("verified URL resource cache does not settle load or mutate caller resources", async () => {
  const sdk=make(),input={...resources,model:{url:"https://example.invalid/model"}},cached=new Blob(["model"]);
  const load=sdk.load(input);
  sdk.worker.reply({type:"resource",key:"model",blob:cached});
  assert.equal(sdk.resources.model,cached);assert.equal(input.model.url,"https://example.invalid/model");assert.equal(sdk.state,"loading");assert(sdk.pending);
  sdk.worker.reply({type:"loaded",sampleRate:24000,speakers:103});await load;
  sdk.cancel();const again=sdk.load(sdk.resources);assert.equal(sdk.worker.message.payload.model,cached);
  sdk.worker.reply({type:"loaded",sampleRate:24000,speakers:103});await again;await sdk.dispose();
});
