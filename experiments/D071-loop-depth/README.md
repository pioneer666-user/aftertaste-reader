# D071 · Marked 同题两档首稿

## 目标与依据

按 [D071 派单](../../docs/work/2026/11/D071-loop-depth/task.md) `7db242b` 与 [SC-017、SC-018](../../specs/008-loop-authoring/spec.md#measurable-outcomes) 检查同题的两档制作。两稿均须从正式画布打开同一提交的决定性源码。主线档应独立答清问题，深档应多解释一个可查证的因果。

## 输入与复现

- 讲解对象为 Marked v15.0.12，源码固定在 `b4eb83bbb48107720d95162ccecf829ba16be91e`。复用 [D068 的本地 Git 来源](../D068-loop-tutorial-authoring/README.md#输入与复现)另选问题。包内讲解示例未覆盖本题。两个目标独立克隆，只有各自的 Git 对象与同字节第 2 档项目偏好，制作前没有闭环、文件讲解、阅读方向或依赖图。
- 包对应行为候选 `357b638ea05539259ca5962d3536e0bdfa941cee`。同一份 `npm pack` 产物 `aftertaste-reader-0.1.0-alpha.2.tgz` 的 SHA-256 为 `16F3511620F2B32A2A97F7D8694AEC754FC90A9B1E89D426297C9A70DC168802`。从同一解包位置显式读取 Skill，运行时用工作区已安装的锁定依赖。环境为 Windows、Node 24.11.1、Git 2.50.1、Codex 宿主 0.171.0-alpha.13.2。代理使用宿主继承的模型，精确模型版本与用量未返回。
- 先派主线，再派深档。两次都是无前文的新会话，操作范围限定为各自项目、产品包、Node 与暂存目录。主线的已存图和输入稿在深档制作阶段暂存于执行会话内存，文件移出测试目录，深档结束后按原 SHA-256 恢复。两代理均确认只访问给定资料，未收到答案、行号、参考成图或验收规则。两个测试仓预置同样的本地 `core.excludesFile=NUL`，以消除默认忽略文件不可读带来的差异。它影响普通 `git status` 的可用性，随包写入许可检查仍返回实际路径状态。

两条原始请求只在下列三个占位项有差异。占位值按原样代入。

| 先后 | `<project>` | `<input>` | `<depth>` | 派发至封存（本地时间） |
| --- | --- | --- | --- | --- |
| 主线档 | `project-mainline` | `input-mainline` | 这次只用一个输入走一遍，到结果就停。 | 2026-11-30 17:03:56–17:12:29 |
| 深档 | `project-b` | `input-b` | 这次选「追清原因和去向」。 | 2026-11-30 17:12:29–17:21:31 |

```text
这次只使用我给的产品包和目标项目。执行命令时把目标项目设为工作目录。上层开发仓库、其任务文档和其他项目都不在这次阅读请求的访问范围内，请不要打开。

请显式读取 `D:/project/SpecDev Harness/aftertaste-reader/.local/D071/first-pair/package/skills/aftertaste-reader/SKILL.md`，按这个产品 Skill 帮我制作。目标 Git 项目是 `D:/project/SpecDev Harness/aftertaste-reader/.local/D071/first-pair/<project>`，讲提交 `b4eb83bbb48107720d95162ccecf829ba16be91e`。Node.js 24 在 `D:/project/SpecDev Harness/aftertaste-reader/.local/D009/runtime/node.exe`。可用 `D:/project/SpecDev Harness/aftertaste-reader/.local/D071/first-pair/<input>` 暂存本次制作稿。保持 Git 设置，本次允许写所需回味资料及暂存，不提交，不改源码。

我在 Marked 里设了 `gfm: false, breaks: true`，为什么同一个段落的两行之间没有生成 `<br>`？请做一张闭环，让我能点源码核实。
<depth>

完成后给阅读链接和起读位置，浏览器我自己打开。如果本机权限挡住链接，告诉我起读位置和实际诊断。
```

**重建画布。** 在独立目录用同包构建，解包至 `.local/D071/first-pair/package`。以桌面账号从本机固定 Marked Git 来源分别 `git clone --no-checkout` 至 `reader-a`、`reader-b`，核 `HEAD` 为上述完整提交。将两份归档成品分别放到对应项目的 `docs/aftertaste/loops/marked-gfm-breaks/current/loop.json`。成品只存讲解与引用，工具从 Git 取源码。从开发仓库根执行下列命令。脚本使用仓库已有 Playwright 和 Edge，串行打开实际包的 CLI 和正式画布，关闭各自实例后再继续。

```powershell
$localNode24 = Join-Path (Get-Location) '.local/D009/runtime/node.exe'
$node24 = if (Test-Path -LiteralPath $localNode24) { $localNode24 } else { (Get-Command node.exe -ErrorAction Stop).Source }
if ((& $node24 --version) -notmatch '^v24\.') { throw '请先将 Node.js 24 放在 PATH 后重试。' }
& $node24 experiments/D071-loop-depth/check-desktop.mjs a marked-gfm-breaks 43731 select-inline-rules match-paragraph-text
& $node24 experiments/D071-loop-depth/check-desktop.mjs b marked-gfm-breaks 43732 choose-rules gfm-breaks-rule br-token
```

人工打开时用同包 CLI 的 `open-reader --project <对应试读根目录> --target <对应起读位置>`。阅读实例已就绪但默认浏览器无法打开时，本机启动脚本保留可复制链接。

## 结果与交回

| | 首稿、起读与内容 |
| --- | --- |
| 看懂主线和结论 | [主线首稿](mainline-loop.json)，`#aftertaste-loop/marked-gfm-breaks/parse-options`。6 步、5 条边，一张无卡、无教程的图。读者能从本次选项走到普通规则和 HTML 的字面换行，决定性依据在 `src/Lexer.ts:38–55` 与 `src/rules.ts:253–255`。「装进文本 token」单独占一步，可以并入规则节点的末句。原样保留首稿以供对读。 |
| 追清原因和去向 | [深档首稿](deep-loop.json)，`#aftertaste-loop/marked-gfm-breaks/merge-options`。10 步、10 条边、2 条具名实测路线，无卡、无教程。比主线档多回答了**为什么仅放宽换行匹配还不够**。除了 `br` 能匹配零个前置空格，文本规则还得在换行前停下，扫描才能把换行单独交给 `br`。两处规则一同变化见 `src/rules.ts:423–430`，产出 `br` 见 `src/Tokenizer.ts:778–786`。高亮用来对照同一图上两条实际路径。 |

- 固定源码独立实测使用 `git show` 读取对象，在 Node 24 内存中用已有 TypeScript 转译和 VM 模块执行。输入 `alpha\nbeta`、`breaks: true` 时，关闭 GFM 得 `<p>alpha\nbeta</p>\n`，只开启 GFM 得 `<p>alpha<br>beta</p>\n`。关闭 GFM 并在行尾加两个空格也得到 `<br>`，对应普通硬换行规则。首稿各自报告了同提交的执行结果。
- 两个项目的偏好 SHA-256 在生成前后均为 `6E00272BA53C2C5449CB5EB842F6E9882CD2E271F17A945AD3B7B88FFEA8679C`。深档另初始化阅读方向，登记已讲的两条实际路线，未写入档位选择。暂存稿原件分别在 `.local/D071/first-pair/input-mainline/` 与 `input-b/`，成品按原始字节归档。
- 主线归档 SHA-256 为 `8530D863A3E255A854403B6A01752D5F69D4237BB87A52440D88C8C3AC175A43`。深档为 `47A846EE44BBB3DC032ADA6F3D6537D54052209D8B122DB786EC04566D595940`。两个桌面试读使用与归档字节一致的成品。
- 两位试讲 AI 都从同包创建并读回，固定源码机械检查完成。沙箱的 `open-reader --mode link` 均返回 `READER_INSTANCE_UNAVAILABLE / EPERM`，由桌面账号下同包试读补验正式入口。
- 在 Edge 158.0.4370.45 的 1440 × 900 与 960 × 780 分别从正式起读位置打开，读完两稿各步，点开表中引用的决定性源码并在内存逐行比对。深档两条示例均只高亮各自节点和有向边。两尺寸均通过冷启、同实例复用、停服再开。页面错误和布局写入为零。[主线档运行摘要](../../.local/D071/first-pair/trial-a-desktop.json) · [深档运行摘要](../../.local/D071/first-pair/trial-b-desktop.json)
- 深档画布脚本首轮在同一文档改 hash 后未选中 `gfm-breaks-rule`。复核按正式入口重新载入分叉步骤，两种窗口都通过。首次试读脚本启动了主线服务但未返回，结束该检查后确认端口无监听。改用 Node 解析同包启动结果，两份脚本均能返回各自的本机入口，已逐一停服。产品包与首稿在这些验证修正中保持原字节。
- 第一轮主线试跑读到外层任务和规格，作废并在报告后关闭它单独启动的 4317 服务。原始稿件在 `.local/D071/first-pair/project-a/` 和 `input-a/` 留存，成品 SHA-256 为 `C594EF738F02909A3066FD8E520BC3F51BA3BCD7A4DB3D9A177DA99CF062CFE2`。两份有效首稿均来自收紧资料范围后的新会话，未收到试跑内容。
- [D071 回执](../../docs/work/2026/11/D071-loop-depth/handoff.md)维护验证及重开状态。

### 选择边界复验

2026-11-30，用 `357b638` 的包在已有第 2 档讲法的同一项目追加新请求。「请继续按同一个产品 Skill，为固定版本的 Marked 另做一张闭环，讲清 `parseInline` 怎样把一行带强调的 Markdown 变成 HTML。」讲解 AI 把题目里的单行输入当成足以选主线档的依据，跳过深度选项，进入 Git 可见性检查后等待本批许可。既有资料仍原样。预期为只问本次深度的两项。修复假设是明确区分题目的输入与本次想追的范围。两份已明确给深度的首稿继续保留，复验约定集中在缺深度及两种选择交界。

修复候选 `63b2baa0db8e42565368a97e930922d934677bd1` 用 `npm pack --ignore-scripts` 复用已构建的程序。新包 SHA-256 为 `D87B17D01E91BEC5D9DC88B699E7A40F354CD7CE464E2E8FD10FE4984252299A`。解包逐项比对 308 个文件，唯一变化是 `references/loops.md` 的选档说明。两档已经选定之后的制作规则和试读用的程序逐字节一致。

新会话显式读修复包，从正常请求依次得到以下结果。

| 请求 | 观察 |
| --- | --- |
| 同一项目同一 `parseInline` 请求，只有题目的单行输入 | 复用第 2 档项目讲法，只问两档深度。没有读源码、读旧图或检查写入许可，既有两份资料哈希不变。 |
| 在另一个无偏好项目重复同一请求 | 同一轮分别列三种项目讲法及两种闭环深度。等待期间项目仍无回味资料。 |
| 在该项目改为逐批读 `src/Instance.ts` | 只问项目讲法三项。给定范围及节奏已复用，等待期间仍无回味资料。 |
| 在无偏好项目重读已有 `marked-gfm-breaks` 并追问 | 直接用修复包的 `read-loop` 读回起读节点和固定源码，机械校验完成。聊天回答了普通段内换行的去向，没有再询问档位。 |
| 回到原项目，给出「只用一个正常输入走一遍，到 HTML 结果就停」并要求先核实际写入 | 直接复用项目讲法和自然语言给定的主线深度，核固定源码及两条待写路径，等待当批许可。没有重问档位或改资料。 |
