# D070 · 回执

## 当前结论与入口

- D070 已完成实现、自测和独审。最终行为候选为 `28fbf14e05b14233d572ba0a1f805c072bb69da2`，任务分支 `codex/feat-loop-node-source` 从 `5d221f8` 开出。首轮四项发现已由 R2 复核关闭，试读反馈的曲线叠放和多语言配色通过 R3。[试读调整](amendments.md) · [独审原文](review.md)
- 新版已直接在本机 Chrome 打开。收起右栏，分别点「词法器尝试识别表格」和「数表头格和分隔格」，从鼠标旁的源码图标开窗。标题和曲线指回各自节点，第二窗可滚到第 496 行。[重开 Marked](../../../../../.local/D070/author-line/open-marked.cmd) · [1440 × 900](../../../../../.local/D070/marked-edge-a3brP6/pair-1440.png) · [960 × 780](../../../../../.local/D070/marked-edge-a3brP6/pair-960.png)
- 2026-11-30，作者在聊天回复「行，我看了，可以，然后合并到dev」，接受当前 Marked 试读候选并授权合入本地 `dev`。本次试读覆盖 D070 交回场景及作者提出的引线和高亮调整。其他平台和全量测试未纳入作者体验记录。
- `dev` 在派单基线 `5d221f8`，当前按本次授权进入本地合并与任务分支收尾。

## 依据与验证

- 按 [D070 派单](task.md) `5d221f8` 及[试读调整](amendments.md)实施。原型 `marked.html` 核对 SHA-256 前缀 `18AE77F09F12`。选文与节点的入口都渲染 `SelectionFloat.vue`，复用锚点定位、按钮、焦点和主题样式。节点窗以节点 ID 取同一阅读结果，与右栏共用行段、语法高亮和失败诊断。窗口的摆放、尺寸和滚动状态随页面保留，进入教程、换步、换图或刷新会按规格收起相应窗口。
- 在 Windows 11、Node 24.11.1、Edge 158.0.4370.45 串行通过 `npm run typecheck`、`npm run build`、`node tests/browser/loop-node-source.mjs`、`loop-source-ranges.mjs`、`loop-tutorial.mjs`、`loop-annotations.mjs` 和 `loop-tutorial-trades.mjs`。同一选文组件的 `loop-note-revision.mjs` 在 `c4c63c5` 通过，复核修复未触及该组件或选文入口。Git 差异检查通过。[修复候选日志](../../../../../.local/D070/review-fix/) · [选文复制与随手记](../../../../../.local/D070/final-edge/loop-note-revision.log)
- 两尺寸用 Marked 盲测归档原稿，分别比对 `src/Lexer.ts:212–225`、`src/Tokenizer.ts:473–499` 和 Git `b4eb83bbb48107720d95162ccecf829ba16be91e`，包含第 496 行。实测了点击锚点、键盘激活、并排、单窗关闭、原文框选和复制、调尺寸及侧栏收起。只操作窗和浮栏期间零布局写入。移动节点、平移和缩放各写入一次既有布局，窗跟随，刷新后窗和引线收起。附注用例另核拖组时的引线。直接行段用例核同文件独立开窗、复用块、纯讲解、长路径和缺失 Git 对象。[Marked 运行记录](../../../../../.local/D070/marked-edge-Cg1y5S/result.json)
- Marked 第 2 步从旁白打开列数判断源码。库存稿验证显式预览和焦点分开时的取源、同焦点揭晓前旧源码入口同步收起、预测回退、交易确认和换图。960 × 275 短分屏从附注打开右栏后仍读到第 496 行；右栏本身的窄窗与不可读诊断也通过现有检查。
- 初测 1440 宽底部关系条覆盖了调尺寸手柄，960 宽观察到关系条也会压住代码。按画布底部控制区调整窗的落位后复测。第二尺寸首次定位失败来自用例沿用了上一次教程会话的视野，重新导航后点中预期节点。浏览器检查曾因固定源码面板测试选择器匹配两窗而失败，限定到右栏后两份诊断均通过。含卡回归曾在隔离样例创建 `free-stock` 时返回 `EPERM`，后续两次串行复跑通过。[首次运行日志](../../../../../.local/D070/edge/) · [R1 与 R2](review.md)
- 以 Spec Kit v1.4.0 的 specify、plan、tasks 与实际解析模板增量维护 [009](../../../../../specs/009-loop-reader/spec.md) 及同目录方案、模型、快验和清单。无扩展 hooks，原需求 checklist 共 16 项、0 项未勾。FR-008、FR-012、FR-021、FR-025 和 SC-024 对应 T062–T066，任务所列路径已核。同步教程契约和读者说明，无接口或资料格式变化。界面沿 Impeccable 局部修改并看过两种实际渲染。
- 试读反馈候选在 Windows Edge 再通过类型、构建、Marked、直接行段、附注、教程和画布布局回归。实际采样穿过另一节点处的绘制顺序，普通态在该节点下方，高亮后同一路径浮到上方。文件讲解与源码窗共用同一文件识别、语法和主题，内置映射指向 231 个语法 ID。本轮在源码窗实测了 Python、Java、C、Go、Ruby、Rust、TypeScript 的着色。首次穿卡用例沿用了试读中平移过的视野，改按实际节点位置生成相交场景后通过。附注样例创建的一次 `EPERM` 在串行复跑中消失。[试读反馈日志](../../../../../.local/D070/author-feedback/) · [Marked 运行记录](../../../../../.local/D070/marked-edge-a3brP6/result.json)
- 旧试读进程的源码错误在实际桌面进程复现。隔离副本由沙箱账号创建，桌面账号执行产品的固定 Git 读取时被 Git 所有者检查拒绝。用桌面账号复制隔离项目，保留原固定提交与稿件。Chrome 158.0.8127.38 在实际试读服务通过冷启、复用、停止后重开，逐行核两份真实源码及颜色。Firefox、手机和全量测试未运行。[新版重开记录](../../../../../.local/D070/author-line/reopen.json)

## 资源与交回

- 当前试读使用 `.local/D070/author-line/marked` 隔离项目和 `.local/D070/author-line/reviewed-dist` 固定构建，逐件比对 335 个构建文件。端口 `127.0.0.1:43692`，试读进程为 `31076`。桌面默认打开请求曾返回失败，改以正式入口和本机 Chrome 启动，已确认新版页在前台。[构建清单](../../../../../.local/D070/author-line/build-manifest.json) · [重开与取源记录](../../../../../.local/D070/author-line/reopen.json)
- 新版服务保留，关页后可从新版脚本重开。需要停服务时，用同一构建执行 `stop-reader --project`，项目参数用上述隔离项目的绝对路径。固定构建与资料独立于 Git 分支。旧隔离副本和历史证据保留，D068 归档提供了重建原稿的步骤。[Marked 原稿与重建](../../../../../experiments/D068-loop-tutorial-authoring/README.md)
