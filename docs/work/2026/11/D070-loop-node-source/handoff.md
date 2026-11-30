# D070 · 回执

## 当前结论与入口

- D070 已完成实现、自测和独立复核。行为候选为 `861ea58bf391135aaa75762661bb3785ca01eec2`，从 `5d221f8` 开 `codex/feat-loop-node-source`。首轮四项发现已修复，复核结论通过。[独审原文](review.md)
- [双击打开 Marked 试读](../../../../../.local/D070/author-trial/open-marked.cmd)。打开后先收起右栏，分别点「词法器尝试识别表格」和「数表头格和分隔格」。请试鼠标能否顺手移到双尖括号图标，再拖标题栏把两窗并排，看看标题和细引线能否让你一眼认出各自属于哪个节点。第二窗可滚到第 496 行。[1440 × 900](../../../../../.local/D070/marked-edge-Cg1y5S/pair-1440.png) · [960 × 780](../../../../../.local/D070/marked-edge-Cg1y5S/pair-960.png)
- 作者体验待验。保留任务分支，`dev` 仍在 `5d221f8`。本轮没有推送或发布，收到作者对本候选的试读接受或合并授权后再整合。

## 依据与验证

- 按 [D070 派单](task.md) `5d221f8` 实施，无调整。原型 `marked.html` 核对 SHA-256 前缀 `18AE77F09F12`。选文与节点的入口都渲染 `SelectionFloat.vue`，复用锚点定位、按钮、焦点和主题样式。节点窗以节点 ID 取同一阅读结果，与右栏共用行段、语法高亮和失败诊断。窗口的摆放、尺寸和滚动状态随页面保留，进入教程、换步、换图或刷新会按规格收起相应窗口。
- 在 Windows 11、Node 24.11.1、Edge 158.0.4370.45 串行通过 `npm run typecheck`、`npm run build`、`node tests/browser/loop-node-source.mjs`、`loop-source-ranges.mjs`、`loop-tutorial.mjs`、`loop-annotations.mjs` 和 `loop-tutorial-trades.mjs`。同一选文组件的 `loop-note-revision.mjs` 在 `c4c63c5` 通过，复核修复未触及该组件或选文入口。Git 差异检查通过。[修复候选日志](../../../../../.local/D070/review-fix/) · [选文复制与随手记](../../../../../.local/D070/final-edge/loop-note-revision.log)
- 两尺寸用 Marked 盲测归档原稿，分别比对 `src/Lexer.ts:212–225`、`src/Tokenizer.ts:473–499` 和 Git `b4eb83bbb48107720d95162ccecf829ba16be91e`，包含第 496 行。实测了点击锚点、键盘激活、并排、单窗关闭、原文框选和复制、调尺寸及侧栏收起。只操作窗和浮栏期间零布局写入。移动节点、平移和缩放各写入一次既有布局，窗跟随，刷新后窗和引线收起。附注用例另核拖组时的引线。直接行段用例核同文件独立开窗、复用块、纯讲解、长路径和缺失 Git 对象。[Marked 运行记录](../../../../../.local/D070/marked-edge-Cg1y5S/result.json)
- Marked 第 2 步从旁白打开列数判断源码。库存稿验证显式预览和焦点分开时的取源、同焦点揭晓前旧源码入口同步收起、预测回退、交易确认和换图。960 × 275 短分屏从附注打开右栏后仍读到第 496 行；右栏本身的窄窗与不可读诊断也通过现有检查。
- 初测 1440 宽底部关系条覆盖了调尺寸手柄，960 宽观察到关系条也会压住代码。按画布底部控制区调整窗的落位后复测。第二尺寸首次定位失败来自用例沿用了上一次教程会话的视野，重新导航后点中预期节点。浏览器检查曾因固定源码面板测试选择器匹配两窗而失败，限定到右栏后两份诊断均通过。含卡回归曾在隔离样例创建 `free-stock` 时返回 `EPERM`，后续两次串行复跑通过。[首次运行日志](../../../../../.local/D070/edge/) · [R1 与 R2](review.md)
- 以 Spec Kit v1.4.0 的 specify、plan、tasks 与实际解析模板增量维护 [009](../../../../../specs/009-loop-reader/spec.md) 及同目录方案、模型、快验和清单。无扩展 hooks，原需求 checklist 共 16 项、0 项未勾。FR-008、FR-012、FR-021、FR-025 和 SC-024 对应 T062–T066，任务所列路径已核。同步教程契约和读者说明，无接口或资料格式变化。界面沿 Impeccable 局部修改并看过两种实际渲染。
- 本轮主验为 Windows Edge。Chrome、Firefox、手机和全量测试未运行。作者对鼠标旁操作和并排归属的体验判断仍待回传。

## 资源与交回

- 本机试读使用 `.local/D070/author-trial/marked` 的隔离项目和 `.local/D070/author-trial/reviewed-dist-r2`。335 个文件与候选构建逐件比较 SHA-256。Marked 的闭环和教程与 D068 归档逐件匹配。端口 `127.0.0.1:43691`，交回时监听进程为 `6684`。用正式 `open-reader` 的链接模式验证冷启、复用、停止后重开，并在 Edge 验证重开后两窗可读。试读脚本用同一构建、项目与目标调用打开模式。[构建清单](../../../../../.local/D070/author-trial/build-manifest-r2.json) · [重开记录](../../../../../.local/D070/author-trial/reopen.json)
- 服务保留给作者试读。关页后可从同一脚本重开；需要停服务时，用同一构建执行 `stop-reader --project`，项目参数用上述隔离项目的绝对路径。试读证据与构建仅在本机，D068 归档提供了重建原稿的步骤。[Marked 原稿与重建](../../../../../experiments/D068-loop-tutorial-authoring/README.md)
