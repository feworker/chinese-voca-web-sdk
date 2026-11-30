// Fetch only license/notice text from pinned upstream sources; execute none of it.
const fs = require("node:fs"),
  crypto = require("node:crypto");
const sources = {
  "sherpa-onnx.txt":
    "https://raw.githubusercontent.com/k2-fsa/sherpa-onnx/38016c6e0622e90bf417c35e8b47e0eb805af417/LICENSE",
  "kaldifst.txt":
    "https://raw.githubusercontent.com/k2-fsa/kaldifst/v1.9.0/LICENSE",
  "openfst.txt":
    "https://raw.githubusercontent.com/csukuangfj/openfst/v1.8.5-2026-07-09/COPYING",
  "kaldi-native-fbank.txt":
    "https://raw.githubusercontent.com/csukuangfj/kaldi-native-fbank/v1.23.1/LICENSE",
  "kaldi-native-io.txt":
    "https://raw.githubusercontent.com/csukuangfj/kaldi_native_io/v1.23.2/LICENSE",
  "emscripten.txt":
    "https://raw.githubusercontent.com/emscripten-core/emscripten/4.0.23/LICENSE",
  "eigen-MPL-2.0.txt":
    "https://raw.githubusercontent.com/eigenteam/eigen-git-mirror/master/COPYING.MPL2",
  "kokoro-model-card.md":
    "https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh/raw/01e7505bd6a7a2ac4975463114c3a7650a9f7218/README.md",
  "shadcn-ui.txt":
    "https://raw.githubusercontent.com/shadcn-ui/ui/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/LICENSE.md",
};
async function main() {
  fs.mkdirSync("licenses", { recursive: true });
  const records = fs.existsSync("licenses/SOURCES.json")
    ? JSON.parse(fs.readFileSync("licenses/SOURCES.json"))
    : {};
  for (const [name, url] of Object.entries(sources)) {
    const file = "licenses/" + name;
    const expected = records[name]?.url === url ? records[name]?.sha256 : null;
    if (
      expected &&
      fs.existsSync(file) &&
      crypto
        .createHash("sha256")
        .update(fs.readFileSync(file))
        .digest("hex") === expected
    )
      continue;
    const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw Error(`${name}: ${r.status} ${url}`);
    const b = Buffer.from(await r.arrayBuffer());
    const digest = crypto.createHash("sha256").update(b).digest("hex");
    if (expected && digest !== expected)
      throw Error(`${name}: locked license text changed`);
    fs.writeFileSync("licenses/" + name, b);
    records[name] = {
      url,
      sha256: digest,
    };
    console.log(name, b.length);
  }
  for (const name of [
    "react",
    "react-dom",
    "scheduler",
    "lucide-react",
    "class-variance-authority",
    "clsx",
    "tailwind-merge",
  ]) {
    const folder = "node_modules/" + name;
    const license = fs.readdirSync(folder).find((n) => /^license/i.test(n));
    if (license)
      fs.copyFileSync(folder + "/" + license, "licenses/" + name + ".txt");
  }
  fs.writeFileSync(
    "licenses/SOURCES.json",
    JSON.stringify(records, null, 2) + "\n",
  );
  fs.copyFileSync("licenses/sherpa-onnx.txt", "LICENSE");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
