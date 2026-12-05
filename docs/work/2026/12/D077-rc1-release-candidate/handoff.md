# D077 · rc.1 本地候选回执

## 当前结论与入口

**暂缓发布。** 安装包、两档实际读回和卡片规则已审验。一次允许保留 HTTP 长连接的重启检查中，同端口已启动新实例后，旧私密入口仍返回 HTTP `200`。改用独立连接并完整读取资源响应体后，旧入口返回 `403`。原场景的停止与失效保证尚待确认，独审结论为证据不足。[发布停点](#release-stop) · [独审原文](review.md)

- 固定成果候选 `b85421d2d24ea142ff699723a7442f57fd22e137`，派单基线 `4f14be8975573e5604de3e85ea9f0cd251ec66a1`。[任务单](task.md)
- [候选安装包](../../../../../.local/D077/candidate/aftertaste-reader-0.1.0-rc.1.tgz)为 **2,333,542 字节**，含 315 个文件。SHA-256 为 `cb654270847053cdceef2a84ffd281a010b4edea5b5587d11a6d030eeea0bbaa`。[包校验文件](../../../../../.local/D077/candidate/SHA256SUMS.txt) · [包内文件及逐项 SHA-256](../../../../../.local/D077/candidate/package-files.sha256) · [含字节大小的清单](../../../../../.local/D077/candidate/evidence/package-files.json)
- 类型检查、构建、实装和 Skill 检查通过。全套回归首轮 135/137，两项失败在同一候选上定向复跑 2/2。[自测详情](#validation)
- 版本与三份 B016 文档已提交。本地保留 `codex/release-rc-1` 和受审候选，`dev` 仍为 `4f14be8`。独审停点关闭后再决定本地整合与分支收尾。公开发布仍待主脑接回。
- D077 为技术审验。作者曾允许 D076 合入 dev，Marked 两档的桌面操作和教学反馈仍待确认。作者可以任选[主线试读](../../../../../.local/D077/candidate/open-mainline.cmd)与[深档试读](../../../../../.local/D077/candidate/open-deep.cmd)。试读时可看主线是否讲清普通规则，以及跳过教程能否找到第一张输入卡、预测后的揭晓是否讲清换行为什么留到下一轮。

<a id="validation"></a>
## 自测与实装

| 检查 | 命令、结果和证据 |
| --- | --- |
| 固定构建 | Windows 11 26200，Node 24.22.3，npm 10.9.8，Git 2.50.1.windows.1。从候选 `git archive` 展开隔离构建树，`npm ci --no-audit --no-fund` 依锁文件安装 210 个包。此步日志有宿主环境的 TLS 告警。后续命令移除了该环境变量，实装另用新缓存联网。[环境](../../../../../.local/D077/candidate/evidence/environment.log) · [锁文件安装](../../../../../.local/D077/candidate/evidence/npm-ci.log) |
| 类型与构建 | 串行 `npm run typecheck`、`npm run build` 均通过。Vite 提示部分压缩后的分块超过 500 kB。[类型检查](../../../../../.local/D077/candidate/evidence/typecheck.log) · [构建](../../../../../.local/D077/candidate/evidence/build.log) |
| 单元与集成 | `npm test` 按 `--test-concurrency=1` 运行全部现行用例，137 项中 135 通过、2 失败、0 跳过。并发新建只有一个写入成功，失败方实报 `DOCUMENT_WRITE_FAILED`，预期为 `DOCUMENT_EXISTS`。同提交修订用例在前置建图报 `LOOP_WRITE_FAILED / EPERM`，未到修订断言。对相同候选以 `node --test --test-concurrency=1` 和两用例名称过滤串行复跑，2/2 通过。两个首轮失败原因未定位。[全套首跑](../../../../../.local/D077/candidate/evidence/test.log) · [定向复跑](../../../../../.local/D077/candidate/evidence/test-rerun.log) |
| Skill | `node --test --test-concurrency=1 'tests/skills/*.test.mjs'`，10/10 通过。安装后的制作指南可在选题前定位五行标杆卡，卡的 248 个可见字符及两条完整稿入口复核通过。[Skill 检查](../../../../../.local/D077/candidate/evidence/skill-test.log) · [制成品与规则](../../../../../.local/D077/candidate/evidence/rules.log) |
| 归档与依赖 | `npm pack --foreground-scripts --pack-destination <候选目录>` 实际执行 `prepack`。归档、构建树和实装 315 项逐文件相符。包内 CLI、预构建网页、两份首页、随包图片、产品 Skill、标杆卡、两档成品、MIT 和第三方许可齐全。归档清单未含开发任务、测试日志或私有项目资料，内容检查未发现本机试读凭据。从空工具目录执行首页现行入口 `npm install --prefix <隔离工具目录> --omit=dev <候选 tgz>`，共安装 83 个包。直接依赖为 Fastify 5.12.8 和 mdast-util-from-markdown 2.1.0，和构建锁一致。五个间接依赖有版本差异。[打包](../../../../../.local/D077/candidate/evidence/pack.log) · [实装](../../../../../.local/D077/candidate/evidence/install.log) · [依赖树](../../../../../.local/D077/candidate/evidence/npm-ls.json) · [逐字节检查](../../../../../.local/D077/candidate/evidence/package-installed.log) |
| 两档和重开 | 从公开 GitHub 克隆 Marked，检出 `b4eb83bbb48107720d95162ccecf829ba16be91e`，复制资料前工作区干净。按包内说明将两档放入同一项目。用实装 CLI 打开，正式 HTTP 读到网页、JS、两档资料和固定源码。每轮 10 个不同引用，主线 3 个、深档 7 个，逐行与固定 Git 对象相符。先主线冷启再复用读深档，停服后深档冷启、复用读主线。两个试读脚本串行执行并输出预期入口。[克隆](../../../../../.local/D077/candidate/evidence/marked-checkout.json) · [CLI 与 HTTP 读回](../../../../../.local/D077/candidate/evidence/reader.log) · [试读脚本](../../../../../.local/D077/candidate/evidence/author-entries.json) |

用安装后的 `read-loop`、`read-loop-cards`、`read-loop-tutorial` 读回资料，从默认显隐、空手且教程未开始的状态按普通出卡、拾取和交易规则核对。首卡由输入节点出，依次得到原始输入、剩余输入和 `br`。教程第二幕持原始输入、只预测，第三幕才展开扫描、显示首轮预览和交易，下一幕承接剩余输入。主线止于 Lexer 选择普通行内规则。执行与独审均未开浏览器或录屏，鼠标拖拽、窗口内的实际观感与教学效果待作者试读。

[D076 回执](../D076-marked-progressive-disclosure/handoff.md)的固定源码比对、去教程副本和陌生项目迁移证据可复用。复核发现六份文本与 D076 实装只差 LF/CRLF，一份同字节，五个相关编译模块同字节，候选 Git 对象中相关源码、构建配置和 Skill 无变化。初次跨版本字节检查的失败原件仍保留。[两版哈希、换行与依赖对照](../../../../../.local/D077/candidate/evidence/dependencies-and-D076.json) · [初次字节检查](../../../../../.local/D077/candidate/evidence/D076-raw-byte-first-pass.log)

沿用 [D074 节点说明](../D074-loop-annotation-anchor/handoff.md)和 [D075 附属讲解](../D075-loop-attached-panels/handoff.md)关于锚点、缩放、挂载及预览位置的有效证据。当前候选的附注展开与出屏回返，以及四类附件的比例、位置和引线回归均通过。

<a id="release-stop"></a>
## 发布停点

[006 阅读器规格](../../../../../specs/006-file-reader/spec.md)的 FR-024 与 SC-022 要求停止后旧私密入口失效、同端口重启后旧入口与旧会话失效。首轮 HTTP 检查先因断言把标题中的「普通」查在正文而停下，随后修正了检查字段。同端口重启检查中，CLI 确认 `stopped`、新实例生成了新入口，检查客户端此前保留 HTTP 连接且有资源响应体尚未读完，这时旧入口实报 `200`。日志只记录状态码，无法确定响应归属与是否仍可取得凭据。使用新连接且消费完整响应后，旧入口为 `403`，两档读回通过。产品停止链路与公开 alpha.3 的源码一致，本单未改产品行为。建议主脑先核实原场景的停止及失效语义，必要时安排产品修复，再定发包候选。[标题断言日志](../../../../../.local/D077/candidate/evidence/reader-first-pass.log) · [旧入口异常](../../../../../.local/D077/candidate/evidence/reader-keepalive-pass.log) · [新连接复验](../../../../../.local/D077/candidate/evidence/reader.log) · [独审原文](review.md)

## 文档依据与 Git

按 Spec Kit v1.4.0 的 `speckit-specify` 和内置需求质量清单规则做 008 增量核对，使用本仓解析的 spec、checklist 模板及项目原则。既有用户故事和需求栏目保留，前后均无扩展 hooks。本次核对五行卡、可重开的完整稿和陌生项目的选题及停点约定，需求清单引用实测回执，待办继续保留作者体验。提交 `c91267e` 收录三份 B016 文档，候选 `b85421d` 收录两份根包版本元数据，锁文件的依赖解析一致。回执和审查原文为独立归档。

## 相对 alpha.3 的发行说明草稿

这版将闭环中的节点说明固定在卡底，让节点预览、源码窗和教程随画布缩放，改善拖动定位和首开遮挡。随包新增 Marked 换行的两档试读和供讲解 AI 选题的标杆卡。主线解释开启 `breaks` 后仍看不到 `<br>` 的原因。深档打开 GFM，读者可以自由领卡跟两轮扫描，或先预测再看教程揭晓。逐文件讲解、闭环、固定提交取源和本机阅读继续随包。当前技术证据来自 Windows 的实装、CLI、HTTP 和规则回归。公开首页中的 alpha.3 版本文案及截图由主脑在接回后整理，发布前须用定稿包复验。

## 试读资源与交回

在本机双击[主线](../../../../../.local/D077/candidate/open-mainline.cmd)或[深档](../../../../../.local/D077/candidate/open-deep.cmd)，把窗口中输出的 `url` 值复制到浏览器，两个脚本均只生成链接。试读安装来自本单 tgz，项目及运行资料在 `.local/D077/candidate/`，本机端口为 `43777`，共用已有 Node 24 运行时 `.local/D073/rc1/bin/node.exe`。可双击[停止 D077 试读](../../../../../.local/D077/candidate/stop-reader.cmd)。本次验完的实例已经停服，D076 既有实例由其原入口管理。受验包、实装、清单和原始证据保留至公开下载核验结束。此回执交还主脑与本地 Git 写入权。
