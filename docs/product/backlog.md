# 项目待办

本页只列还值得处理的事。闭环讲解深度（B011）是 alpha.3 的核心。教程（B012）先打磨库存分支揭晓与答卷交易的阅读节奏。[D067 动效任务](../work/2026/11/D067-loop-tutorial-motion/task.md) · [D065 回执](../work/2026/11/D065-loop-tutorial-player/handoff.md) · [D066 回执](../work/2026/11/D066-loop-tutorial-trades/handoff.md)

## 下一阶段想试的讲解

<a id="loop-depth"></a>

### B011 · 让读者决定这一次闭环讲多深

沿用一种闭环图。浅层讲主线、结果和关键源码。中层用一组具体输入跟过判断，深入再追另一条分支、边界或实际写入。AI 根据问题决定哪里放图例、标输入输出或给例子。先用同一固定提交、同一问题试讲三档，比较哪一处多出的证据值得多花时间和 token。已有三种项目讲法描述读者基础，这里选择的是这一次要查多深。[当前闭环写法](../../skills/aftertaste-reader/references/loops.md) · [现有三档讲法对读](../work/2026/11/D050-teaching-style-selection/trial.md)

### B012 · 让读者按自己的速度走完一段教程

作者已定的退出边界：教程中的换步和关闭只改变本页状态。读者从哪一步退出，就停在哪一步的视野，沿用当前展开的分支和手牌继续自由操作。之后读者主动触发现有布局保存时，才将当时支持持久化的布局字段一起保存。挂点、手牌、待拾和成交结果只在本页内存中生效；卡面内容与交易规则沿用讲解 AI 制作的资料。

