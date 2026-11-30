// Captures already-completed browser acceptance and real-page visual evidence.
const fs = require("node:fs"),
  cp = require("node:child_process");
const orca = process.env.ORCA_CLI_COMMAND || "orca";
if (process.argv[2] === "--store") {
  const name = process.argv[3],
    file = process.argv[4];
  if (!/^[a-z-]+\.png$/.test(name) || !file)
    throw Error("Expected safe screenshot name and captured file path");
  fs.mkdirSync("evidence", { recursive: true });
  fs.copyFileSync(file, "evidence/" + name);
  console.log("Stored " + name);
  process.exit(0);
}
const testPage = process.argv[2],
  uiPage = process.argv[3];
if (!testPage || !uiPage)
  throw Error(
    "Usage: node scripts/capture-browser.cjs <test-page-id> <ui-page-id>",
  );
function run(args) {
  const result = JSON.parse(
    cp.execFileSync(orca, args.concat("--json"), {
      encoding: "utf8",
      timeout: 120000,
    }),
  );
  if (!result.ok) throw Error(JSON.stringify(result));
  return result.result;
}
fs.mkdirSync("evidence", { recursive: true });
const acceptance = JSON.parse(
  run([
    "eval",
    "--page",
    testPage,
    "--expression",
    "JSON.stringify(acceptance)",
  ]).result,
);
if (acceptance.state !== "done" || acceptance.tests.some((t) => !t.ok))
  throw Error("Browser acceptance has not passed");
fs.writeFileSync(
  "evidence/browser-acceptance.json",
  JSON.stringify(
    {
      ...acceptance,
      networkRule:
        "network route ** --abort after prepareAcceptance; every HTTP request aborted during runAcceptance",
      audioPlayback: false,
    },
    null,
    2,
  ) + "\n",
);
function shot(name) {
  const r = run(["screenshot", "--page", uiPage]);
  fs.copyFileSync(r.path, "evidence/" + name + ".png");
}
run(["viewport", "--page", uiPage, "--width", "1280", "--height", "1000"]);
shot("desktop-default");
run([
  "eval",
  "--page",
  uiPage,
  "--expression",
  "document.querySelector('textarea').focus(); 'focused'",
]);
shot("desktop-focus");
run([
  "viewport",
  "--page",
  uiPage,
  "--width",
  "390",
  "--height",
  "844",
  "--mobile",
]);
shot("mobile-default");
run([
  "eval",
  "--page",
  uiPage,
  "--expression",
  "document.documentElement.classList.add('dark'); 'dark'",
]);
shot("mobile-dark");
run([
  "eval",
  "--page",
  uiPage,
  "--expression",
  "document.documentElement.classList.remove('dark'); 'light'",
]);
const measurements = run([
  "eval",
  "--page",
  uiPage,
  "--expression",
  "({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overscroll:getComputedStyle(document.documentElement).overscrollBehavior,textareaFocus:getComputedStyle(document.querySelector('textarea')).boxShadow,buttons:[...document.querySelectorAll('button')].map(b=>({label:b.innerText,height:b.getBoundingClientRect().height,disabled:b.disabled,pressed:b.getAttribute('aria-pressed')}))})",
]);
fs.writeFileSync(
  "evidence/ui-measurements.json",
  JSON.stringify(JSON.parse(measurements.result), null, 2) + "\n",
);
run(["viewport", "--page", uiPage, "--width", "1280", "--height", "1000"]);
console.log(
  "Captured browser acceptance, screenshots, and mobile computed measurements in evidence/.",
);
