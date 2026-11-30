# Changelog

## 0.1.0

- Initial browser-local Chinese Kokoro TTS SDK using a real single-thread SIMD
  WASM engine in a dedicated Worker.
- ESM, ordinary script entry, and TypeScript declarations.
- Explicit File/Blob/byte/URL resources with fixed model/runtime hashes.
- Three upstream Chinese voice IDs, 24 kHz Float32 PCM, sentence-batch callbacks,
  Web Audio playback on request, limits, and explicit concurrency rejection.
- Cancellation by Worker termination, cached Worker-script Blob for offline
  restart, and idempotent resource/audio disposal.
- Chinese resource-selection page, local-only assets, standard project docs,
  license boundaries, quality CI, and real Chromium offline acceptance evidence.
- Known limits: non-real-time generation, unverified Safari/mobile/Firefox,
  caller-supplied Chinese lexicon, and runtime-bearing redistribution pending
  exact precompiled-dependency source/license notices.
