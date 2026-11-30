# 中文离线语音 SDK

这是通过浏览器 Worker 和 sherpa-onnx SIMD WASM **真正执行本地中文模型推理**的
SDK。模型为上游 Kokoro INT8 v1.1-zh，输出单声道 24 kHz Float32 PCM。
没有 Python 推理接口、系统 `speechSynthesis`、预录音频替代或云端回退。

## 首版状态与限制

- 版本 0.1.0，**尚未发布到 npm**。
- 真实 Chromium 156 / Electron 45.4.1 浏览器已验证。Safari、Firefox、iPad
  和真实移动设备均未验证，不宣称支持。
- SDK 暴露三种中文音色：`zf_001`、`zf_002`、`zm_010`，对应上游索引 3、4、59。
  完整模型原有 103 种音色；首版保留完整音色文件，没有偷偷重映射，也不是自训模型。
- 浏览器推理**尚不能保证实时**。首次探针约 2.02 秒音频耗时 35.76 秒；后续短句
  暖启动测试约耗时 2.44–2.83 秒，之前后台测试则耗时 17.69–24.08 秒。
  页面调度、预热、CPU 和内存会影响结果；不能用 Python 速度替代浏览器速度。
- 按句分批生成，回调在整批 PCM 产生后触发，**不是采样级流式输出**。
- 最多 1000 个 UTF-16 代码单元，单批最多 120 个；语速 0.5–2.0；输出上限 120 秒。
  时长检查在每批完成后执行，不能代替运行中的立即停止。

## 资源与内存

模型 114,203,914 字节，完整音色 53,790,720 字节，词典约 2.12 MB，WASM 约 13.74 MB。
这明显大于参考项目约 8 MB 的英文资源。建议桌面环境至少有 **2 GB 可用内存**。
WASM 初始堆为 512 MiB，可增长；模型副本、激活张量、输入缓冲和 PCM 还会增加占用。
不能把资源文件大小当成峰值内存，也不保证所有浏览器能避免 OOM。

## 本地使用

```sh
npm ci --ignore-scripts
npm test
npm run typecheck
npm run build
npm run serve
```

打开 `http://127.0.0.1:8769/site/index.html`。服务器只传静态资源，不接收文本推理。
请使用 localhost 或 HTTPS，不使用 `file://`。

1. 按[英文 README 的显式获取命令](../README.md#build-and-run-locally)取得并校验上游运行时和模型。
2. `node prepare.cjs <官方 v2.0.3 归档>` 只提取 JS/WASM，去掉英文模型预加载；
   不提取 `.data`、piper-phonemize 或 GPL 资源，也不编译原生代码。
3. 页面选择 `model.int8.onnx`、`voices.bin`、`tokens.txt`、`lexicon-zh.txt`。
   必须一并选择准备好的 `engine.js`、`engine.wasm`、`bindings.js`，共七个本地文件；页面没有默认运行时 URL，构建默认不复制运行时。
4. 点击加载，选择音色和语速，再点击朗读。**只有点击朗读才播放扬声器**。
5. 停止会立即终止 Worker，并停止正在播放的 Web Audio；再次朗读可重建模型。

中文词典的独立再分发许可尚未核实，必须由使用者自行向上游取得并评估。
项目不打包词典、FST、espeak 数据、piper-phonemize 或许可不明的字典。
固定预编译运行时的准确第三方通知也仍存在[发布阻塞](../PUBLISH-BLOCKER.md)，
不能把“ORT 一般使用 MIT”当作对应二进制许可清单已核实。

## API

```js
import { ChineseVoca } from './dist/sdk.js';
const tts = new ChineseVoca();
await tts.load({
  engine: engineFile, wasm: wasmFile, bindings: bindingsFile,
  model: modelFile, voices: voicesFile, tokens: tokensFile, lexicon: lexiconFile,
});
const audio = await tts.synthesize('你好，今天阳光很好。', {
  voice: 'zf_002', speed: 1,
  onSentence: ({ pcm, index }) => console.log(index, pcm.length),
});
// audio.pcm 是 Float32Array；此处尚未播放音频。
tts.cancel();
await tts.dispose();
```

普通 script 使用 `dist/sdk.global.js`，全局入口为 `ChineseVocaSDK.ChineseVoca`，
并显式传入 `workerUrl: './dist/worker.js'`。

所有模型资源支持 File/Blob、ArrayBuffer、TypedArray 或显式 `{url, sha256?}`。
构建后的 Worker 对所有资源核对固定 SHA-256，包括用户选择的 File。
没有默认模型下载或隐式外部模型地址；SDK 自身的 Worker 脚本加载一次后缓存为 Blob，
因此在资源已加载、网络被拦截的情况下也能停止后再次运行。

详细生命周期、错误、CSP 和迁移说明见 [API.md](API.md)；真实验收证据见
[VERIFICATION.md](VERIFICATION.md) 和 `evidence/browser-acceptance.json`。
