# Chinese Voca Web SDK

Browser-local Chinese speech generation using a real sherpa-onnx SIMD WebAssembly
engine and Kokoro INT8 v1.1-zh, inside a dedicated Worker. Text never goes to a
speech server. There is no `speechSynthesis`, Python inference service, prerecorded
speech, or cloud fallback.

[中文文档](docs/README.zh-CN.md) · [API](docs/API.md) · [Verification](docs/VERIFICATION.md)
· [Licenses](licenses/README.md) · [Provenance](UPSTREAM.json)

## Status and honest limits

- First version: **0.1.0**. Not published to npm.
- Real Chromium 156 / Electron 45.4.1 and Chrome 158 Worker synthesis have been verified. Safari,
  Firefox, iPad, and mobile-device performance have **not** been validated.
- The model outputs mono Float32 PCM at **24,000 Hz**. The SDK exposes `zf_001`,
  `zf_002`, and `zm_010`, retaining upstream speaker indices 3, 4, and 59.
- The original model has 103 voices; the full voice bank is retained, not silently
  sliced or relabeled. This is an upstream model, not a model trained by this SDK.
- **Not real-time:** a first browser probe took 35.756 seconds for 2.023 seconds
  of audio. Subsequent short warm runs took 2.44–2.83 seconds for 0.60–0.72 seconds
  of audio; earlier background runs took 17.69–24.08 seconds. Browser scheduling,
  warm-up, CPU, and memory materially affect performance. No Python timings are
  presented as browser timings.
- The SDK does sentence-batch generation, not sample-level streaming. Text is
  limited to 1,000 UTF-16 code units, individual batches to 120 code units, speed
  to 0.5–2.0, and returned output to at most 120 seconds.
- Runtime redistribution is pending an exact prebuilt-dependency license/source
  inventory. See [the publication issue](PUBLISH-BLOCKER.md). Model lexicons are
  caller-supplied; no unknown-license dictionaries or GPL phonemizers are bundled.

## Resource sizes

