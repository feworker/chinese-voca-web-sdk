import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AudioLines, Check, Play, Square, FolderOpen } from "lucide-react";
import { Button } from "./components/ui/button";
import { Textarea } from "./components/ui/textarea";
import { ChineseVoca, type Resources, type Voice } from "../src/sdk.js";
const zh = {
  title: "中文离线语音",
  subtitle: "文字留在你的浏览器，语音由本地模型生成。",
  model: "模型资源",
  select: "选择本地文件",
  load: "加载模型",
  fileHint:
    "选择 model.int8.onnx、voices.bin、tokens.txt、lexicon-zh.txt、engine.js、engine.wasm、bindings.js 七个本地文件。运行时和词典由你自行向上游取得；页面不会自动下载这些资源。",
  memory:
    "模型与音色约 168 MB，建议桌面浏览器和至少 2 GB 可用内存。首次加载和合成可能需要数十秒。",
  text: "朗读内容",
  voice: "中文音色",
  speed: "语速",
  read: "朗读",
  stop: "停止",
  idle: "请选择模型文件",
  ready: "模型已就绪",
  loading: "正在加载资源",
  initializing: "正在初始化中文模型",
  resources: {
    engine: "运行时脚本",
    wasm: "WASM",
    bindings: "接口脚本",
    model: "中文模型",
    voices: "音色库",
    tokens: "词元表",
    lexicon: "中文词典",
  },
  synthesis: "正在生成语音",
  playing: "正在播放",
  cancelled: "已停止，可再次朗读",
  error: "操作失败，请检查文件和浏览器内存",
  missing: "需要完整的四个模型文件",
  privacy: "加载后在浏览器 Worker 中推理，不上传文字，不使用云端语音服务。",
  hint: "朗读使用系统扬声器，仅在你点击后播放。",
  source: "开源项目与使用文档",
  footer: "Kokoro v1.1-zh · 24 kHz · 浏览器 WASM",
  count: "字 / 1000",
  voiceNames: ["女声一", "女声二", "男声一"],
  files: (count: string) => `${count} 个文件`,
  duration: (seconds: string) => `${seconds} 秒`,
  errors: {
    RESOURCE_OR_INFERENCE: "资源校验或推理失败，请使用匹配版本的完整文件。",
    WORKER: "浏览器工作线程无法启动，请使用 HTTPS 或本地服务器。",
    MODEL_LOAD: "中文模型初始化失败，请检查版本与可用内存。",
    WASM_ABORT: "语音运行时出错，请检查浏览器内存与资源。",
    BUSY: "请先停止或等待当前操作完成。",
    DURATION_LIMIT: "语音超出时长限制，请缩短文字。",
    INVALID_TEXT: "请输入有效文字，不超过 1000 字。",
    INVALID_RESOURCE: "需要完整的模型与运行时资源。",
  },
};
const decimal = new Intl.NumberFormat("zh-CN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const integer = new Intl.NumberFormat("zh-CN");
function errorMessage(error: unknown) {
  const e = error as { code?: keyof typeof zh.errors; message?: string };
  return (
    (e.code && zh.errors[e.code]) ||
    (e.message === zh.missing ? zh.missing : zh.error)
  );
}
function Home() {
  const [text, setText] = useState(
      "你好，今天阳光很好。让我们一起开始新的一天。",
    ),
    [voice, setVoice] = useState<Voice["id"]>("zf_001"),
    [speed, setSpeed] = useState(1),
    [files, setFiles] = useState<File[]>([]),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false),
    [status, setStatus] = useState(zh.idle),
    [error, setError] = useState(""),
    [progress, setProgress] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const sdk = useRef<ChineseVoca | null>(null);
  const operation = useRef(0);
  function client() {
    return (sdk.current ??= new ChineseVoca({
      workerUrl: new URL("./sdk/worker.js", location.href),
      onProgress: (p) => {
        if (p.stage === "load") {
          setStatus(
            `${zh.loading} · ${zh.resources[p.resource as keyof typeof zh.resources] || ""}`,
          );
          if (typeof p.loaded === "number" && typeof p.total === "number")
            setProgress(p.loaded / p.total);
        } else if (p.stage === "initialize") setStatus(zh.initializing);
        else if (p.stage === "playback") {
          setStatus(zh.ready);
          setBusy(false);
        } else setStatus(zh.synthesis);
      },
    }));
  }
  async function load() {
    const id = ++operation.current;
    setBusy(true);
    setError("");
    setStatus(zh.loading);
    try {
      if (id !== operation.current) return;
      const map = Object.fromEntries(files.map((f) => [f.name, f]));
      const resources = {} as Resources;
      for (const [key, name] of Object.entries({
        model: "model.int8.onnx",
        voices: "voices.bin",
        tokens: "tokens.txt",
        lexicon: "lexicon-zh.txt",
      })) {
        if (!map[name]) throw Error(zh.missing);
        (resources as unknown as Record<string, unknown>)[key] = map[name];
      }
      for (const [key, name] of Object.entries({
        engine: "engine.js",
        wasm: "engine.wasm",
        bindings: "bindings.js",
      })) {
        if (!map[name]) throw Error(zh.missing);
        (resources as unknown as Record<string, unknown>)[key] = map[name];
      }
      await client().load(resources);
      if (id !== operation.current) return;
      setLoaded(true);
      setStatus(zh.ready);
      setProgress(1);
    } catch (e) {
      if (id !== operation.current) return;
      const cancelled = (e as { code?: string }).code === "CANCELLED";
      setStatus(cancelled ? zh.cancelled : zh.error);
      if (!cancelled) setError(errorMessage(e));
      setLoaded(false);
    } finally {
      if (id === operation.current) setBusy(false);
    }
  }
  async function read() {
    const id = ++operation.current;
    setBusy(true);
    setError("");
    setStatus(zh.synthesis);
    try {
      const a = await client().speak(text, { voice, speed });
      if (id !== operation.current) return;
      setStatus(
        `${zh.playing} · ${zh.duration(decimal.format(a.pcm.length / 24000))}`,
      );
    } catch (e) {
      if (id !== operation.current) return;
      setStatus(
        (e as { code?: string }).code === "CANCELLED" ? zh.cancelled : zh.error,
      );
      if ((e as { code?: string }).code !== "CANCELLED")
        setError(errorMessage(e));
    } finally {
      if (id === operation.current && sdk.current?.state !== "speaking")
        setBusy(false);
    }
  }
  function stop() {
    ++operation.current;
    client().cancel();
    setBusy(false);
    setStatus(zh.cancelled);
  }
  return (
    <>
      <header className="print-hidden border-b border-border bg-muted px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <AudioLines className="text-primary" aria-hidden="true" />
          <span className="font-semibold">Chinese Voca</span>
          <span className="ms-auto text-xs text-muted-foreground">
            {zh.footer}
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl p-4 md:p-8">
        <h1 className="text-2xl font-semibold">{zh.title}</h1>
        <p className="mb-6 mt-2 text-muted-foreground">{zh.subtitle}</p>
        <section className="rounded-md border border-border bg-card p-4">
          <h2 className="mb-2 font-semibold">{zh.model}</h2>
          <p className="text-muted-foreground">{zh.fileHint}</p>
          <div className="print-hidden my-3 flex flex-wrap gap-2">
            <input
              ref={input}
              className="hidden"
              type="file"
              multiple
              onChange={(e) => {
                setFiles(Array.from(e.target.files || []));
                setLoaded(false);
                setError("");
              }}
              aria-label={zh.select}
            />
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              <FolderOpen size={16} aria-hidden="true" />
              {zh.select}
            </Button>
            <Button disabled={busy || files.length < 4} onClick={load}>
              {zh.load}
            </Button>
            <span className="self-center text-xs text-muted-foreground">
              {files.length ? zh.files(integer.format(files.length)) : ""}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{zh.memory}</p>
          <progress
            className="mt-3"
            value={progress}
            max="1"
            aria-label={zh.loading}
          />
          <p className="mt-2 text-xs" role="status">
            {status}
          </p>
          {error && (
            <p role="alert" className="mt-2 break-all text-destructive">
              {error}
            </p>
          )}
        </section>
        <section className="mt-4 rounded-md border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="text" className="font-semibold">
              {zh.text}
            </label>
            <span className="text-xs text-muted-foreground">
              {text.length} {zh.count}
            </span>
          </div>
          <Textarea
            className="print:hidden"
            id="text"
            maxLength={1000}
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="hidden whitespace-pre-wrap print:block">{text}</p>
          <fieldset className="mt-4">
            <legend className="mb-2 text-xs text-muted-foreground">
              {zh.voice}
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(["zf_001", "zf_002", "zm_010"] as const).map((v, i) => (
                <Button
                  key={v}
                  variant={voice === v ? "selected" : "outline"}
                  aria-pressed={voice === v}
                  disabled={busy}
                  onClick={() => setVoice(v)}
                  className="justify-between"
                >
                  <span>
                    {zh.voiceNames[i]}{" "}
                    <span className="text-xs opacity-70">{v}</span>
                  </span>
                  {voice === v && <Check size={16} aria-hidden="true" />}
                </Button>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 flex items-center gap-4">
            <label htmlFor="speed" className="text-xs text-muted-foreground">
              {zh.speed}
            </label>
            <input
              className="min-w-0 flex-1"
              id="speed"
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={speed}
              disabled={busy}
              onChange={(e) => setSpeed(Number(e.target.value))}
            />
            <output htmlFor="speed">{decimal.format(speed)}×</output>
          </div>
          <div className="print-hidden mt-4 flex gap-2">
            <Button disabled={!loaded || busy || !text.trim()} onClick={read}>
              <Play size={16} aria-hidden="true" />
              {zh.read}
            </Button>
            <Button
              variant="outline"
              disabled={!loaded && !busy}
              onClick={stop}
            >
              <Square size={16} aria-hidden="true" />
              {zh.stop}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{zh.hint}</p>
        </section>
        <p className="mt-4 text-xs text-muted-foreground">{zh.privacy}</p>
        <a
          className="mt-2 inline-block text-xs text-primary underline"
          href="https://github.com/feworker/chinese-voca-web-sdk"
        >
          {zh.source}
        </a>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Home />);
