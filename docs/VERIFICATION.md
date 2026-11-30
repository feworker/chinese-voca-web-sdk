# Browser verification and reproducibility

## Environment

Mac host, real Orca embedded Chromium 156.0.8078.100 / Electron 45.4.1:

`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.8078.100 Electron/45.4.1 Safari/537.36`

This user-agent contains Safari compatibility text but is **not a Safari test**.
No claim is made for Safari, iPad, Firefox, or actual mobile-device performance.

## Real minimal WASM probe

The complete official v2.0.3 archive was checked and extracted before testing.
Matching packaged bindings and the unmodified engine WASM were used. Only the
generated JS's English-resource preloader was removed. Kokoro resources were
written to the engine VFS, and `createOfflineTts` / `tts.generate` ran in a Worker.

Text: `你好，今天阳光很好。`; voice index 3. Result: **48,551 samples at 24 kHz**,
peak 0.39273557, generation 35,756 ms, upstream speaker count 103. The equivalent
Node-hosted WASM research probe produced 48,558 samples; this is **not** reported
as browser performance. Small sample/numeric differences are not byte-level
determinism guarantees.

## Full SDK acceptance with network aborted

The retained evidence is [`browser-acceptance.json`](../evidence/browser-acceptance.json).

```sh
npm run serve
orca tab create --url http://127.0.0.1:8769/tests/browser.html --json
orca eval --page <test-page> --expression "prepareAcceptance(); 'started'" --json
# Once acceptance.state is 'loaded':
orca exec --page <test-page> --command 'network route ** --abort' --json
orca eval --page <test-page> --expression "runAcceptance(); 'started'" --json
# After the test run completes, read acceptance once and retain its JSON.
orca exec --page <test-page> --command 'network unroute **' --json
```

Preparation explicitly loads all model/runtime bytes into Blob resources. During
the full test sequence **all HTTP requests were aborted**, including same-origin
requests, not merely cloud domains. Inference and reinitialization succeeded from
retained bytes and the cached Worker-script Blob. No AudioContext was created by
this acceptance runner, and no sound was played.

Passed checks:

- Nonempty, nonzero 24 kHz PCM for all three selected upstream Chinese voices.
- Distinct sample counts/signatures for different voices.
- Invalid text, speed, and voice errors.
- Concurrent synthesis rejects BUSY.
- Cancellation rejects CANCELLED and immediately terminates the Worker.
- Synthesis after cancellation while all HTTP remains blocked.
- Repeated load, repeated disposal, and reloading after disposal from explicit
  Blob resources and an explicit Worker-script Blob.

Warm short-run results for `你好。`:

| Voice | Samples | Duration | Generation |
| --- | ---: | ---: | ---: |
| zf_001 | 15,294 | 0.637 s | 2.814 s |
| zf_002 | 17,187 | 0.716 s | 2.827 s |
| zm_010 | 14,289 | 0.595 s | 2.436 s |

The earlier background run took 21.075, 24.083, and 17.686 seconds respectively.
Do not treat a single warm measurement as a cross-device benchmark. The first
browser probe's real-time factor was approximately 17.7; these short warm runs
were still about 4× slower than real time. No native/Python timings are substituted.

## Defect found and fixed

The initial cancellation test exposed that a newly created Worker fetched its
script URL again, which failed under all-network blocking. The SDK now caches a
Blob copy of its Worker script and creates replacement Workers from that Blob.
The complete sequence above then passed. Unit tests additionally cover cancellation
inside a sentence callback so a callback cannot silently start a replacement Worker.

## Build and source checks

```sh
npm ci --ignore-scripts
npm test
npm run typecheck
npm run build
node prepare.cjs <verified-official-v2.0.3-tts-archive.tar.bz2>
```

JavaScript/TS dependencies are pinned by package-lock.json. The resource-only
runtime transformation is reproducible from the exact archive and checked against
`resource-lock.json`. Model files are checked individually against the same lock.
The native engine binary is an upstream prebuild: a full bit-identical native
recompile has **not** been established, because the exact ORT 1.28.2 source commit
and matching notices remain unresolved. See UPSTREAM.json and PUBLISH-BLOCKER.md.

## UI visual acceptance

The real served `site/index.html` has been inspected, not substituted with a test
harness or a curl response. The final per-rule audit and retained screenshots are
recorded in [UI-SELF-CHECK.md](UI-SELF-CHECK.md). Visual checks and unit/PCM checks
are separate evidence; neither implies untested browser compatibility.
