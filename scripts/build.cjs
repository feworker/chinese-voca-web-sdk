const fs = require("node:fs"),
  path = require("node:path"),
  esbuild = require("esbuild"),
  cp = require("node:child_process");
async function build() {
  fs.mkdirSync("dist", { recursive: true });
  fs.mkdirSync("site", { recursive: true });
  await esbuild.build({
    entryPoints: ["src/sdk.js"],
    outfile: "dist/sdk.js",
    format: "esm",
    bundle: false,
  });
  // A script entry is synchronous and works without modules; explicit Worker URL required.
  await esbuild.build({
    entryPoints: ["src/sdk.js"],
    outfile: "dist/sdk.global.js",
    format: "iife",
    globalName: "ChineseVocaSDK",
    bundle: true,
    define: { "import.meta.url": "location.href" },
  });
  const lock = JSON.parse(fs.readFileSync("resource-lock.json"));
  const hashes = Object.fromEntries(
    Object.entries({
      engine: "engine.js",
      wasm: "engine.wasm",
      bindings: "bindings.js",
    }).map(([k, n]) => [k, lock.runtime[n].sha256]),
  );
  for (const [k, n] of Object.entries({
    model: "model.int8.onnx",
    voices: "voices.bin",
    tokens: "tokens.txt",
    lexicon: "lexicon-zh.txt",
  }))
    hashes[k] = lock.modelFiles[n].sha256;
  const workerSource = fs.readFileSync("src/worker.js", "utf8");
  if (!/const EXPECTED\s*=\s*\{\};/.test(workerSource))
    throw Error("Worker lock placeholder missing");
  fs.writeFileSync(
    "dist/worker.js",
    workerSource.replace(
      /const EXPECTED\s*=\s*\{\};/,
      "const EXPECTED=" + JSON.stringify(hashes) + ";",
    ),
  );
  fs.copyFileSync("src/sdk.d.ts", "dist/sdk.d.ts");
  await esbuild.build({
    entryPoints: ["ui/main.tsx"],
    outfile: "site/app.js",
    bundle: true,
    minify: true,
    format: "iife",
    define: { "import.meta.url": "location.href" },
  });
  cp.execFileSync(
    process.execPath,
    [
      "node_modules/tailwindcss/lib/cli.js",
      "-i",
      "ui/styles.css",
      "-o",
      "site/app.css",
      "--minify",
    ],
    { stdio: "inherit" },
  );
  for (const name of ["index.html", "favicon.svg"])
    fs.copyFileSync("ui/" + name, "site/" + name);
  fs.copyFileSync("resource-lock.json", "site/resource-lock.json");
  fs.cpSync("dist", "site/sdk", { recursive: true });
  if (process.env.INCLUDE_LOCAL_RUNTIME === "1" && fs.existsSync("runtime"))
    fs.cpSync("runtime", "site/runtime", { recursive: true });
  else fs.rmSync("site/runtime", {recursive:true,force:true});
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
