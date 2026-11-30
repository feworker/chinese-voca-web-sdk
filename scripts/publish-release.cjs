// Explicit maintainer command; never publishes to npm.
const fs = require("node:fs"),
  cp = require("node:child_process");
if (!process.argv.includes("--publish"))
  throw Error("Use --publish only after source push and required checks pass.");
const version = JSON.parse(fs.readFileSync("package.json")).version;
const status = cp.execFileSync("git", ["status", "--porcelain"], {
  encoding: "utf8",
});
if (status.trim()) throw Error("Commit the intended source changes first");
const files = fs
  .readdirSync("release-assets")
  .filter((n) => n.endsWith(".zip") || n === "SHA256SUMS")
  .map((n) => "release-assets/" + n);
if (files.length < 2) throw Error("Run scripts/package-release.cjs first");
cp.execFileSync(
  "gh",
  [
    "release",
    "create",
    "v" + version,
    ...files,
    "--repo",
    "feworker/chinese-voca-web-sdk",
    "--verify-tag",
    "--title",
    "v" + version,
    "--notes-file",
    "RELEASE-NOTES.md",
  ],
  { stdio: "inherit" },
);
