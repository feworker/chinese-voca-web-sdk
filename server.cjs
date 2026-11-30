const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".html": "text/html",
  ".wasm": "application/wasm",
  ".json": "application/json",
};
http
  .createServer((req, res) => {
    const p = path.resolve(
      __dirname,
      "." + decodeURIComponent(req.url.split("?")[0]),
    );
    if (!p.startsWith(__dirname + "/")) {
      res.writeHead(403).end();
      return;
    }
    fs.stat(p, (e, s) => {
      if (e || !s.isFile()) {
        res.writeHead(404).end();
        return;
      }
      res.setHeader(
        "Content-Type",
        types[path.extname(p)] || "application/octet-stream",
      );
      res.setHeader("Content-Length", s.size);
      fs.createReadStream(p).pipe(res);
    });
  })
  .listen(8769, "127.0.0.1", () =>
    console.log("http://127.0.0.1:8769/site/index.html"),
  );
