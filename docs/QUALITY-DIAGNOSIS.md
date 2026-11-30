# 中文自然度诊断（待人工听辨）

本次保留量化 Kokoro 与本地浏览器 Worker/WASM，不使用云端、Python 推理、系统朗读或远程 phonemizer。

输入：`今天阳光很好，我们一起去公园散步。你想先看花，还是先去湖边？`

Chrome 158.0.8127.37 加载本地资源后断网，实际生成三份 24 kHz 单声道 PCM，转换为 16-bit WAV；未播放、未人工变调或叠加停顿，速度均为 1。

|样本|音色|调用方式|推理耗时|音频时长|
|---|---|---|---|---|
|sentence-baseline.wav|zf_001|现有 SDK 按完整句号/问号分两次调用|20.73 秒|6.87 秒|
|paragraph-context.wav|zf_001|整个短段一次调用同一 Worker 前端，限制 120 字|20.98 秒|6.88 秒|
|alternate-voice.wav|zm_010|与基线相同按句调用|21.13 秒|6.86 秒|

证据：`evidence/quality-samples.json`；复现：显式启动本地静态服务器后执行 `node tests/quality-samples.mjs`。段落模式为诊断用内部调用，不是新增公共 SDK API。

## 已核对的路径与限制

- SDK 分句保留这段输入的逗号、句号、问号，没有在 JS 层逐字调用。段落样本保留整个输入，但不保证模型内部也保留全部上下文。
- 固定 sherpa-onnx 源码 `38016c6e0622e90bf417c35e8b47e0eb805af417` 的 `sherpa-onnx/csrc/offline-tts-kokoro-impl.h` 显示真实前端使用本地词典最长匹配；未命中中文字符可能被跳过，未知音素 token 也可能被跳过。这是需要进一步核对具体输入覆盖率的真实风险，不能用“PCM 非空”排除吞字。
- 该前端将中文标点映射到 ASCII token，再做按标点拆分、短句合并及长句拆分；默认最大 20 words，其中每个 CJK 字符计一个 word。因此仅把 JS 调用合并为短段，可能仍被原生前端再次分开，不足以承诺自然度提升。
- 词典本身及预编译 runtime 的再分发 notices 尚未核清，均只使用已有本地资源验证，不随 Release/Pages 托管。未引入另一个许可未确认前端。
- 已对实际本地词典/tokens 做最长匹配静态覆盖核查：本段没有缺失中文字符、未知音素或缺失标点 token，26 个匹配单元。证据为 `evidence/frontend-coverage.json`，复现为 `node tests/frontend-coverage.mjs`。这只是静态覆盖检查，原生拆句/合并可能改变匹配，不等于已捕获运行时 token 轨迹，也不能排除多音字选择错误。
- 本次尚未导出真实原生 token/音素轨迹，也未完成人工听辨。不能宣称不存在吞字、音素错误、机械化或自然度已经改善。三份音频供听辨；功能测试通过与声音质量是不同结论。

上游源码：<https://github.com/k2-fsa/sherpa-onnx/blob/38016c6e0622e90bf417c35e8b47e0eb805af417/sherpa-onnx/csrc/offline-tts-kokoro-impl.h>
