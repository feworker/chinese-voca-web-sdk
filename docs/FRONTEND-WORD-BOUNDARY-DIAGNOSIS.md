# 中文按字卡顿：词边界与音素路径诊断

## 已定位的具体前端差异

不是“模型小所以必然卡顿”的结论。固定 sherpa Kokoro 词典路径与官方 Kokoro/Misaki v1.1 中文路径存在明确的**词边界 token 差异**：

- 实际本地词典 `我们 我 3 ㄇ ㄣ 5`、`一起 ㄧ 4 ㄑ ㄧ 3`、`散步 ㄙ ㄢ 4 ㄅ ㄨ 4` 中，文本空格只是音素字段分隔。解析为数组后没有每汉字插入 space token。
- sherpa `TokenizeFromLexiconStr` 将最长匹配词的 `ConvertPhonemeStringsToIds` 直接追加到 `sentence_ids`，没有插入词与词之间的 `/`。无输入空格时也没有 token 16（空格）。因此“每个汉字人为插空格”不是已发现的根因。
- 官方 Misaki v1.1 `ZHFrontend.__call__` 在相邻非标点/非英文词之间设置前一个词的 `whitespace='/'`，词内音素连写。官方 Kokoro 选择 v1.1 的 ZHG2P 之后把该音素串送入模型。
- 实际 `tokens.txt` 与这一表示兼容：`/ → 7`、space `→ 16`，中文以注音及专用韵母字符表示，声调 `1/2/3/4/5 → 171/172/169/173/170`。例如 `uo → 我`、`ong → 中`、`van → 元`，与 Misaki `ZH_MAP` 一致；不是应把注音替换为 IPA 或去掉数字声调。

固定短句只有 **9 个汉字**：`我们一起去公园散步。`

词典路径静态序列：
`我3ㄇㄣ5ㄧ4ㄑㄧ3ㄑㄩ4ㄍ中1元2ㄙㄢ4ㄅㄨ4.`

遵循 Misaki v1.1 词边界约定的固定诊断序列：
`我3ㄇㄣ5/ㄧ4ㄑㄧ3/ㄑㄩ4/ㄍ中1元2/ㄙㄢ4ㄅㄨ4.`

分词固定为 `我们 / 一起 / 去 / 公园 / 散步`，词内连续，不在“公/园”等单字间加分隔。词典没有完整“公园”条目，诊断按同一词内的公、园音素合并；`一起` 保留词典已提供的“一”四声变调。不更改声调、不删除标点、不随机变速或插静音。

## 真正浏览器对比

使用相同本地量化模型、103 音色库、runtime 和全部原锁定 hash；浏览器先显式加载本地资源，然后断网，音色 `zf_001`、速度 1，不自动播放。诊断 Worker 调用已有的 `generateWithConfig(text, {tokens, ...})`，**不能**用 `generate(config)` 偷传 tokens/extra：本地 bindings 的后者只转发 sid/speed，会静默丢掉这些字段。正式 SDK/Worker 未替换。

|文件（均在 evidence/）|路径|样本数 / 24 kHz|耗时|
|---|---|---:|---:|
|short-lexicon-diagnostic.wav|现有中文词典文本路径|48,832|5.85 秒|
|short-word-boundaries-diagnostic.wav|固定连续词内音素 + 词间 `/`|49,212|6.06 秒|
|paragraph-lexicon-diagnostic.wav|原有整段文本，一次原生调用|164,939|20.89 秒|
|paragraph-word-boundaries-diagnostic.wav|同段显式词分组音素路径|159,694|20.19 秒|

段落仍为 `今天阳光很好，我们一起去公园散步。你想先看花，还是先去湖边？`。两条段落路径保留相同音素、声调及标点，只控制词边界表示；段落中的“很好”“你想”涉及语境第三声变调，当前词典/诊断都保留原值，**没有冒充完整 Misaki tone-sandhi 实现**。完整通用前端还需要可信离线分词及语境变调，不能仅在每个最长匹配条目之间盲目加 `/`，否则会将缺词典条目退回单字的情况变成错误词界。

完整证据：`evidence/frontend-comparison.json` 含输入、音素字段、静态词典匹配、PAD 包裹的 token IDs、分隔位置、耗时、PCM 样本数。尝试启用 debug 日志后该预编译 WASM 没有返回日志，`trace=[]`；**词典侧序列是固定源码逻辑的静态复现，并非原生 trace**。直接 tokens 侧是实际传入已核实 bindings/API 的序列，不与空 debug 日志混淆。

## 哪个参数真的控制拆分

固定 sherpa 源码中 Kokoro `batch_size=1`，`max_num_sentences != 1` 会提示 ignored；它不是每字停顿或 20 字拆分控制项。文本词典分支通过 `extra.max_words_in_sentence`（默认 20）和 `min_words_in_sentence`（默认 5）控制按标点、词计数拆分/合并，每个 CJK 字算一个 word；短句只有 9 字，不能把其卡顿归因于触发 20 字上限。tokens 分支按标点拆分/短 token 段合并，固定源码该分支并未使用文本分支的 max_words 控制；本次没有猜测或修改该参数。

## 结论与边界

已发现并隔离可检验的前端兼容性差异：**丢失官方 v1.1 词边界 `/`，以及静态词典不足以等价实现语境变调**。这证明前端不能简单视为完全等价，但不证明这就是用户听到所有卡顿的唯一根因，也不证明增加词界已更自然；需先人工听辨两份短句和两份段落。没有改生产输入、模型、资源 hash、公开原三样本或 v0.1.0 tag，没有加入未确认许可词典/远程 phonemizer，没有运行 Python 推理、训练或自编译。

复现：本地静态服务器端口 8769、已有显式本地资源齐备时 `node tests/frontend-comparison.mjs`；`npm test` 含新增固定序列回归，检查词内连续、词界数量、声调/标点保留、未知字符失败及删除新增 `/` 后与基线 token 完全一致。

## 固定上游引用（只读源码核查）

- sherpa v2.0.3：<https://github.com/k2-fsa/sherpa-onnx/blob/38016c6e0622e90bf417c35e8b47e0eb805af417/sherpa-onnx/csrc/offline-tts-kokoro-impl.h>
- Misaki：<https://github.com/hexgrad/misaki/blob/fba1236595f2d2bf21d414ba6e57d25256afada3/misaki/zh_frontend.py>（PaddleSpeech 改编部分头部 Apache-2.0，未引入其数据或运行时依赖）
- Misaki v1.1 入口：<https://github.com/hexgrad/misaki/blob/fba1236595f2d2bf21d414ba6e57d25256afada3/misaki/zh.py>
- Kokoro pipeline：<https://github.com/hexgrad/kokoro/blob/dfb907a02bba8152ca444717ca5d78747ccb4bec/kokoro/pipeline.py>
