# API and deployment

## `new ChineseVoca({ workerUrl?, onProgress? })`

`workerUrl` accepts a URL/string or File/Blob containing this SDK's **classic**
Worker script. ESM defaults to `worker.js` beside the SDK. Ordinary script users
must pass the distribution's Worker URL explicitly. The script is loaded at the
first `load()`, retained as a Blob, and reused across `cancel()` calls.
`dispose()` revokes the cached object URL and clears the cached Blob.

`onProgress(event)` receives asset progress (`stage: 'load'`, `resource`, `loaded`,
`total`) and completed sentence-batch progress (`stage: 'synthesis'`, `completed`,
`total`). A missing Content-Length produces `total: null`. Progress is not an
inference-completion ETA. A `stage: 'playback', state: 'ended'` event reports the
end of requested playback. Callback exceptions during asset progress are ignored;
sentence callbacks throwing an exception reject the operation.

## `load(resources): Promise<{sampleRate, speakers}>`

Required keys: `engine`, `wasm`, `bindings`, `model`, `voices`, `tokens`, `lexicon`.
Each value is a File/Blob, ArrayBuffer, typed-array view, or explicit
`{url: 'absolute-or-relative-resource-url', sha256?: 'hex'}`. URLs are fetched
inside the Worker; use absolute URLs when constructing them, since the Worker
runs from a Blob URL. CORS still applies to resources on another origin.

The distributed Worker checks resources against `resource-lock.json`; the optional
caller hash cannot override the built-in resource lock. Model upgrades require
reviewing provenance and changing the lock/build, not swapping undocumented files.
Per-resource maximum is 256 MiB; the combined input maximum is 350 MiB.

Loading at rest replaces the previous Worker and model. Loading concurrently with
an operation rejects `BUSY`. A failed load leaves the client idle. Repeated loads
and repeated disposals are supported. Keep the input File/Blob objects alive until
the SDK is disposed if you intend to reuse the client after cancellation.

## `synthesize(text, options): Promise<AudioResult>`

- `voice`: `zf_001` (default), `zf_002`, or `zm_010`.
- `speed`: finite number 0.5–2.0; default 1.
- `maxDuration`: 1–120 seconds; default 60. Checked after each generated batch.
- `onSentence({pcm, sampleRate, index, text})`: completed batch callback.

Returns `{pcm: Float32Array, sampleRate: 24000, elapsedMs}`. PCM is mono, not WAV
or compressed audio. `elapsedMs` is the sentence-generation elapsed time and does
not include an automatic model reload following cancellation. No playback occurs.

Text must contain non-whitespace content and be at most 1000 UTF-16 code units.
Chinese/Latin sentence punctuation and line breaks split the input. Extra-long
sentences are batched at 120 code units. The upstream lexicon frontend handles
pronunciation; this release does not include Chinese number/date/phone FSTs, so
ambiguous numbers, unknown words, English mixed text, and polyphones may sound
incorrect. The SDK does not promise universal text normalization or naturalness.

There is no operation queue. Concurrent synthesis or synthesis while playback is
active rejects `BUSY`. Use separate instances only if you have enough memory for
multiple complete models; this is usually undesirable on a constrained browser.

## `speak(text, options): Promise<AudioResult>`

Call from a user gesture. Resumes an AudioContext, synthesizes PCM, creates a mono
AudioBuffer, then connects an AudioBufferSourceNode directly to Web Audio's
destination. It resolves when playback starts, **not** when playback ends.
The complete text is synthesized before playback; no automatic sample streaming.
Browser gesture policy may reject playback. There is no autoplay at SDK/page load.

## `cancel(): void`

Terminates the Worker immediately, rejects the active operation with `CANCELLED`,
and stops/disconnects active audio playback. Cancelling a synchronous WASM call is
implemented by Worker termination, not a flag that waits for inference to finish.
Cached resources are retained; the next synthesis/load can recreate the Worker.
Recreation must reinitialize the ONNX model and is expensive.

## `dispose(): Promise<void>`

Cancels, clears retained resources, revokes the Worker object URL, and closes the
AudioContext. Idempotent. The same instance can be explicitly loaded again, but
resources must be provided anew. The SDK cannot force immediate browser garbage
collection; release timing and heap reuse are browser-dependent.

## Errors

Errors have `message` and `code`, including `BUSY`, `CANCELLED`, `NOT_LOADED`,
`INVALID_RESOURCE`, `INVALID_TEXT`, `INVALID_VOICE`, `INVALID_SPEED`,
`INVALID_DURATION`, `INVALID_AUDIO`, `DURATION_LIMIT`, `WORKER`, `MODEL_LOAD`,
`WASM_ABORT`, and `RESOURCE_OR_INFERENCE`. Do not parse error-message wording.
WASM runtime abort/OOM can be reported via Worker error; a browser killing the
entire tab cannot be caught by the SDK. Applications should expose a stop action.

## HTTP, CORS, CSP and browser requirements

- Requires Worker, WebAssembly SIMD, Blob/object URLs, UTF-8 decoding, and Web
  Crypto SHA-256 in a secure context (HTTPS or localhost).
- WASM is single-threaded: no SharedArrayBuffer or cross-origin isolation.
  COOP/COEP headers are **not** required by this package.
- Serve JS as `text/javascript`, CSS as `text/css`, and WASM as
  `application/wasm`. The supplied server does this and only serves files.
- CSP must allow the SDK/page scripts, `worker-src blob:`, Worker
  `script-src blob:` and WASM evaluation (`'wasm-unsafe-eval'` where supported),
  plus `connect-src` for explicitly supplied asset URLs. Exact CSP inheritance
  differs by browser; verify your deployed policy instead of copying a broad
  `'unsafe-eval'` policy. CDN resources are not required.
- Loading bytes/File inputs avoids remote model fetches. After resources and
  the Worker script are loaded, synthesis and cancel/restart can work with all
  HTTP requests blocked. `dispose()` clears cached resources; a reload still
  needs explicitly available input files and a Worker URL/Blob.

## Migration from tiny-voca-web-sdk

The English reference is an architectural reference, not an ABI dependency.
Replace its voice IDs and loading calls with this SDK's explicit resource object,
keep three Chinese voice IDs mapped to upstream indices, and consume 24 kHz PCM.
Plan for much larger files and slower generation. Do not assume its small English
bundle size, browser performance, phonemizer, single-file packaging, or lifecycle
API transfers unchanged. Directory-based offline hosting is the supported path.
