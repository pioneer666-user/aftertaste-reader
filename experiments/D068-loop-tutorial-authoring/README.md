# D068 · Marked 表格盲测

## 目标与依据

从安装包和固定源码独立制作一份能在正式画布重开的教程。判断讲解是否回答读者的问题，以及哪一次停顿值得保留。依据 [D068 派单](../../docs/work/2026/11/D068-loop-tutorial-authoring/task.md) `9869d9d` 和 [008 的 SC-016](../../specs/008-loop-authoring/spec.md#measurable-outcomes)。

给盲测讲解 AI 的问题原文如下。

> 我用 Marked 解析 GitHub 风格 Markdown。一张两列的表，表头和下面的数据都是两列，可分隔行只写了一列。为什么预览不出表格？请做成一份能从画布开始的闭环教程，让我能点源码核实。

讲解 AI 收到候选安装包入口、固定 Git 项目、上述问题、第二档讲法和本批 Git 可见性许可。它自行选行、制图和编排，首次提交的 8 步教程通过。开场时因沙箱账户和本地仓库所有者不同，`pin` 返回 Git 读取失败，获自动批准在项目所有者环境中恢复。执行补充了最终安装包路径，复核两个包的 289 个构建文件逐件相同，随包材料只校正了工具指南中的步骤 ID 写法。盲测用最终包制作并交付图和教程，读者无需补答。未提供示范稿、路线、节点、步数或交易要求。

## 输入与复现

- [Marked v15.0.12](https://github.com/markedjs/marked/tree/b4eb83bbb48107720d95162ccecf829ba16be91e)，固定提交 `b4eb83bbb48107720d95162ccecf829ba16be91e`。在新隔离目录用 `git clone --depth 1 --branch v15.0.12 https://github.com/markedjs/marked.git <新项目目录>` 准备，核对完整提交。
- 本次使用 Windows、Node 24.11.1、Edge 158.0.4370.45 和候选 `b87a47b` 的本地 npm 安装包。归档含[已存闭环图](loop.json)、[盲测首稿](first-tutorial.json)和[交回稿](tutorial.json)。源码行号由已存闭环记录，真实源码由 Git 读取。
- 重建试读时，在隔离项目把归档闭环放到 `docs/aftertaste/loops/marked-gfm-table-width/current/loop.json`。用候选的 `write-loop-tutorial` 提交仓外的归档教程，`read-loop-tutorial` 核同一提交和原稿。用 `open-reader` 的 `--target "#aftertaste-loop/marked-gfm-table-width/try-table"` 进入画布。

| 要核对的行为 | 固定文件和行段 |
| --- | --- |
| 词法器只有得到表格结果才消费原文 | `src/Lexer.ts:212–225` |
| 两列表头碰到一格分隔，提前返回 | `src/Tokenizer.ts:473–499`，决定在第 496 行 |
| 同一示例继续走段落规则 | `src/Lexer.ts:239–255` |
| 补齐分隔行后按两列表头拆数据行 | `src/Tokenizer.ts:500–533` |
| 解析器按类型派发 | `src/Parser.ts:76–95` |
| 分别生成段落和表格 | `src/Renderer.ts:110–112`、`114–143` |

## 结果与试读

- **机械结果** 两份教程均以正式工具写入并独立读回。执行分别在 1440 × 900 和 960 × 780 的 Edge 从起读节点走完全篇，第 2 步点「对照源码」，把可见行号及内容与固定 Git 对象在内存中逐行比对。两版各两次均一致，页面错误及布局写请求为零。[首稿桌面记录](../../.local/D068/blind/first-desktop.json) · [交回稿桌面记录](../../.local/D068/blind/revised-desktop.json)
- **教学判断** 题目已经给出预览现象，先让读者看清为什么一格分隔行使表格规则提前返回，再用只改第二行的对照解释结果。这里没有需要操作或跟踪的卡，也没有单独的预测步。首稿第 7 步只把成功的表格 token 转交渲染器，职责已在第一轮的段落输出解释过。实际删掉该停顿，把转交放进最后一步，两条真实边一起高亮。其他六步保留原稿，整图仍可单独追查解析器。桌面从 8 步变为 7 步，从处理数据行直接走到输出。窄窗下关键浮卡及其源码按钮可用，图节点附注末端可能被底栏遮到。[首稿的转交步](../../.local/D068/blind/first-choose-renderer-1440.png) · [修改后的末步](../../.local/D068/blind/revised-see-table-1440.png) · [窄窗决定点](../../.local/D068/blind/revised-count-columns-960.png)
- 在本机桌面双击[打开 Marked 教程](../../.local/D068/blind/open-marked.cmd)，点「开始教程」。作者待验的是第 2 步的证据能否回答问题，以及七步的阅读节奏。资源与版本见 [D068 回执](../../docs/work/2026/11/D068-loop-tutorial-authoring/handoff.md)。
