// Explicit local setup. No network access; no model extraction or GPL assets.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  cp = require("node:child_process");
const archive = process.argv[2];
if (!archive)
  throw Error("Usage: node prepare.cjs <official-v2.0.3-tts-archive.tar.bz2>");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
if (
  sha(fs.readFileSync(archive)) !==
  "f1ea2ea0389832304555593e7799d2567fc0d794c36d8cccb857d993d78fbccb"
)
  throw Error("Upstream archive SHA-256 mismatch");
const root = __dirname,
  name = "sherpa-onnx-wasm-simd-2.0.3-vits-piper-en_US-libritts_r-medium";
const scratch = path.join(root, ".runtime-extract");
fs.mkdirSync(scratch, { recursive: true });
const selected = [
  "sherpa-onnx-wasm-main-tts.js",
  "sherpa-onnx-wasm-main-tts.wasm",
  "sherpa-onnx-tts.js",
];
cp.execFileSync("tar", [
  "-xjf",
  path.resolve(archive),
  "-C",
  scratch,
  ...selected.map((n) => "./" + name + "/" + n),
]);
const up = path.join(scratch, name);
fs.mkdirSync(path.join(root, "runtime"), { recursive: true });
const js = fs.readFileSync(path.join(up, selected[0]), "utf8");
const start = js.indexOf('if(!Module["expectedDataFileDownloads"])'),
  end = js.indexOf("var arguments_=[];");
if (start < 0 || end < start || !js.slice(start, end).endsWith("})();"))
  throw Error("Unexpected upstream preloader structure");
fs.writeFileSync(
  path.join(root, "runtime", "engine.js"),
  "// Modified: removed English model preload wrapper; files are supplied explicitly by caller.\n" +
    js.slice(0, start) +
    js.slice(end),
);
for (const [a, b] of [
  [selected[1], "engine.wasm"],
  [selected[2], "bindings.js"],
])
  fs.copyFileSync(path.join(up, a), path.join(root, "runtime", b));
const lock = JSON.parse(fs.readFileSync(path.join(root, "resource-lock.json")));
for (const [n, r] of Object.entries(lock.runtime)) {
  if (sha(fs.readFileSync(path.join(root, "runtime", n))) !== r.sha256)
    throw Error(`${n} lock mismatch`);
}
fs.rmSync(scratch, { recursive: true, force: true });
console.log(
  "Verified local runtime prepared; review licenses/README.md before redistributing it.",
);
