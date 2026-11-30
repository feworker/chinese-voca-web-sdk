# Contributing

Use issues for reproducible bugs and feature proposals, and pull requests for
focused changes. Follow [the code of conduct](CODE_OF_CONDUCT.md).

## Development

```sh
npm ci --ignore-scripts
npm test
npm run typecheck
npm run build
npm run serve
```

The SDK has no runtime npm dependencies. The React/Tailwind page and build tools
are development dependencies pinned in `package-lock.json`. Never commit model
weights, downloaded archives, unknown-license dictionaries, secrets, or generated
site directories into ordinary Git.

Changes to Worker lifecycle need tests for concurrent operations, cancellation,
immediate reuse, stale messages, disposal, and callback cancellation. Meaningful
unit tests cover control flow; they do not substitute for real WASM acceptance.
Record actual browser/version, selected resources, sample rate, sample count, and
the commands used to block network. Do not play a contributor's speakers during
automated testing. Keep browser timings distinct from Python/native timings.

Model/runtime upgrades require matching JS/WASM ABI, exact SHA-256 locks,
upstream source/version links, license inventory, and a real browser test. Do not
edit `resource-lock.json` merely to accept an unexplained model. The lock-generation
script is for maintainers rebuilding provenance, not an end-user bypass.

UI changes need actual served-page review of default, keyboard focus, disabled,
loading, error, and mobile layouts. Use semantic controls, local assets, tokenized
colors/radii, and checked-state indicators independent of color. Keep the Chinese
page's UI copy in the translation object.

Submit a concise PR describing behavior, tests, resource/licensing effects, and
any unverified browsers. A PR contribution is licensed under Apache-2.0 unless a
different existing third-party license is explicitly preserved.

## Releases

SemVer is used; record user-facing changes in CHANGELOG.md. Run quality checks
before `node scripts/package-release.cjs`. The packaging script excludes runtime
binaries and Chinese dictionaries while their exact redistribution inventory is
unresolved. Optional model assets include only verified model/voice/token files.
Publishing GitHub releases is separate from npm; there is no automatic npm publish.
