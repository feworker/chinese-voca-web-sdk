// SPDX-License-Identifier: Apache-2.0
export const voices = Object.freeze(
  [
    { id: "zf_001", speaker: 3 },
    { id: "zf_002", speaker: 4 },
    { id: "zm_010", speaker: 59 },
  ].map(Object.freeze),
);
const MAX_BYTES = 256 * 1024 * 1024;
const INTERNAL = Symbol("speak");
function fail(code, message) {
  return Object.assign(new Error(message), { code });
}
export class ChineseVoca {
  constructor({
    workerUrl = new URL("./worker.js", import.meta.url),
    onProgress = () => {},
  } = {}) {
    this.workerUrl = workerUrl;
    this.onProgress = onProgress;
    this.worker = null;
    this.pending = null;
    this.resources = null;
    this.state = "idle";
    this.audio = null;
    this.source = null;
    this.epoch = 0;
  }
  async load(resources) {
    if (
      this.pending ||
      this.playIntent ||
      this.state === "speaking" ||
      this.state === "synthesizing"
    )
      throw fail("BUSY", "An operation is already running");
    if (!resources || typeof resources !== "object")
      throw fail("INVALID_RESOURCE", "Explicit resources are required");
    for (const k of [
      "engine",
      "wasm",
      "bindings",
      "model",
      "voices",
      "tokens",
      "lexicon",
    ])
      if (!(k in resources)) throw fail("INVALID_RESOURCE", `Missing ${k}`);
    this.cancel();
    this.resources = {...resources};
    this.state = "loading";
    const epoch = this.epoch;
    const operation = this._request("load", this.resources);
    try {
      const info = await operation;
      if (epoch !== this.epoch) throw fail("CANCELLED", "Operation cancelled");
      this.state = "ready";
      return info;
    } catch (e) {
      if (epoch === this.epoch) this.cancel();
      throw e;
    }
  }
  _request(type, payload) {
    const epoch = this.epoch;
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
      const start = async () => {
        if (!this.worker) {
          if (!this.workerBlob) {
            if (this.workerUrl instanceof Blob)
              this.workerBlob = this.workerUrl;
            else {
              this.bootstrapAbort = new AbortController();
              const r = await fetch(this.workerUrl, {
                signal: this.bootstrapAbort.signal,
              });
              if (!r.ok) throw fail("WORKER", `Worker HTTP ${r.status}`);
              const body = await r.blob();
              if (epoch !== this.epoch) return;
              this.workerBlob = body;
            }
          }
          if (epoch !== this.epoch) return;
          this.workerObjectUrl ??= URL.createObjectURL(this.workerBlob);
          this.worker = new Worker(this.workerObjectUrl);
          this.worker.onmessage = ({ data }) => {
            if (epoch !== this.epoch) return;
            if (data.type === "resource") {
              if (this.resources && Object.hasOwn(this.resources,data.key) && data.blob instanceof Blob) this.resources[data.key]=data.blob;
              return;
            }
            if (data.type === "progress") {
              try {
                this.onProgress(data);
              } catch {}
              return;
            }
            const p = this.pending;
            if (!p) return;
            this.pending = null;
            if (data.type === "error")
              p.reject(fail(data.code || "INFERENCE", data.message));
            else p.resolve(data);
          };
          this.worker.onerror = (e) => {
            if (epoch !== this.epoch) return;
            const p = this.pending;
            this.pending = null;
            p?.reject(fail("WORKER", e.message || "Worker could not start"));
            this.worker?.terminate();
            this.worker = null;
            this.state = "idle";
          };
        }
        if (epoch === this.epoch) this.worker.postMessage({ type, payload });
      };
      start().catch((e) => {
        if (epoch === this.epoch) {
          this.pending = null;
          reject(e);
        }
      });
    });
  }
  async synthesize(
    text,
    {
      voice = "zf_001",
      speed = 1,
      maxDuration = 60,
      onSentence,
      [INTERNAL]: internal,
    } = {},
  ) {
    if (this.playIntent && !internal)
      throw fail("BUSY", "Playback is being prepared");
    if (
      this.pending ||
      this.state === "synthesizing" ||
      this.state === "speaking"
    )
      throw fail("BUSY", "Concurrent synthesis is not supported");
    if (typeof text !== "string" || !text.trim() || text.length > 1000)
      throw fail("INVALID_TEXT", "Text must contain 1–1000 characters");
    const selected = voices.find((v) => v.id === voice);
    if (!selected) throw fail("INVALID_VOICE", "Unknown voice");
    if (!Number.isFinite(speed) || speed < 0.5 || speed > 2)
      throw fail("INVALID_SPEED", "Speed must be between 0.5 and 2");
    if (!Number.isFinite(maxDuration) || maxDuration < 1 || maxDuration > 120)
      throw fail(
        "INVALID_DURATION",
        "Maximum duration must be between 1 and 120 seconds",
      );
    if (this.state !== "ready") {
      if (!this.resources) throw fail("NOT_LOADED", "Load resources first");
      await this.load(this.resources);
    }
    this.state = "synthesizing";
    const epoch = this.epoch;
    const parts = text.trim().match(/[^。！？!?\n]+[。！？!?\n]?/gu) || [text];
    const sentences = parts.flatMap((p) => {
      const a = [];
      for (let i = 0; i < p.length; i += 120) a.push(p.slice(i, i + 120));
      return a;
    });
    let total = 0;
    const chunks = [];
    const start = performance.now();
    try {
      for (let i = 0; i < sentences.length; i++) {
        if (epoch !== this.epoch)
          throw fail("CANCELLED", "Operation cancelled");
        const result = await this._request("synthesize", {
          text: sentences[i],
          speaker: selected.speaker,
          speed,
        });
        if (result.sampleRate !== 24000 || !result.pcm.length)
          throw fail("INVALID_AUDIO", "Model did not produce 24 kHz PCM");
        total += result.pcm.length;
        if (total > maxDuration * 24000)
          throw fail(
            "DURATION_LIMIT",
            "Generated audio exceeds duration limit",
          );
        chunks.push(result.pcm);
        onSentence?.({
          pcm: result.pcm,
          sampleRate: 24000,
          index: i,
          text: sentences[i],
        });
        this.onProgress({
          type: "progress",
          stage: "synthesis",
          completed: i + 1,
          total: sentences.length,
        });
        if (epoch !== this.epoch)
          throw fail("CANCELLED", "Operation cancelled");
      }
      const pcm = new Float32Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        pcm.set(chunk, offset);
        offset += chunk.length;
      }
      return { pcm, sampleRate: 24000, elapsedMs: performance.now() - start };
    } finally {
      if (this.worker && epoch === this.epoch) this.state = "ready";
    }
  }
  async speak(text, options = {}) {
    // Call from a user gesture; resume occurs before model inference awaits.
    if (
      this.pending ||
      this.playIntent ||
      this.state === "speaking" ||
      this.state === "synthesizing"
    )
      throw fail("BUSY", "An operation is already running");
    const token = {};
    this.playIntent = token;
    try {
      this.audio ??= new AudioContext();
      await this.audio.resume();
      if (this.playIntent !== token)
        throw fail("CANCELLED", "Operation cancelled");
      // A cancelled Worker can reload retained resources before synthesis.
      if (this.state !== "ready") {
        this.playIntent = null;
        await this.load(this.resources);
        this.playIntent = token;
      }
      const result = await this.synthesize(text, {
        ...options,
        [INTERNAL]: true,
      });
      if (this.playIntent !== token)
        throw fail("CANCELLED", "Operation cancelled");
      const buffer = this.audio.createBuffer(
        1,
        result.pcm.length,
        result.sampleRate,
      );
      buffer.copyToChannel(result.pcm, 0);
      const source = this.audio.createBufferSource();
      this.source = source;
      source.buffer = buffer;
      source.connect(this.audio.destination);
      this.state = "speaking";
      source.onended = () => {
        source.disconnect();
        if (this.source === source) {
          this.source = null;
          this.state = this.worker ? "ready" : "idle";
          try {
            this.onProgress({
              type: "progress",
              stage: "playback",
              state: "ended",
            });
          } catch {}
        }
      };
      source.start();
      return result;
    } finally {
      if (this.playIntent === token) this.playIntent = null;
    }
  }
  cancel() {
    this.epoch++;
    this.playIntent = null;
    this.bootstrapAbort?.abort();
    const p = this.pending;
    this.pending = null;
    p?.reject(fail("CANCELLED", "Operation cancelled"));
    this.worker?.terminate();
    this.worker = null;
    if (this.source) {
      try {
        this.source.stop();
      } catch {}
      this.source.disconnect();
      this.source = null;
    }
    this.state = "idle";
  }
  async dispose() {
    this.cancel();
    this.resources = null;
    this.workerBlob = null;
    if (this.workerObjectUrl) {
      URL.revokeObjectURL(this.workerObjectUrl);
      this.workerObjectUrl = null;
    }
    const audio = this.audio;
    this.audio = null;
    if (audio && audio.state !== "closed") await audio.close();
  }
}
export { MAX_BYTES };
