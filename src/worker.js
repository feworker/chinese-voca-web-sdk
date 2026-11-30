// SPDX-License-Identifier: Apache-2.0
// Classic Worker: Emscripten single-thread SIMD runtime, explicit byte resources.
let tts = null,
  urls = [];
const EXPECTED = {}; // Replaced by build with resource-lock.json hashes.
const LIMIT = 256 * 1024 * 1024;
async function bytes(input, key) {
  let data;
  const knownSize = input instanceof Blob ? input.size : input?.byteLength;
  self.postMessage({
    type: "progress",
    stage: "load",
    resource: key,
    loaded: 0,
    total: knownSize || null,
  });
  if (input instanceof Blob) {
    if (input.size > LIMIT) throw Error(`${key}: resource too large`);
    data = new Uint8Array(await input.arrayBuffer());
  } else if (input instanceof ArrayBuffer) data = new Uint8Array(input);
  else if (ArrayBuffer.isView(input))
    data = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  else if (input && typeof input.url === "string") {
    const response = await fetch(input.url);
    if (!response.ok) throw Error(`${key}: HTTP ${response.status}`);
    const size = Number(response.headers.get("content-length"));
    if (size > LIMIT) throw Error(`${key}: resource too large`);
    const reader = response.body.getReader(),
      chunks = [];
    let count = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.length;
      if (count > LIMIT) {
        await reader.cancel();
        throw Error(`${key}: resource too large`);
      }
      chunks.push(value);
      self.postMessage({
        type: "progress",
        stage: "load",
        resource: key,
        loaded: count,
        total: size || null,
      });
    }
    data = new Uint8Array(count);
    let i = 0;
    for (const chunk of chunks) {
      data.set(chunk, i);
      i += chunk.length;
    }
  } else throw Error(`${key}: expected Blob, bytes, or explicit {url, sha256}`);
  if (!data.length || data.length > LIMIT)
    throw Error(`${key}: invalid resource size`);
  const hash = EXPECTED[key] || input?.sha256;
  if (hash) {
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    if (digest !== hash.toLowerCase()) throw Error(`${key}: SHA-256 mismatch`);
  }
  self.postMessage({
    type: "progress",
    stage: "load",
    resource: key,
    loaded: data.length,
    total: data.length,
  });
  if (input && typeof input.url === "string") self.postMessage({type:"resource",key,blob:new Blob([data])});
  return data;
}
self.onmessage = async ({ data: { type, payload } }) => {
  try {
    if (type === "load") {
      const files = {};
      let total = 0;
      for (const key of [
        "engine",
        "wasm",
        "bindings",
        "model",
        "voices",
        "tokens",
        "lexicon",
      ]) {
        files[key] = await bytes(payload[key], key);
        total += files[key].length;
        if (total > 350 * 1024 * 1024)
          throw Error("Total resource limit is 350 MiB");
      }
      const wasm = files.wasm;
      delete files.wasm;
      self.postMessage({ type: "progress", stage: "initialize" });
      self.Module = {
        wasmBinary: wasm,
        print: () => {},
        printErr: () => {},
        onAbort: (message) =>
          self.postMessage({
            type: "error",
            code: "WASM_ABORT",
            message: String(message),
          }),
        onRuntimeInitialized() {
          try {
            for (const [key, name] of Object.entries({
              model: "model.onnx",
              voices: "voices.bin",
              tokens: "tokens.txt",
              lexicon: "lexicon.txt",
            })) {
              FS.writeFile("/" + name, files[key]);
              delete files[key];
            }
            tts = createOfflineTts(Module, {
              offlineTtsModelConfig: {
                offlineTtsKokoroModelConfig: {
                  model: "/model.onnx",
                  voices: "/voices.bin",
                  tokens: "/tokens.txt",
                  lexicon: "/lexicon.txt",
                },
                numThreads: 1,
                provider: "cpu",
                debug: 0,
              },
              maxNumSentences: 1,
            });
            for (const name of [
              "model.onnx",
              "voices.bin",
              "tokens.txt",
              "lexicon.txt",
            ])
              FS.unlink("/" + name);
            if (tts.sampleRate !== 24000 || tts.numSpeakers !== 103)
              throw Error(
                "Expected unmodified Kokoro v1.1-zh, 24 kHz, 103 voices",
              );
            self.postMessage({
              type: "loaded",
              sampleRate: tts.sampleRate,
              speakers: tts.numSpeakers,
            });
          } catch (e) {
            self.postMessage({
              type: "error",
              code: "MODEL_LOAD",
              message: String(e),
            });
          }
        },
      };
      for (const key of ["bindings", "engine"]) {
        const url = URL.createObjectURL(
          new Blob([files[key]], { type: "text/javascript" }),
        );
        urls.push(url);
        importScripts(url);
        URL.revokeObjectURL(url);
        delete files[key];
      }
    } else if (type === "synthesize") {
      if (!tts) throw Error("Not loaded");
      const audio = tts.generate({
        text: payload.text,
        sid: payload.speaker,
        speed: payload.speed,
      });
      self.postMessage(
        { type: "audio", pcm: audio.samples, sampleRate: tts.sampleRate },
        [audio.samples.buffer],
      );
    }
  } catch (e) {
    self.postMessage({
      type: "error",
      code: "RESOURCE_OR_INFERENCE",
      message: String(e),
    });
  }
};
