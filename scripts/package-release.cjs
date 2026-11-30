// Builds an SDK-only host kit. Opaque runtime binaries and dictionaries are excluded.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  cp = require("node:child_process");
const version = JSON.parse(fs.readFileSync("package.json")).version;
const out = path.resolve("release-assets");
fs.mkdirSync(out, { recursive: true });
const stage = path.join(out, "host-kit");
if (fs.existsSync(stage)) fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage);
for (const name of [
  "README.md",
  "LICENSE",
  "NOTICE",
  "UPSTREAM.json",
  "resource-lock.json",
  "CHANGELOG.md",
  "PUBLISH-BLOCKER.md",
  "RELEASE-NOTES.md",
  "CONTRIBUTING.md",
  "CODE_OF_CONDUCT.md",
  "SECURITY.md",
  "server.cjs",
  "prepare.cjs",
])
  fs.copyFileSync(name, path.join(stage, name));
for (const name of ["dist", "docs", "licenses", "evidence"])
  fs.cpSync(name, path.join(stage, name), { recursive: true });
fs.mkdirSync(path.join(stage, "site"));
for (const name of [
  "index.html",
  "app.js",
  "app.css",
  "favicon.svg",
  "resource-lock.json",
])
  fs.copyFileSync("site/" + name, path.join(stage, "site", name));
fs.cpSync("dist", path.join(stage, "site", "sdk"), { recursive: true });
fs.writeFileSync(
  path.join(stage, "OFFLINE-SETUP.txt"),
  "SDK-only host kit: run node server.cjs and open /site/index.html. Explicitly provide the seven hash-locked model/runtime files. No WASM binary or Chinese lexicon is bundled. See README and licenses/README.md.\n",
);
const sdkZip = path.join(out, `chinese-voca-web-sdk-${version}-host-kit.zip`);
if (fs.existsSync(sdkZip)) fs.rmSync(sdkZip);
cp.execFileSync("zip", ["-q", "-r", sdkZip, "."], { cwd: stage });
const assets = [sdkZip];
if (process.argv.includes("--model-dir")) {
  const modelDir = process.argv[process.argv.indexOf("--model-dir") + 1];
  if (!modelDir) throw Error("Missing --model-dir");
  const lock = JSON.parse(fs.readFileSync("resource-lock.json"));
  const modelStage = path.join(out, "model-only");
  fs.mkdirSync(modelStage, { recursive: true });
  for (const name of ["model.int8.onnx", "voices.bin", "tokens.txt"]) {
    const data = fs.readFileSync(path.join(modelDir, name));
    if (
      crypto.createHash("sha256").update(data).digest("hex") !==
      lock.modelFiles[name].sha256
    )
      throw Error(`${name} hash mismatch`);
    fs.writeFileSync(path.join(modelStage, name), data);
  }
  fs.copyFileSync("LICENSE", path.join(modelStage, "LICENSE"));
  fs.copyFileSync(
    "licenses/kokoro-model-card.md",
    path.join(modelStage, "MODEL-CARD.md"),
  );
  fs.copyFileSync(
    "resource-lock.json",
    path.join(modelStage, "resource-lock.json"),
  );
  fs.writeFileSync(
    path.join(modelStage, "NOTICE"),
    "Upstream Kokoro-82M v1.1-zh by hexgrad and contributors; ONNX INT8 export and voice bank from k2-fsa/sherpa-onnx. Apache-2.0 stated by upstream model card/package. This SDK did not train the model. Full 103-voice bank retained; SDK exposes zf_001=3, zf_002=4, zm_010=59. No lexicon, FST, espeak data or dictionaries are included.\n",
  );
  const zip = path.join(out, `kokoro-int8-v1.1-zh-model-only-${version}.zip`);
  if (fs.existsSync(zip)) fs.rmSync(zip);
  cp.execFileSync(
    "zip",
    [
      "-0",
      "-q",
      zip,
      "model.int8.onnx",
      "voices.bin",
      "tokens.txt",
      "LICENSE",
      "MODEL-CARD.md",
      "resource-lock.json",
      "NOTICE",
    ],
    { cwd: modelStage },
  );
  assets.push(zip);
}
const sums =
  assets
    .map(
      (p) =>
        crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex") +
        "  " +
        path.basename(p),
    )
    .join("\n") + "\n";
fs.writeFileSync(path.join(out, "SHA256SUMS"), sums);
console.log(sums);
console.log(
  "SDK-only kit excludes runtime and dictionaries; model-only asset excludes lexicon/FST/espeak.",
);
