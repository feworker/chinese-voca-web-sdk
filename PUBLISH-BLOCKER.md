# Pre-publication runtime provenance question

Date: 2026-11-30 (local). No repository, tag, Release, or Pages deployment has been created yet.

## What is real and already verified

- Official sherpa-onnx v2.0.3 SIMD TTS package fully downloaded and extracted. Package SHA-256: `f1ea2ea0389832304555593e7799d2567fc0d794c36d8cccb857d993d78fbccb` (85,574,986 bytes).
- Matching package bindings and WASM support Kokoro. The generated JS was changed only by removing the packaged English-model data preloader; the WASM is unmodified. `resource-lock.json` records exact selected engine and model resource hashes.
- Genuine browser Worker inference in Chromium 156.0.8078.100 / Electron 45.4.1 on this Mac: `你好，今天阳光很好。` produced 48,551 nonzero Float32 PCM samples at 24,000 Hz, peak 0.39273557, 35,756 ms generation time, 103 speakers. No Python, speechSynthesis, prerecorded audio, or speaker playback was used.
- Initial SDK acceptance with all browser network requests aborted after load: three voices produced different PCM. zf_001: 15,295 samples / 21,075.1 ms; zf_002: 17,187 samples / 24,083.2 ms; zm_010: 14,289 samples / 17,686 ms. Invalid text/speed/voice and concurrent-call rejection passed. Cancel terminated the Worker and rejected with CANCELLED.
- The offline Worker-script restart bug was fixed with a retained Blob. Full genuine Chromium lifecycle acceptance is recorded in `evidence/browser-acceptance.json`. Verified URL resources are also retained as Blobs; the latest cache change passed 8 SDK tests, typecheck and build.
- ESM, synchronous global script, declarations and the Chinese React/Tailwind page exist. Chrome 158 UI acceptance records 35 checks including mobile/focus/loading, offline restart and real muted Web Audio; see `evidence/ui-acceptance.json`.
- Three same-text offline browser WAV comparisons and static frontend coverage are recorded in `evidence/quality-samples.json` and `evidence/frontend-coverage.json`. Naturalness remains unconfirmed by human listening; see `docs/QUALITY-DIAGNOSIS.md`.

## Specific runtime publication issue

Pinned sherpa source: `38016c6e0622e90bf417c35e8b47e0eb805af417` (v2.0.3).

Its `cmake/onnxruntime-wasm-simd.cmake` references:

`https://github.com/csukuangfj/onnxruntime-libs/releases/download/v1.28.2/onnxruntime-wasm-static_lib-simd-1.28.2.zip`

SHA-256: `88688849b67fed9ca0e9fb2bf92ce19a5def9e8c2c8c2df34eb235d25893232a`.

I downloaded and verified that exact 14,965,744-byte archive. `unzip -l` shows only 17 headers and `lib/libonnxruntime.a`; it contains neither LICENSE, third-party notices, nor source commit information. Microsoft `onnxruntime/v1.28.2/LICENSE` returns 404, and the similarly named csukuangfj/onnxruntime fork's main HEAD is an old oneDNN-v3.0 commit (`8372c86e7f15ed0d8d47e1e0afc115c30db39252`), which does not establish this binary's actual source. The release body is empty. ONNX Runtime generally uses MIT, but a general license assertion or notices from an unrelated source version is not a verified inventory for this specific precompiled archive.

The original English TTS data and piper-phonemize/GPL resources will not be redistributed. The Chinese lexicon's exact redistribution license is also unverified; it is intentionally caller-supplied, as allowed by the task. No bundled lexicon, FST, espeak data, or unknown dictionaries will be put in the Release.

Decision received: publish SDK-only source/distribution with explicitly user-acquired runtime resources. Release and Pages must not redistribute or host this WASM or the unverified lexicon; Pages is a local-resource-selection shell. Only individually verified redistributable model/voices/tokens may be attached separately. No automatic remote resource downloads or npm publishing. This provenance issue blocks the complete self-contained runtime-bearing bundle, not SDK-only publication. GitHub publication and final documentation are still pending; no deployment is claimed here.
