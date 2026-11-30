# D072 · 源码窗随画布离屏回执

## 当前结论与入口

- 双窗离屏往返已修复。最终行为候选为 `7d22ca4d249ea866968b639667f0fe602bdcc2ca`，基线为 `ebf8567a1d63d0f2c04412e60794e9ef828dc13f`。Windows Edge 自测通过，独审 R2 复核通过并交还写入。[独审原文](review.md)
- 2026-11-30，按作者要求在 Edge 打开固定候选试读，随后作者回复「合并到dev」，明确授权本地整合。作者未逐项反馈体验结果。入口继续可用。收起右栏后，可从「词法器尝试识别表格」和「数表头格和分隔格」各开一扇窗，保持第一扇首开位置，把第二扇滚到第 496 行并拖过边缘，再平移画布往返。[重开 Marked 试读](../../../../../.local/D072/author/open-marked.cmd)
- 已合入本地 `dev`，合并提交 `84dca34e017af9f5f3a93acdb01d7081195a8f25`，父提交为 `ebf8567` 和 `a64f115`。已核合并树与任务分支尖端一致并包含行为候选 `7d22ca4`。当前在 `dev`，本地任务分支 `codex/fix-loop-source-canvas-position` 已正常删除。未推送或发布。

## 依据与验证

- 按 [D072 派单](task.md) 和作者转交指令执行。按 Spec Kit v1.4.0 的 specify、plan、tasks 与解析出的实际模板增量维护 [009 FR-025 / SC-024](../../../../../specs/009-loop-reader/spec.md) 及同目录设计、模型、快验、T069–T071。核已有方案与清单路径，`setup-plan -Json` 保留原计划，`setup-tasks -Json` 和 `check-prerequisites -Json -RequireTasks` 定位到 009。需求质量清单 16 项、0 项未勾，未启用扩展 hooks。复用 D070 投影、裁切、固定取源、布局保存和右栏入口。改动集中在源码窗组件，无资料格式、接口或依赖变化。
- Windows 11、Node 24.11.1、Edge 158.0.4370.45，Marked 源码取自 `b4eb83bbb48107720d95162ccecf829ba16be91e`。基线跑与候选相同的跨屏断言，向右拖画布 2350 像素后两张卡离屏，两扇窗却仍贴右边，分别与绘图区重叠 109060 平方像素。[基线坐标](../../../../../.local/D072/marked-edge-ov1cb7/result.json) · [基线贴边画面](../../../../../.local/D072/marked-edge-ov1cb7/pan-away.png)
- 最终候选两窗与绘图区的交集为 0，返回后窗口仍为同一 DOM，分别回到 `(150, 255.5)` 和 `(1255, 398.5)`，两窗尺寸均为 `410 × 266`，纵向滚动分别为 243、564 像素，第 496 行可见。引线分别接到各自卡、窗边框。非初始缩放下重新摆窗，缩放往返与拖所属节点后图上偏移保留。核独立关闭、窗操作零布局写入、画布手势各一次既有布局写入、刷新收起和 `960 × 275` 右栏入口。[最终坐标与断言](../../../../../.local/D072/marked-edge-GNx6u9/result.json) · [出屏前](../../../../../.local/D072/marked-edge-GNx6u9/pan-before.png) · [完全离屏](../../../../../.local/D072/marked-edge-GNx6u9/pan-away.png) · [返回后](../../../../../.local/D072/marked-edge-GNx6u9/pan-returned.png)
- R1 在 `b640ae7` 独立复跑双窗主路径并查到 Tab 会进入完全离屏的窗。最终候选使完全离屏且无活动指针手势的窗退出焦点顺序。自测核两窗各自关闭按钮和滚动区离屏不可聚焦、返屏恢复，R2 实按 Tab 70 次并确认离屏拖动仍保有指针捕获，关闭该发现。[独审原文](review.md)
- 串行通过 `npm run typecheck`、`npm run build`、`loop-node-source.mjs` 的 1440 像素组合与双窗跨屏段、`loop-source-ranges.mjs`、`loop-annotations.mjs`，后者包含拖组后的引线检查。双窗用例的实际执行副本只跳过旧 960 像素宽循环并调整相对导入。运行时 `AFTERTASTE_BUILD=.local/D072/final/dist`，`AFTERTASTE_MARKED_PROJECT` 指向 D068 的隔离 Marked 原稿。[最终运行日志](../../../../../.local/D072/final/)
- 旧 960 像素宽组合用例在基线也未通过。选文手势的起点被一个仍打开的节点动作浮栏遮住，等待高亮与提前点击空白均未走通。按两轮停点暂停该步骤，两处尝试均已撤回。该组合用例未整体通过。最终候选的短分屏后备入口另经验证。浏览器范围为 Windows Edge，其他浏览器、手机整套流程及全量回归未运行。[基线第一轮](../../../../../.local/D072/baseline/browser.log) · [等待高亮](../../../../../.local/D072/baseline/browser-r2.log) · [命中诊断](../../../../../.local/D072/candidate/diagnose.log) · [空白点击复验](../../../../../.local/D072/candidate/browser-r2.log)

## 资源与交回

- 入口使用 `.local/D072/final/dist` 的固定构建和桌面账号复制的 `.local/D072/author/marked`，与任务分支切换无关。固定构建清单含 335 个文件，清单 SHA-256 为 `469CD3612AD19754FC8829B3C9A6FE33A8A90CAF3000BC7CB63CA4EF3E56FC93`。已实测入口的链接模式、首次启动、复用、停止后重开，并在 Edge 核两窗固定行段和主题语法颜色。随后按作者要求用 Edge 打开了试读。[构建清单](../../../../../.local/D072/final/build-manifest.json) · [重开与取源记录](../../../../../.local/D072/author/reopen.json)
- 合并前核实试读进程 `34960` 使用上述固定构建和隔离项目，分支收尾后仍监听本机 `127.0.0.1:43741`。下次双击会启动或复用该实例。可用同一构建的 `stop-reader --project` 关闭对应隔离项目的实例。[固定输入与重建说明](../../../../../experiments/D068-loop-tutorial-authoring/README.md)
