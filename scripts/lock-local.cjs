// One-time lock generation from already verified upstream artifacts.
const fs = require("node:fs"),
  crypto = require("node:crypto");
const record = (p) => {
  const b = fs.readFileSync(p);
  return {
    bytes: b.length,
    sha256: crypto.createHash("sha256").update(b).digest("hex"),
  };
};
const result = {
  sherpaVersion: "2.0.3",
  model: "Kokoro INT8 multilingual v1.1-zh",
  sampleRate: 24000,
  speakers: 103,
  voiceMapping: { zf_001: 3, zf_002: 4, zm_010: 59 },
  runtime: Object.fromEntries(
    ["engine.js", "engine.wasm", "bindings.js"].map((n) => [
      n,
      record("runtime/" + n),
    ]),
  ),
  modelFiles: Object.fromEntries(
    ["model.int8.onnx", "voices.bin", "tokens.txt", "lexicon-zh.txt"].map(
      (n) => [n, record("private-model/" + n)],
    ),
  ),
};
fs.writeFileSync("resource-lock.json", JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