Unlike the roughly 8 MB English project [tiny-voca-web-sdk](https://github.com/feworker/tiny-voca-web-sdk),
this model is substantially larger:

| Resource | Exact bytes |
| --- | ---: |
| `model.int8.onnx` | 114,203,914 |
| `voices.bin` (103 upstream voices) | 53,790,720 |
| `tokens.txt` | 1,111 |
| caller-supplied `lexicon-zh.txt` | 2,120,131 |
| SIMD `engine.wasm` | 13,743,323 |
| `engine.js` / `bindings.js` | 79,731 / 41,427 |

Plan for **at least 2 GB of available memory on a desktop**, not just the 184 MB
of assets. WASM starts with a 512 MiB heap and can grow. Fetch buffers, VFS copies,
ONNX weights, activation tensors, and PCM add to peak process memory. There is no
guaranteed peak-memory figure for all browsers. Oversized assets are rejected;
browser OOM can still terminate a Worker or tab.

## Build and run locally

```sh
npm ci --ignore-scripts
npm test
npm run typecheck
npm run build
npm run serve
# Open http://127.0.0.1:8769/site/index.html
```

The server is **static only**. It does not synthesize or process text. `file://`
is not the supported launch mode; serve the directory from localhost or HTTPS.
There are no CDN fonts, scripts, or model URLs in the page's startup path.

The SDK build needs no model or runtime binaries. To prepare a runtime **locally**,
explicitly obtain the exact official package and run the audited resource-only
transformation. This downloads a third-party archive only when you run the command:

```sh
gh release download v2.0.3 -R k2-fsa/sherpa-onnx \
  --pattern 'sherpa-onnx-wasm-simd-2.0.3-vits-piper-en_US-libritts_r-medium.tar.bz2'
node prepare.cjs sherpa-onnx-wasm-simd-2.0.3-vits-piper-en_US-libritts_r-medium.tar.bz2
npm run build
```

`prepare.cjs` checks the complete archive SHA-256, extracts only the matching JS,
bindings, and WASM, removes the **English model preloader**, and checks all resulting
runtime hashes. It does not extract the English model, `.data`, piper-phonemize,
or any GPL resources. No C++/Emscripten recompilation is required.

Obtain the Chinese model and lexicon explicitly from upstream:

```sh
curl -L --fail -o kokoro-int8-multi-lang-v1_1.tar.bz2 \
  https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_1.tar.bz2
shasum -a 256 kokoro-int8-multi-lang-v1_1.tar.bz2
# Expected: 259c9c8bc906d6078e4e0570421885dabb68b539c2f970fcbb890a58eeaf3e9c
tar -xjf kokoro-int8-multi-lang-v1_1.tar.bz2
```

Select all seven local files: `model.int8.onnx`, `voices.bin`, `tokens.txt`,
`lexicon-zh.txt`, and the prepared `engine.js`, `engine.wasm`, `bindings.js`.
The page never defaults to runtime URLs; builds omit runtime binaries by default. Model package
espeak/dictionary/FST directories are unused. The lexicon's standalone redistribution
license has not been established by this project; obtain and evaluate it yourself.

Three genuine offline browser listening comparisons and frontend limitations are
documented in [quality diagnosis](docs/QUALITY-DIAGNOSIS.md). No naturalness improvement
is claimed without human listening. The SDK-only host kit and optional model-only
asset are **not** a complete self-contained offline runtime bundle.

## ESM usage

```js
import { ChineseVoca } from './dist/sdk.js';
const tts = new ChineseVoca();
await tts.load({
  engine: engineFile, wasm: wasmFile, bindings: bindingsFile,
  model: modelFile, voices: voicesFile, tokens: tokensFile, lexicon: lexiconFile,
});
const { pcm, sampleRate } = await tts.synthesize('你好，今天阳光很好。', {
  voice: 'zf_001', speed: 1,
});
// Float32Array, mono, 24 kHz. No audio playback has happened.
tts.cancel();       // terminate Worker immediately; retained resources allow reuse
await tts.dispose(); // release Worker, resources, cached script, and AudioContext
```

Each resource accepts File/Blob, ArrayBuffer, a typed-array view, or an explicit
`{ url, sha256? }` source. The distributed Worker checks all seven resource hashes
against `resource-lock.json`, including File inputs. There is **no default model
download**. The SDK's own Worker script is fetched once from its local distribution
URL when loading, then retained as a Blob so cancellation/restart can work with
network blocked. A Worker script Blob may also be supplied in the constructor.

## Ordinary script usage

```html
<script src="./dist/sdk.global.js"></script>
<script>
const tts = new ChineseVocaSDK.ChineseVoca({workerUrl: './dist/worker.js'});
// Explicitly call tts.load(...) with the same resource object as above.
</script>
```

Call `speak(text, options)` **from a user click** to resume Web Audio and play the
generated PCM directly. It resolves after playback starts, not after playback
finishes. `cancel()` stops inference and current playback. Concurrent load,
synthesis, or playback calls reject with `BUSY`; there is no hidden queue.

## Deployment, provenance, and contributing

Single-thread WASM SIMD is used; **SharedArrayBuffer and COOP/COEP are not required**.
For CSP deployments allow Worker/script Blob URLs and the explicit resource URLs
you provide; see [API and deployment notes](docs/API.md). All network transfers
are asset transfers from explicitly selected sources.

Model and runtime hashes, source links, exact transformation, license boundaries,
and reproduction commands are in `resource-lock.json`, `UPSTREAM.json`,
`licenses/`, and `docs/VERIFICATION.md`. Native binary provenance is distinguished
from reproducible JavaScript builds; this project does not claim a bit-for-bit
native rebuild from an unidentified ORT source commit.

[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md)
· [Security](SECURITY.md) · [Changelog](CHANGELOG.md)
