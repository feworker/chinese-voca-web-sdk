# License inventory

| Component | License/status | Distribution |
| --- | --- | --- |
| Original SDK source | Apache-2.0 | Included |
| React / React DOM / scheduler | MIT | Bundled in optional UI |
| class-variance-authority / clsx / tailwind-merge | MIT | Bundled in optional UI |
| lucide-react | ISC package; MIT icon artwork | Bundled in optional UI |
| Kokoro v1.1-zh weights and upstream voice tensors | Apache-2.0 stated by hexgrad | Optional model asset, never ordinary Git |
| Exported INT8 model, tokens and full voices.bin | Apache-2.0 upstream model package; hash locked | Optional model-only asset |
| sherpa-onnx source and bindings | Apache-2.0 | Interoperability; modified preloader explicitly documented |
| Prebuilt WASM's ONNX Runtime static dependency | General upstream MIT; **specific 1.28.2 source/notices not established** | Redistribution pending |
| kaldi-native-fbank / kaldi_native_io / kaldifst / OpenFST | Apache-2.0 upstream reference texts | Runtime dependency references only |
| Eigen | MPL-2.0; exact 5.0.1 source available from upstream | Runtime dependency reference only; source link in UPSTREAM.json |
| Emscripten runtime | MIT/NCSA, upstream text | Runtime dependency reference only |
| lexicon-zh.txt | Exact standalone redistribution license unverified | **Not redistributed**; caller-supplied |
| Chinese normalization FSTs and dictionaries | Not needed by this first version | **Not redistributed** |
| espeak-ng / piper-phonemize | Unused, may introduce GPL obligations | **Not redistributed** |

`SOURCES.json` records URLs and text hashes collected by `scripts/licenses.cjs`.
The pinned model card identifies the model's Apache-2.0 license; it does not grant
the SDK license to independently authored dictionaries. No model training or
unrestricted-license claim is made for the full upstream tarball.

The precompiled runtime zip used by sherpa-onnx v2.0.3 has headers and a static
library, but no LICENSE/third-party notices/source commit. A missing Microsoft
`v1.28.2` tag was observed during this audit. This is a publication gate for a
runtime-bearing offline bundle, not an assertion that ONNX Runtime itself lacks
a permissive license. SDK-only release can exclude these binary resources.

Source availability for MPL-covered Eigen components is linked in UPSTREAM.json;
this SDK does not modify Eigen or relicense its source. No changes to a native
dependency are made, and no native source recompilation was performed locally.
