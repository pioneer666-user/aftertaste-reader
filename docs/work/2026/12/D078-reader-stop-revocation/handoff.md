# D078 · 回执

## 当前结论与入口

- 已修复阅读器停服时的授权边界。后台接受有效的 `stop-reader` 或前台开始处理停止信号时，本实例立即撤销私密入口和会话。原连接上的新请求也不能取得会话或进入项目读写。已受理的响应可以收尾。后台确认旧监听失效后报告 `stopped`，前台完成优雅关闭后报告 `stopped`。
- 作者指定的起点为 `dev@02bb50aca0287a87b1312f73f1d24077807fb309`，修复与受审候选为 `46f85dc71d84341dc4ba0cda811bec143a93c4b2`。[任务单](task.md) · [CLI/HTTP 契约](../../../../../specs/006-file-reader/contracts/cli-http.md)
- 停服专项自测与独审均通过。原有扩展回归有一项 Git 缺失诊断失败，基线与候选结果相同。独审无阻断项，已明确交还写入。[独审原文](review.md)
- 本项没有新增读者操作，也没有需作者判断的界面或教学结果。2026-12-05 作者明确要求自测和独审通过后合入本地 `dev`，无需另行体验验收。
- 已合入本地 `dev`。合并提交为 `63b7cec513976c1e12ff97dca24a6384be647e5b`，父提交为派单基线 `02bb50a` 和归档分支尖端 `9b3cf0b`。合并结果与归档分支同树，受审候选之后只有回执和独审归档。已确认任务分支完全进入 `dev` 并删除本地 `codex/fix-reader-stop-revocation`，当前检出 `dev`。未移动主分支，未推送或发布。
- D077 分支保留在 `codex/release-rc-1@10ba134`，发布继续暂停。接回的主脑负责让 D077 带入本次修复，重建并干净安装，复核实装的停服、重启与 Marked 两档，更新包指纹和独审结论。[D077 任务](../D077-rc1-release-candidate/task.md)

## 授权层回归

- 以正式 `readerSession` 接入受控读写处理函数。运行态可签发会话、读取和写入，无效停止保持运行。正式接受停止后，旧入口的 JSON 和页面分支、会话握手以及旧会话的读写均返回 `403`。原 HTTP 连接也被覆盖。停服后进入业务分发的请求数为零，停服前已授权分发的响应正常完成。重复停止维持撤销，另一活动实例继续授权。新实例拒绝旧入口与旧会话并接受新授权。[授权层测试](../../../../../tests/unit/reader-session.test.mjs)
- 在 `02bb50a` 编译的 `.local/D078/baseline` 上运行相同专项测试。授权层、后台 `stop-reader`、前台 `serve` 信号处理三项均在进入停服后得到旧入口 `200`，预期为 `403`。候选上三项通过。[基线首次对照](../../../../../.local/D078/baseline-regressions.log) · [固定测试基线复跑](../../../../../.local/D078/baseline-fixed-tests.log) · [候选回归](../../../../../.local/D078/candidate-regressions.log)

## 正式启停路径

| 路径 | 观测顺序与结果 |
| --- | --- |
| 后台 | 正式 `open-reader --mode link` 和 `stop-reader`。停止接受后，旧监听仍开放时，旧入口与旧会话的读写均得到 `403`。释放监听关闭后，新的独立连接得到 `ECONNREFUSED`，CLI 报 `stopped`，预先挂起的匿名 `403` 响应随后完成。临时失联时仍保留登记，恢复后可重试停止。 |
| 前台 | 正式 `serve` 子进程。在 Windows 用进程内 `SIGINT` 触发正式信号处理器。旧监听仍开放时，旧入口与旧会话的读写均得到 `403`。随后确认监听关闭，预先挂起的匿名 `403` 响应完成，CLI 再报 `stopped`。 |
| 实例隔离 | 停止 A 后在原端口启用新 A，旧入口和旧会话被拒绝，新会话可读取。另一项目 B 的会话仍可读取。 |

观察使用隔离合成项目、事件标记和响应结果。后台报告顺序无需等待旧响应或进程退出。没有使用固定毫秒阈值判定顺序。执行与独审均未打开浏览器，扩展回归中的浏览器启动失败通过子进程替身覆盖。[CLI 集成测试](../../../../../tests/integration/reader-launch.test.mjs) · [候选回归](../../../../../.local/D078/candidate-regressions.log) · [独审复跑](../../../../../.local/D078/review-regressions.log)

## 构建、扩展回归与限制

- 环境为 Windows `10.0.26200`、Node.js `v24.22.3`、npm `10.9.8`、Git `2.50.1.windows.1`。从 `46f85dc` 用 `git archive` 抽取构建输入到 `.local/D078/candidate-46f85dc/` 并复用仓库锁定的依赖。`npm run typecheck` 和 `npm run build` 通过。先前在工作区根运行构建时，现有 `dist` 部分文件拒绝写入，已将本次写入且受修复影响的六个生成文件还原至基线并逐个核对哈希。独审复用隔离构建，产物版本核对见独审原文。[类型检查](../../../../../.local/D078/candidate-typecheck.log) · [隔离构建](../../../../../.local/D078/candidate-build.log)
- 以 `AFTERTASTE_BUILD=.local/D078/candidate-46f85dc/dist` 和 `AFTERTASTE_READER_LAUNCH_RUNS=.local/D078/candidate-runs` 串行执行 `node --test --test-concurrency=1 tests/unit/reader-session.test.mjs tests/integration/reader-launch.test.mjs tests/integration/file-reader.test.mjs tests/integration/personal-access.test.mjs tests/integration/bookmarks.test.mjs`。21 项中 20 项通过，停服相关 9 项全部通过。原有文件阅读测试移走合成项目的 `.git` 后得到 `GIT_READ_FAILED`，与预期 `OBJECT_UNAVAILABLE` 不符。定向复跑基线得到相同差异，原因待定位。按本单范围记录该既有失败。[候选扩展回归](../../../../../.local/D078/candidate-regressions.log) · [基线对照](../../../../../.local/D078/baseline-fixed-tests.log)
- 本次只修订 006 已有契约的启停与会话段落，沿用 FR-006、FR-024、SC-022 及现有方案和实施清单。未改动数据格式。实体 Windows 终端组合键、`SIGTERM` 的动态路径、其他平台和 D077 安装包本次未验证。D077 R2 历史 `200` 仍无法归因。[006 规格](../../../../../specs/006-file-reader/spec.md) · [CLI/HTTP 契约](../../../../../specs/006-file-reader/contracts/cli-http.md)

## 资源与交回

本次合成实例均已收尾，候选构建和不含私密入口或凭据的日志保留在 `.local/D078/`。未改动 D076、D077 已有试读和包候选资源。本回执和独审原文随仓库保存，忽略目录中的运行日志可按上述命令从候选重跑。
