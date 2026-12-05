# D078 · 独立审查原文

## R1 · 2026-12-05

**结论：通过。** 候选在后台接受有效停止指令和前台开始处理 `SIGINT` 时同步撤销本实例授权。旧入口及会话在监听关闭前已失效，停服前受理的响应可以收尾。独立串行复跑 9 项全部通过，未发现 D078 阻断项。

- 依据为 [D078 任务](task.md)、作者指定的 `dev@02bb50a`、[006 FR-006、FR-024、SC-022](../../../../../specs/006-file-reader/spec.md)及 [CLI/HTTP 契约](../../../../../specs/006-file-reader/contracts/cli-http.md)。比较基线 `02bb50aca0287a87b1312f73f1d24077807fb309`，受审候选 `46f85dc71d84341dc4ba0cda811bec143a93c4b2`。使用 Ponytail Review 核查服务、CLI、契约和测试差异，负载假设为单用户本机运行的独立项目实例。
- **静态核对。** 后台验证停止签名后，在返回控制响应前同步撤权。控制响应完成后启动原有关闭流程。前台信号进入 `reader.stop()` 时通过同一 `revoke()` 先撤权再关闭。授权状态属于单个实例，逐请求在入口签发和业务分发之前检查，已分发响应仍可结束。无效停止指令不会撤权，重复停止维持撤销。撤权后，管理端仍可收到签名探测证明并识别尚在监听的旧实例。后台独立探测确认旧监听消失后才删除登记并报告 `stopped`，探测超时保留登记供重试。[请求授权](../../../../../src/server/reader-session.ts) · [服务关闭](../../../../../src/server/reader.ts) · [后台确认](../../../../../src/server/reader-instance.ts) · [前台信号](../../../../../src/cli/main.ts)
- **动态复核。** Windows、Node.js `v24.22.3`，使用 `AFTERTASTE_BUILD=.local/D078/candidate-46f85dc/dist`、`AFTERTASTE_READER_LAUNCH_RUNS=.local/D078/review-runs`，串行执行 `node --test --test-concurrency=1 tests/unit/reader-session.test.mjs tests/integration/reader-launch.test.mjs`，9 项通过。授权层实测原连接的旧入口和旧会话新读写均返回 `403`，新增业务分发为零，停服前已分发的合成响应正常结束。另一活动实例继续读取，原端口新实例接受新授权并拒绝旧入口和旧会话。[独审运行日志](../../../../../.local/D078/review-regressions.log)
- **正式启停顺序。** 后台使用正式 `open-reader --mode link` 和 `stop-reader` 进程。观测顺序为撤权、关闭监听、报告 `stopped`、已挂起的匿名响应完成，关闭后独立连接得到 `ECONNREFUSED`。前台启动正式 `serve` 进程，在 Windows 上通过测试夹具触发进程内 `SIGINT` 处理器。观测顺序为撤权、关闭监听、已挂起的匿名响应完成、报告 `stopped`。原有实例无响应与重试用例通过。浏览器启动失败用例使用子进程替身，整轮未打开浏览器。[启停回归](../../../../../tests/integration/reader-launch.test.mjs)
- **证据限制。** 核过执行方基线对照，三条停服回归在基线均观测到旧入口返回 `200`。扩展回归中原有的缺失 Git 诊断用例在基线和候选同样得到 `GIT_READ_FAILED`，预期为 `OBJECT_UNAVAILABLE`。Git 读取实现、诊断及该用例无差异，现有证据支持将它列为既有未通过项，具体环境原因待定。未按实体 Windows 终端的 Ctrl+C，未动态复跑 `SIGTERM`、其他平台及 D077 安装包。D077 R2 所记原始 `200` 仍缺响应归属，本轮审查覆盖 D078 候选。[基线日志](../../../../../.local/D078/baseline-fixed-tests.log) · [扩展回归](../../../../../.local/D078/candidate-regressions.log)
- **写入交还。** 前后核对 HEAD、工作区及候选的授权层与 CLI 构建指纹一致。复跑进程已退出，独审后台实例登记数为零，两条正式路径都留下监听关闭和匿名响应结束的标记。合成证据保留于 `.local/D078/`。采集结束，可以恢复写入。
