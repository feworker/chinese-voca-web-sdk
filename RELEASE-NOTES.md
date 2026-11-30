# v0.1.0 — browser-local Chinese TTS

Real Kokoro INT8 Chinese inference in a single-thread SIMD WASM Worker; ESM,
ordinary script entry and TS declarations; mono 24 kHz PCM; three upstream
Chinese voices; sentence-batch callbacks; explicit resource loading; cancellation,
offline restart, and disposal; Chinese resource-selection UI.

**Packaging boundaries:** the host kit is SDK-only. The matching runtime must be
explicitly obtained from upstream and prepared locally, or selected as files.
It is not silently downloaded by the page. Exact precompiled ORT source/notices
are still unresolved, so no WASM runtime binary is redistributed in this release.
Optional model-only assets contain only verified model/voice/token files with
the upstream Apache-2.0 model card/license. The Chinese lexicon must be acquired
by the application owner; no lexicon, dictionary, FST, espeak or phonemizer is bundled.

Real Chromium 156 / Electron 45.4.1 acceptance passed for nonzero PCM, three voices,
invalid parameters, concurrent-call rejection, stopping and reusing the Worker,
repeat load/dispose, and synthesis/reinitialization with all HTTP requests aborted.
No speaker playback occurred in the PCM acceptance runner. Evidence is in the repo.

This is **not a real-time guarantee**: the initial browser probe took 35.756 seconds
for about 2.02 seconds of audio, and warm short tests took 2.44–2.83 seconds for
0.60–0.72 seconds. Safari, Firefox, iPad and real mobile devices are unverified.
Plan for large model files and at least 2 GB available desktop memory. This is not
a tiny, all-inclusive single HTML file and is not published to npm.

Verify downloaded assets with SHA256SUMS. See README, UPSTREAM.json, resource-lock.json,
licenses/ and docs/VERIFICATION.md for source, license and reproduction details.