六步库存原型已由作者试过。[教程协议](../../specs/008-loop-authoring/contracts/tutorial.md)配有[库存分支](../../specs/008-loop-authoring/examples/stock-tutorial/tutorial.json)和[答卷连续交易](../../specs/008-loop-authoring/examples/answer-tutorial/tutorial.json)两份样例。独立讲解 AI 在新项目上的 D064 选行与教程编排仍待盲测。[验证方法](../../specs/008-loop-authoring/quickstart.md#tutorial-format-trial)

讲解 AI 准备步骤，读者控制节奏。先试用现有的前后换步、示例高亮和问句开关，在关键节点停一下，看进入的值、经过的判断和出去的值。若仍看不清变化，可试一个沿边移动的小球或小星星，随时能查看它带的值，读者确认才穿过节点。另一种试法是让读者拖动进度。先看哪种操作能帮读者说清那一次变化。[闭环阅读与示例](../../specs/009-loop-reader/spec.md)

<a id="loop-cards"></a>

### B013 · 用卡片交换讲清一个转折

后续试讲深度时，观察讲解 AI 能否选中值得动手的一次判断，让读者在确认前看清输入、输出和去向。卡片制作、交易窗、挂绳和目标动效已合入本地 dev。[制作约定](../../specs/008-loop-authoring/data-model.md#card-authoring) · [卡片阅读](../../specs/009-loop-reader/spec.md#loop-card-exchange) · [原型](../../experiments/D060-loop-cards/README.md)

### B014 · 看见自己已经理解了多少

由读者亲自点「已理解」。例如一篇五块，三块标了已理解，显示「3 / 5，60%」。五块全标时显示「5 / 5，100%」，改标后重新计算。现有文件讲解块已有三态自评、批注和回访入口，可先用来试算。讨论时先定读者想看的“全部”是本篇、当前闭环，还是项目里已生成的讲解。闭环里两步可能引用同一块源码，按块或按步骤会得出不同结果。未标、仍不理解以及收起的步骤如何计入，要让读者看得懂。百分比表达读者的自评。[现有理解标注](../../specs/012-understanding-marks/spec.md)

### B015 · 从三个大步骤展开到项目的真实分工

尝试让讲解 AI 和读者共用画布分组。AI 给出初始讲解分组，读者能拆开、移动、重组，想看原版时能恢复 AI 的安排。只需能找回原分组，读者每次增删不必记历史。缩小时一组显示成一块，放大再露出内部步骤。用「三个大步骤展开为十二步」和当前问句开关对读，看哪个场景值得按缩放自动收合。[现有分组与布局](../usage/file-reader.md#dependency-canvas)

### B016 · 给讲解 AI 几个能照着做的好例子

基础能力试通后，选几份完整示范放到讲解 AI 能按需读取的位置。候选素材有 Apache Answer 重复收藏（为何提前返回）、订单数量（同一检查怎样产生不同结果），以及纯前端数据筛选（输入如何改变页面）。每例交代读者的问题、为什么在这里用这种表达、固定源码能证明什么，并给可读回的成品。用另一个项目试讲，看 AI 能否自己选对工具、举出符合该项目的例子。对语言和框架保持通用。[收藏闭环](../work/2026/11/D059-alpha2-release-candidate/handoff.md#试读画布) · [订单路线](../work/2026/11/D054-loop-example-highlights/handoff.md) · [前端试讲](../work/2026/11/D050-teaching-style-selection/trial.md#纯前端试讲)

### B017 · 可替换、可分享的个人讲解偏好

一个熟悉 Python 的读者读 Java 时，希望 AI 用已知的语法和概念搭桥。可以从现有项目偏好文件试起。个人偏好能随反馈调整，只保留当前有效的说法。读者也希望能把喜欢的风格分享给别人使用。待讨论替换模板时哪些个人经验该留下，以及分享前读者如何选择要带出的内容。[当前偏好的读写规则](../../skills/aftertaste-reader/references/feedback.md#讲解偏好)

## 已有约定，遇到对应场景再做

| 编号 | 剩余工作 | 再处理的时机 |
| --- | --- | --- |
| B006 | 阅读快捷键、笔记正文中引用的行内外观。 | 实际阅读仍有反复寻找操作或来源的困难时再讨论。[阅读操作](../work/2026/11/D036-reader-note-actions/task.md) · [笔记引用](../work/2026/11/D038-note-workbench/task.md) |
| B007 | 从源码提交 A 更新已有讲解与闭环到 B，包含差异、备份、回退、删除确认及个人记录回访。 | 选做正式跨提交更新时，按 R19、R20 和 A20–A24 验证。[发布范围](../../specs/001-first-release/08-current-spec-and-acceptance.md#release-order) |
| B008 | 阅读页与画布若反复联动漏改，再拆组件职责。布局和个人记录遇到同类保存修复时再评估共用写入。多个浏览器用例因同一操作一起改时再抽取共用步骤。 | 带着实际改动和回归场景处理。涉及 Windows 上实际调用哪一个 Git 时，再核启动器使用的可执行文件路径。[启动任务边界](../work/2026/11/D058-reader-launch/task.md) |

<a id="offline-export"></a>

### B009 · 单文件只读 HTML 导出

需要分享或离线带走阅读成果时做。源码、笔记、书签和批注分别选择，成品只写入选中的可选资料。导出页沿用中英界面要求。用一个 HTML 验断网、停服务、移走项目后仍能读讲解、看图和回访。更新中导出与 B007 联验。[导出设计与验收](../../specs/001-first-release/08-current-spec-and-acceptance.md#offline-html)

<a id="b002--根-readme-整理为项目介绍"></a>
<a id="b003--网页界面支持中文与英文"></a>
<a id="b004--裁剪-impeccable-在小任务中的流程"></a>
<a id="b005--减少接单时的重复阅读"></a>
<a id="b006--个人阅读记录做完后查漏再集中优化页面"></a>

早期任务引用的原话、完成记录和当时的排期见 [alpha.2 发布时的清单](https://github.com/pioneer666-user/aftertaste-reader/blob/v0.1.0-alpha.2/docs/product/backlog.md)。规范减负的后续反馈归[开发协作反馈观察](../standards/feedback.md)。
