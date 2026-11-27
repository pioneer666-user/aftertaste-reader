# D064 · 固定源码闭环试读

## 当前结论与入口

**[打开或重开库存试读](../../../../../.local/D064/stock-author/reopen.cmd)**。从「下单先询问能否预留」进图，沿右栏进入「库存规则核对请求数量」，点「对照源码」，在 `stock.mjs` 第 2 行看 `requested <= available`。再走到「拒绝并保留原库存」，对照 `checkout.mjs` 第 4 行的提前返回。关页后，可在「闭环阅读」目录按标题重开同一张图。

候选 `7a56f590c329e60d949efe216843147da4a2ad2e`，基线 `dev@bf0c185`。创建、读回和修订可处理直接行段与原块引用的混合图。试读项目从只有两份 Git 源码起步，制作后资料只有闭环与项目讲法偏好。合法块型 v1 草稿和旧成品可继续使用。含直接行段的新图需要支持 D064 的阅读器。

2026-11-27，作者在本会话指示「合并到dev」。D064 已通过 `b0510ec` 合入本地 `dev`，父提交为 `bf0c185` 与 `9c520d1`。合并树与任务分支尖端一致，沿用候选的定向自测和[独审 R2](review.md#r2--2026-11-27)。核实完整合入及试读使用独立构建与项目后，已删除本地任务分支 `codex/feat-loop-source-ranges`。本次操作限于本地整合，推送和发布另行授权。

作者授权合并，起读是否自然及源码行段是否足以解释结果仍可试读反馈。Firefox、全仓测试和独立讲解 AI 会话未覆盖。

## 依据与验证

- 依据 [D064](task.md)、[08 R17/A19b](../../../../../specs/001-first-release/08-current-spec-and-acceptance.md)、[008 步骤来源](../../../../../specs/008-loop-authoring/data-model.md#step-source)及 [009 FR-003](../../../../../specs/009-loop-reader/spec.md#functional-requirements)。无范围调整。
- **Spec Kit 增量。** 按 `speckit-tasks` 解析实际 `tasks-template`，在 008 和 009 新增五项和三项，沿用既有方案与编号。编码前按 `speckit-analyze` 校对两个功能目录的规格、方案、契约及清单，核对固定取源、原块快照、发布保护、首次制作、重开与缺源验收均有任务覆盖，发现 0 项阻断。按 `speckit-implement` 检查两份需求清单，各 16/16 已勾，按清单先立失败用例。各阶段检查扩展配置，仓库无 `.specify/extensions.yml`。
- **实际试讲。** 请求「帮我做一张闭环，讲清库存不足时，下单会不会扣库存」。执行在合成试读中模拟读者确认路线、选择「按默认讲」，并批准仅本机忽略本批成品与暂存路径。读取两份文件的固定提交后，以实际输入运行源码核对两条分支。用 `project-privacy --action check` 查得四项均可加入提交，确认前没有教学资料。随后用 `ignore` 和再次 `check` 确认四项均已忽略，保存偏好，调用 `create-loop`，用 `read-loop` 的 JSON 和 Markdown 两次读回。从库存 2 开始，请求 3 件被拒绝且仍剩 2，另一次请求 2 件成功且剩余 0。固定提交 `ebcd14709d4cba0f79769446f7bdf7d77de1d575`，新 HEAD `a7750ef5b5d9f8d29dd4ecb7e350a0a23d73f673` 及工作区源码均已变化，重新读回的正文和代码仍一致。[试读记录](../../../../../.local/D064/stock-trial/trial-report.json) · [Markdown 读回](../../../../../.local/D064/stock-trial/stock-checkout.md)
- **程序。** Windows 用 Node 24.22.3、Git 2.50.1 执行 TypeScript 编译、Vue 类型检查及 Vite 构建。首轮从仓库根构建时刷新了可重建的 `dist/`，随后将成品固定在独立目录，复核版直接编译到独立目录。以 `node --test --test-concurrency=1` 串行跑直接行段、旧闭环制作与阅读、同提交修订和卡片五个集成文件，14 项中首轮 12 项通过，其余两项在样例准备阶段遇 Git 忽略配置权限和既有发布路径的 `EPERM`，同一构建在新样例中复跑通过。另将旧订单闭环复制到隔离目录，新工具读回与原件一致。[首轮](../../../../../.local/D064/stock-trial/integration.log) · [复跑](../../../../../.local/D064/stock-trial/integration-retry.log) · [既有成品读回](../../../../../.local/D064/stock-trial/legacy.log)
- **页面。** Edge 158.0.4370.45 在 1440×900 验证交付入口、分支、复制定位、目录重开、三类步骤、按直接步骤 ID 出卡与缺源诊断，并在 740×780 核对源码在步骤内打开。桌面副本在 Edge 与 Chrome 158.0.8127.38 实读，最终修复构建另用 Edge 与 HTTP 接口重开并实际取源。[Edge 专项](../../../../../.local/D064/browser-pkUSc2/result.json) · [桌面截图](../../../../../.local/D064/browser-pkUSc2/decision.png) · [最终入口实读](../../../../../.local/D064/revision-fix/live-report.json)

### 失败及复验

- 旧构建在第一个直接来源节点返回 `LOOP_INPUT_INVALID / FIELDS`，实现后专项通过。浏览器验证期间，测试在源码展示行尾、剪贴板读取方式、出卡按钮的可访问名称和独立页面创建上分别出现断言或测试前提错误，修正后同样例通过。首轮 Git 可见性检查受沙箱影响，样例沙箱用进程级空忽略文件复验，实际写入范围依据项目规则再次检查。桌面账号下另建同字节项目副本，解决沙箱账号建仓导致桌面服务无法取源的问题。
- R1 的反例由新断言在旧构建复现。请求修订可读的 `reserve` 时，实际上 `decision` 的固定对象不可读，旧错误只给错误码。修复版同时返回请求步骤与实际缺源步骤、路径、提交和范围，原件字节保持一致。缺源拒绝、混合成功和既有修订 3/3 通过，累计修复并验证一轮。独审另核实越界诊断保留原因及真实行数。[首审反例](../../../../../.local/D064/stock-trial/revision-red.log) · [修复回归](../../../../../.local/D064/revision-fix/recheck.log) · [独审原文](review.md)

## 资源与交回

保留本次独立后台服务 `127.0.0.1:43672`，交回时 PID `21704`，以 Node 24.11.1 运行 `.local/D064/revision-fix/dist`，使用 `.local/D064/stock-author/project`。闭环成品 SHA-256 为 `5089aa571f8aaa61772a1d0c6f9a522345bc311afb38740244e3f459f3cc6899`，与真实生成的原试读成品一致。私密链接仅交当前读者。可从本页重开脚本复用或重启，也可用同构建的 `stop-reader --project` 指向该试读项目停止服务。临时浏览器及测试服务已收束。构建、样例、截图和日志保留至作者验收，克隆后可按[快速验证](../../../../../specs/008-loop-authoring/quickstart.md#d064--从只有源码的项目起步)重建。
