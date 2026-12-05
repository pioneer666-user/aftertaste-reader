# D077 · rc.1 审验与预发行回执

## 当前结论与入口

**已于 2026-12-05 公开 GitHub 预发行 `v0.1.0-rc.1`。** 已匿名下载两份附件，逐字节核对一致。标签指向 `cc25d914b655b86864f8917c6f6ee576fa4806cb`。默认分支显示英文首页，可从页顶切换到中文。[预发行和下载](https://github.com/pioneer666-user/aftertaste-reader/releases/tag/v0.1.0-rc.1) · [英文首页](../../../../../README.md) · [中文首页](../../../../../README.zh-CN.md)

- **公开安装包**为 2,332,926 字节，SHA-256 为 `ccd2a1d1e18297d59c89f0dcbec59329f394a06c61e8aba191d337cde14422e1`。发布时远端 `main`、`dev` 和标签指向同一提交。公开发行页返回 200，两个附件均可匿名下载，校验文件与下载包相符，也核过默认分支两种语言的首页。[下载包](https://github.com/pioneer666-user/aftertaste-reader/releases/download/v0.1.0-rc.1/aftertaste-reader-0.1.0-rc.1.tgz) · [SHA256SUMS.txt](https://github.com/pioneer666-user/aftertaste-reader/releases/download/v0.1.0-rc.1/SHA256SUMS.txt) · [匿名核验记录](../../../../../.local/D077/final-rc1/evidence/public-verification.json)
- **定稿验证**从首页提交 `164c5e4` 依锁、使用 R3 验证时缓存的 npm 依赖重新构建打包。该提交与标签同树。相比 R3 安装包，差异限于英文和中文首页及包清单中的语言文件名，程序、网页、示例、图片和许可均同字节。空目录安装的全部 315 个文件与最终归档逐字节相符。实装 CLI 在新的 Marked 固定提交克隆中读回主线 3 处、深档 7 处源码，验证自由领卡、教程预测与揭晓，并完成停服重开。[逐文件清单](../../../../../.local/D077/final-rc1/package-files.sha256) · [两档实装读回](../../../../../.local/D077/final-rc1/evidence/reader.log) · [教程与卡片规则](../../../../../.local/D077/final-rc1/evidence/rules.log)

## 受审候选与限制

修复包的实装专项验证了停止开始即撤销旧授权、已受理响应可收尾和同端口重启后新授权可用。独审 R3 关闭了 R2 的停服撤权停点。历史 `200` 的响应归属仍未查明。[停点结论](#release-stop) · [独审 R3](review.md#r3--2026-12-05--修复后候选包复核)

- 固定候选 `c331706bc352a0c33b3fc7e1555df1fcb91d756e`，由 `codex/release-rc-1@10ba134` 普通合并 `dev@c7aba61`。本单派单基线为 `4f14be8975573e5604de3e85ea9f0cd251ec66a1`。[任务单](task.md) · [D078 回执](../D078-reader-stop-revocation/handoff.md)
- [修复后候选包](../../../../../.local/D077/rc1-d078/aftertaste-reader-0.1.0-rc.1.tgz)为 **2,333,628 字节**，含 315 个文件。SHA-256 为 `6bec8137f0c30d11b03f5c24d43f2425baee20d514f04a958c0a482a8315df0b`。[包校验文件](../../../../../.local/D077/rc1-d078/SHA256SUMS.txt) · [逐文件路径与 SHA-256](../../../../../.local/D077/rc1-d078/package-files.sha256) · [含大小的清单](../../../../../.local/D077/rc1-d078/evidence/package-files.json)
- 全套回归首跑 140/140，历史三项定向复跑 2/3，Skill 10/10，实装停服专项 9/9。并发新建复跑再次出现既有错误码差异，唯一生成的讲解文件通过了实装只读校验，独审列为非阻断。[修复后验证](#repaired-validation) · [旧候选首跑与复跑](#validation)
- 候选已合入本地 `dev`，合并提交为 `28c17327fa34d7eed03139d3b0c7267572e2ac84`，父提交为 `c7aba61b53575e7abed409aa8ff9d1fdf9af64eb` 和 `c331706bc352a0c33b3fc7e1555df1fcb91d756e`。合并树与受审候选一致。候选分支与首页定稿分支均已完成本地收尾。
- 作者曾允许 D076 合入 `dev`，两档的桌面操作与教学反馈仍待确认。可任选[主线试读](../../../../../.local/D077/rc1-d078/open-mainline.cmd)和[深档试读](../../../../../.local/D077/rc1-d078/open-deep.cmd)。可关注主线能否讲清普通规则、跳过教程能否找到第一张输入卡，以及预测后的揭晓能否讲清换行为什么留到下一轮。

<a id="repaired-validation"></a>
## 修复后候选的构建与实装

从 `c331706bc352a0c33b3fc7e1555df1fcb91d756e` 的 `git archive` 展开到 `.local/D077/rc1-d078/build/`。候选为 `codex/release-rc-1@10ba134` 普通合并 `dev@c7aba61`，保留 `0.1.0-rc.1` 根版本、锁文件依赖解析及三份 B016 文档。Windows 11 26200、Node 24.22.3、npm 10.9.8、Git 2.50.1.windows.1。[构建环境](../../../../../.local/D077/rc1-d078/evidence/environment.log)

| 检查 | 结果与证据 |
| --- | --- |
| 锁文件与构建 | `npm ci --no-audit --no-fund` 安装锁定的 210 个包。`npm run typecheck`、`npm run build` 通过，Vite 仍有超过 500 kB 的分块提示。正常 `npm pack --foreground-scripts` 执行了 `prepack`。[依锁安装](../../../../../.local/D077/rc1-d078/evidence/npm-ci.log) · [类型检查](../../../../../.local/D077/rc1-d078/evidence/typecheck.log) · [构建](../../../../../.local/D077/rc1-d078/evidence/build.log) · [打包](../../../../../.local/D077/rc1-d078/evidence/pack.log) |
| 全套首跑、Skill | `npm test` 以 `--test-concurrency=1` 串行运行，140/140，失败与跳过均 0。`node --test --test-concurrency=1 'tests/skills/*.test.mjs'` 通过 10/10。[首跑](../../../../../.local/D077/rc1-d078/evidence/test-first.log) · [Skill](../../../../../.local/D077/rc1-d078/evidence/skill-test.log) |
| 历史用例定向复跑 | 同候选串行按名称复跑并发新建、同提交修订和缺失 Git 诊断，2/3。同提交修订和缺失 Git 诊断通过。并发新建仍只有一笔成功，失败方返回 `DOCUMENT_WRITE_FAILED`，预期 `DOCUMENT_EXISTS`。以实装 CLI 只读校验这次留下的唯一讲解文件，三个块及固定源码检查通过，校验前后 SHA-256 一致，目录无临时文件。该写入调用链及用例与旧候选、公开 alpha.3 相同，诊断根因未定位。[定向复跑](../../../../../.local/D077/rc1-d078/evidence/test-rerun.log) · [复跑范围](../../../../../.local/D077/rc1-d078/evidence/test-rerun-input.json) · [只读核对](../../../../../.local/D077/rc1-d078/evidence/concurrent-write-readback.json) |
| D078 历史诊断差异 | D078 的基线和当时的候选均在缺失 Git 用例报 `GIT_READ_FAILED`，预期为 `OBJECT_UNAVAILABLE`，当时结论及原因待定位一并保留。本次隔离构建首跑与定向复跑均通过该用例。[D078 回执](../D078-reader-stop-revocation/handoff.md) · [D078 基线日志](../../../../../.local/D078/baseline-fixed-tests.log) · [D078 候选扩展回归](../../../../../.local/D078/candidate-regressions.log) |
| 实装及归档 | 用新的 tgz 和空工具目录、空缓存执行 `npm install --prefix <隔离工具目录> --omit=dev <新 tgz>`，包括回味共安装 83 个包。`npm ls --all` 成功。Fastify 5.12.8、mdast-util-from-markdown 2.1.0 与构建锁一致，5 个间接依赖版本差异已记录。CLI、预构建网页、两档成品、Skill、标杆卡和许可证随包。315 项路径和哈希与实装完全一致。旧包与新包无路径增删，只有四个 CLI／服务模块新旧哈希不同，四模块与 D078 受审构建同字节。[安装](../../../../../.local/D077/rc1-d078/evidence/install.log) · [实装字节核对](../../../../../.local/D077/rc1-d078/evidence/package-installed.log) · [两包与依赖对照](../../../../../.local/D077/rc1-d078/evidence/candidate-diff-and-runtime.json) |
| 新包的停服与重启 | `AFTERTASTE_BUILD` 指向新 tgz 实装目录的 `dist`。串行运行 `tests/unit/reader-session.test.mjs` 与 `tests/integration/reader-launch.test.mjs`，9/9。后台接受正式停止后，旧入口和会话在监听关闭前已返回 `403`。原连接新业务分发为零，已受理响应可结束。后台随后确认监听关闭并报告 `stopped`。新实例在原端口可取得新授权。前台验证用 Windows 测试夹具触发正式 `SIGINT` 处理器。[实装专项](../../../../../.local/D077/rc1-d078/evidence/installed-stop-regression.log) |
| 新包的两档读回 | 公开 Marked 克隆干净检出 `b4eb83bbb48107720d95162ccecf829ba16be91e`，按包内说明放入两档。正式 CLI 和 HTTP 启停后分别读回，主线 3 个、深档 7 个源码行段与固定 Git 对象逐行相符。同端口重启后旧入口返回 `403`，新入口能读两档和网页资源。主线停在普通行内规则。深档的默认手牌为空，按普通规则从出卡、拾取走到 `raw-input → remaining-input → br-token`。教程第二幕仅预测，第三幕展开扫描、预览并进入揭晓交易。标杆卡 248 个可见字符，两条完整稿链接可用。[克隆](../../../../../.local/D077/rc1-d078/evidence/marked-checkout.json) · [正式读回](../../../../../.local/D077/rc1-d078/evidence/reader.log) · [规则验证](../../../../../.local/D077/rc1-d078/evidence/rules.log) · [试读脚本](../../../../../.local/D077/rc1-d078/evidence/author-entries.json) |

执行和独审均未打开浏览器或录屏。已验证的自由领卡和教程为按发布成品执行的规则核对。桌面拖放、教学效果和其他平台尚未验证。

<a id="validation"></a>
## 旧候选自测与实装

旧候选为 `b85421d2d24ea142ff699723a7442f57fd22e137`。[旧候选安装包](../../../../../.local/D077/candidate/aftertaste-reader-0.1.0-rc.1.tgz)为 2,333,542 字节，SHA-256 为 `cb654270847053cdceef2a84ffd281a010b4edea5b5587d11a6d030eeea0bbaa`，含 315 项，包与旧证据继续保留。[旧包校验](../../../../../.local/D077/candidate/SHA256SUMS.txt) · [旧包逐文件校验](../../../../../.local/D077/candidate/package-files.sha256)

| 检查 | 命令、结果和证据 |
| --- | --- |
| 固定构建 | Windows 11 26200，Node 24.22.3，npm 10.9.8，Git 2.50.1.windows.1。从候选 `git archive` 展开隔离构建树，`npm ci --no-audit --no-fund` 依锁文件安装 210 个包。此步日志有宿主环境的 TLS 告警。后续命令移除了该环境变量，实装另用新缓存联网。[环境](../../../../../.local/D077/candidate/evidence/environment.log) · [锁文件安装](../../../../../.local/D077/candidate/evidence/npm-ci.log) |
| 类型与构建 | 串行 `npm run typecheck`、`npm run build` 均通过。Vite 提示部分压缩后的分块超过 500 kB。[类型检查](../../../../../.local/D077/candidate/evidence/typecheck.log) · [构建](../../../../../.local/D077/candidate/evidence/build.log) |
| 单元与集成 | `npm test` 按 `--test-concurrency=1` 运行全部现行用例，137 项中 135 通过、2 失败、0 跳过。原候选按两用例名称过滤串行复跑 2/2。停服续验沿用这些记录。[全套首跑](../../../../../.local/D077/candidate/evidence/test.log) · [定向复跑](../../../../../.local/D077/candidate/evidence/test-rerun.log) |
| Skill | `node --test --test-concurrency=1 'tests/skills/*.test.mjs'`，10/10 通过。安装后的制作指南可在选题前定位五行标杆卡，卡的 248 个可见字符及两条完整稿入口复核通过。[Skill 检查](../../../../../.local/D077/candidate/evidence/skill-test.log) · [制成品与规则](../../../../../.local/D077/candidate/evidence/rules.log) |
| 归档与依赖 | `npm pack --foreground-scripts --pack-destination <候选目录>` 实际执行 `prepack`。归档、构建树和实装 315 项逐文件相符。包内 CLI、预构建网页、两份首页、随包图片、产品 Skill、标杆卡、两档成品、MIT 和第三方许可齐全。归档清单未含开发任务、测试日志或私有项目资料，内容检查未发现本机试读凭据。从空工具目录执行首页现行入口 `npm install --prefix <隔离工具目录> --omit=dev <候选 tgz>`，共安装 83 个包。直接依赖为 Fastify 5.12.8 和 mdast-util-from-markdown 2.1.0，和构建锁一致。五个间接依赖有版本差异。[打包](../../../../../.local/D077/candidate/evidence/pack.log) · [实装](../../../../../.local/D077/candidate/evidence/install.log) · [依赖树](../../../../../.local/D077/candidate/evidence/npm-ls.json) · [逐字节检查](../../../../../.local/D077/candidate/evidence/package-installed.log) |
| 两档和重开 | 从公开 GitHub 克隆 Marked，检出 `b4eb83bbb48107720d95162ccecf829ba16be91e`，复制资料前工作区干净。按包内说明将两档放入同一项目。用实装 CLI 打开，正式 HTTP 读到网页、JS、两档资料和固定源码。每轮 10 个不同引用，主线 3 个、深档 7 个，逐行与固定 Git 对象相符。先主线冷启再复用读深档，停服后深档冷启、复用读主线。两个试读脚本串行执行并输出预期入口。[克隆](../../../../../.local/D077/candidate/evidence/marked-checkout.json) · [CLI 与 HTTP 读回](../../../../../.local/D077/candidate/evidence/reader.log) · [试读脚本](../../../../../.local/D077/candidate/evidence/author-entries.json) |

用安装后的 `read-loop`、`read-loop-cards`、`read-loop-tutorial` 读回资料，从默认显隐、空手且教程未开始的状态按普通出卡、拾取和交易规则核对。首卡由输入节点出，依次得到原始输入、剩余输入和 `br`。教程第二幕持原始输入、只预测，第三幕才展开扫描、显示首轮预览和交易，下一幕承接剩余输入。主线止于 Lexer 选择普通行内规则。执行与独审均未开浏览器或录屏，鼠标拖拽、窗口内的实际观感与教学效果待作者试读。

[D076 回执](../D076-marked-progressive-disclosure/handoff.md)的固定源码比对、去教程副本和陌生项目迁移证据可复用。复核发现六份文本与 D076 实装只差 LF/CRLF，一份同字节，五个相关编译模块同字节，候选 Git 对象中相关源码、构建配置和 Skill 无变化。初次跨版本字节检查的失败原件仍保留。[两版哈希、换行与依赖对照](../../../../../.local/D077/candidate/evidence/dependencies-and-D076.json) · [初次字节检查](../../../../../.local/D077/candidate/evidence/D076-raw-byte-first-pass.log)

沿用 [D074 节点说明](../D074-loop-annotation-anchor/handoff.md)和 [D075 附属讲解](../D075-loop-attached-panels/handoff.md)关于锚点、缩放、挂载及预览位置的有效证据。当前候选的附注展开与出屏回返，以及四类附件的比例、位置和引线回归均通过。

### 首轮两项文件写入测试

- 并发新建只有一个写入成功，失败方返回 `DOCUMENT_WRITE_FAILED`，预期为 `DOCUMENT_EXISTS`。同候选定向复跑通过，根因未定位。
- 同提交修订用例在前置建图报 `LOOP_WRITE_FAILED / EPERM`，未到修订断言。同候选定向复跑通过，根因未定位。

<a id="release-stop"></a>
## 停服发布停点与历史证据

D078 同步撤权已进入新包。实装授权层及正式启停回归证明旧入口和旧会话在开始停服后、监听关闭前即被拒绝，已受理响应可以完成，同端口重启后新授权可读。独审 R3 关闭了 R2 停点。下文保留旧候选的原始观察与当时的判断，首轮 `200` 仍缺响应归属。[D078 回执](../D078-reader-stop-revocation/handoff.md) · [新包实装专项](../../../../../.local/D077/rc1-d078/evidence/installed-stop-regression.log) · [独审 R3](review.md#r3--2026-12-05--修复后候选包复核)

### 原始 `200` 的先后顺序

前一次 HTTP 检查因把标题中的「普通」查在正文而停下。修正字段后的检查先读两档，第一次调用 `stop-reader` 并断言 `stopped`，随后在同端口打开第二个实例，确认它报告 `ready` 且新旧入口不同，之后才发起记录为 `200` 的旧入口请求。日志首行 `finalStop` 来自该断言失败后的收尾，第一次停服成功见脚本控制流。磁盘上的脚本已是后续版，按当时的工具编辑记录核对相关差异。[标题断言日志](../../../../../.local/D077/candidate/evidence/reader-first-pass.log) · [原始 `200` 日志](../../../../../.local/D077/candidate/evidence/reader-keepalive-pass.log) · [现存检查脚本](../../../../../.local/D077/candidate/check-reader.mjs)

这是脚本在停服报告后发起的一次新调用。当时客户端共用连接池，有资源响应体尚未读完。原日志只有状态码，缺少响应进程标记、连接标记、服务端收到请求的时点和响应性质，无法判断旧进程是否接收了新请求，也无法确认有无凭据交付。后来改用独立连接且完整读取响应体的那一次返回 `403`，证据覆盖该轮条件。[新连接复验](../../../../../.local/D077/candidate/evidence/reader.log)

### 正式停服与合成补验

旧实例发完停止控制响应后开始关闭。CLI 用独立连接继续探测，连接被拒绝或响应已无法提供旧实例的有效证明时，探测判为 `gone`。CLI 随后删除登记、提交并报告 `stopped`。该链路没有等待旧连接排空或旧进程退出的确认。会话入口的授权判定发生在 Fastify 路由之前，代码中没有与停止状态关联的入口及会话撤销点。停止链路与公开 alpha.3 的源码一致。[CLI 停止实现](../../../../../src/server/reader-instance.ts) · [会话入口](../../../../../src/server/reader-session.ts) · [CLI 契约](../../../../../specs/006-file-reader/contracts/cli-http.md)

用候选实装的正式 `open-reader --mode link`、`stop-reader`，在 `127.0.0.1:43779` 与隔离合成 Git 项目串行运行两组。客户端预先发一个匿名请求。空闲组读完响应后停服，延迟组由观测钩子短暂保留已经开始的匿名响应。日志只留 PID、连接编号、状态和时间。首次观测在 Node 加载脚本前因 Windows 路径转义失败，改用正斜杠后两组完成。以下以测试端收到 `stopped` 为 0 毫秒，时间来自同机的事件记录。[补验摘要](../../../../../.local/D077/stop-lifecycle/run-2/result.json)

| 观测事件 | 空闲组，PID 21636 | 在途响应组，PID 10380 |
| --- | ---: | ---: |
| 停服控制响应发送完成 | −76 ms | −69 ms |
| 底层关闭调用返回，监听标志关闭 | −73 ms | −67 ms |
| 独立的新 TCP 连接被拒绝 | +12 ms | +13 ms |
| 停服前发起的匿名响应发送完成 | −1009 ms | +293 ms |
| 旧连接 1 关闭 | −71 ms | +6300 ms |
| 旧服务进程退出 | −70 ms | +6302 ms |

在途组的 `403` 是停服前已开始的响应。两组都确认了新连接被拒绝和旧连接的实际关闭时点。旧连接在收到 `stopped` 后还能否接受新业务、旧授权在连接尾段何时失效，仍无直接观察。旧工作进程退出后已无法继续处理请求。[空闲组控制器](../../../../../.local/D077/stop-lifecycle/run-2/idle/controller.jsonl) · [空闲组实例](../../../../../.local/D077/stop-lifecycle/run-2/idle/worker-21636.jsonl) · [在途组控制器](../../../../../.local/D077/stop-lifecycle/run-2/pending/controller.jsonl) · [在途组实例](../../../../../.local/D077/stop-lifecycle/run-2/pending/worker-10380.jsonl)

### R2 当时的发布判断与修复建议

[006 FR-024 与 SC-022](../../../../../specs/006-file-reader/spec.md)要求停服后旧私密入口失效、同端口重启后旧入口与旧会话失效。已确认 CLI 可以在旧连接和旧工作进程仍存活时报告 `stopped`。这个时序使 CLI 的报告无法证明旧授权已撤销。发布停点仍缺原实例授权门在停止后拒绝新请求的证据。

建议主脑安排最小产品修复，在正式停止开始时让同一实例的私密入口与会话授权同步失效，继续沿用监听关闭确认和已在途响应的收尾规则。发布前以实例标记核对撤销发生在 `stopped` 之前，并用授权层回归确认停止后不再接收新的已授权工作。原 `200` 的归因仍需要当轮响应的实例及连接证据。本轮两组合成实例均退出，隔离端口已释放，执行及独审均未开浏览器。[独审 R2](review.md#r2--2026-12-05--停服时序与发布停点)

## 文档依据与 Git

按 Spec Kit v1.4.0 的 `speckit-specify` 和内置需求质量清单规则做 008 增量核对，使用本仓解析的 spec、checklist 模板及项目原则。既有用户故事和需求栏目保留，前后均无扩展 hooks。本次核对五行卡、可重开的完整稿和陌生项目的选题及停点约定，需求清单引用实测回执，待办继续保留作者体验。提交 `c91267e` 收录三份 B016 文档，候选 `b85421d` 收录两份根包版本元数据，锁文件的依赖解析一致。回执和审查原文为独立归档。

## 相对 alpha.3 的发行说明草稿

这版将闭环中的节点说明固定在卡底，让节点预览、源码窗和教程随画布缩放，改善拖动定位和首开遮挡。随包新增 Marked 换行的两档试读和供讲解 AI 选题的标杆卡。主线解释开启 `breaks` 后仍看不到 `<br>` 的原因。深档打开 GFM，读者可以自由领卡跟两轮扫描，或先预测再看教程揭晓。阅读器开始停服时同步撤销本实例的旧入口及会话授权，已受理响应可继续完成。逐文件讲解、闭环、固定提交取源和本机阅读继续随包。当前技术证据来自 Windows 的实装、CLI、HTTP 和规则回归。公开首页中的 alpha.3 版本文案及截图由主脑在接回后整理，发布前须重新打包并复验定稿包。

## 试读资源与交回

在本机双击[主线](../../../../../.local/D077/rc1-d078/open-mainline.cmd)或[深档](../../../../../.local/D077/rc1-d078/open-deep.cmd)，把窗口中输出的 `url` 值复制到浏览器，两个脚本均只生成链接。试读安装来自修复后的受验 tgz，项目及运行资料在 `.local/D077/rc1-d078/`，本机端口为 `43780`，共用已有 Node 24 运行时 `.local/D073/rc1/bin/node.exe`。可双击[停止 D077 试读](../../../../../.local/D077/rc1-d078/stop-reader.cmd)。本次验完的实例已经停服，D076 既有实例由其原入口管理。新旧受验包、实装、清单和原始证据保留至公开下载核验结束。此回执交还主脑与本地 Git 写入权。
