# UI self-check

Evidence: `evidence/ui-acceptance.json`, `evidence/visual-and-script.json` and screenshots in `evidence/`. Actual Chrome 158 page testing passed 35 checks; source inspection alone was not used as visual acceptance.

- Chinese title, favicon/topic identity and `html lang=zh-CN`; load required before playback.
- 1280/1024/768 desktop/tablet and 390px touch layouts: no horizontal overflow; compact desktop controls, 44px touch controls.
- Native keyboard focus-visible ring captured; keyboard voice selection, selected check mark, textarea internal keyboard scrolling verified.
- Light/dark text/control contrast measured at least 4.5:1; dark cards differentiated from background; screenshots captured after transitions settled.
- Reduced motion and print styles verified; root overscroll disabled.
- Empty/not-loaded, invalid-resource, loading, loaded, generating, stopped states exercised; stop guards stale operations.
- Seven explicit local resource files accepted; no automatic AudioContext, no cross-origin-isolation requirement.
- Real muted Web Audio generated nonzero 24kHz PCM only after user interaction; offline stop/restart passed.
- Ordinary synchronous global-script SDK entry point verified independently of ESM.

Runtime/model download size and browser performance are disclosed rather than promising instantaneous speech. SDK-only Pages must provide a resource-selection shell, with no hosted unverified runtime/lexicon or default remote URLs. Functional/UI acceptance does not establish speech naturalness; the three listening samples and limitations are documented separately in `QUALITY-DIAGNOSIS.md`.
