# D068 · 教程制作与修订闭环

## 当前结论与入口

固定实现候选 `b87a47b072e325cbd4c0bdcf7d540d16f49c97c0`，派单与比较基线 `9869d9d5759464d4e1e70c86fcaff8d4744ad3b0`。[派单](task.md)

随包 Skill 可从固定源码选线制图，给已有闭环补做、局部修订或重读教程。正式 `write-loop-tutorial` 与 `read-loop-tutorial` 复用播放器的全稿校验和卡包推导，返回可再次提交的原稿。无卡教程可独立使用。坏稿按字段指出原因，旧稿仍可阅读。

- **桌面试读** 在本机双击[打开 Marked 教程](../../../../../.local/D068/blind/open-marked.cmd)，点「开始教程」。第 2 步可从浮卡打开 `src/Tokenizer.ts:473–499`，第 496 行决定为什么只写一格分隔行会落到段落。首稿第 7 步的转交已并入最后一步，交回版七步。作者确认教学体验待后续反馈，关注所选证据及停顿是否值得。[首稿、交回稿及盲测记录](../../../../../experiments/D068-loop-tutorial-authoring/README.md)
- **执行自测** 类型检查、生产构建、随包 Skill 结构校验、17 项定向检查与 Edge 的制作后播放和修订重开通过。盲测的两版各走完两种桌面窗口，并点开决定性源码。
- **独审** R1 通过，覆盖固定候选 b87a47b，未发现需修复的问题，已明确交还写入。[独审原文](review.md)
- **Git** 2026-11-30，作者明确指示「同意将 D068 合并到本地 `dev`」，并要求保留 Marked 入口及答卷桌面复跑的验证边界。已以 `699929e` 合入本地 `dev`，用 `git branch -d` 收尾本地 `codex/feat-loop-tutorial-authoring`，已核该分支删除。仅本地整合，未推送或发布。

合并父提交为派单 `9869d9d` 和任务分支尖端 `0382e87`。合并树与任务分支尖端一致，包含固定候选 `b87a47b`，沿用执行自测和 R1 独审。合并后实测复用原 Marked 服务，读取结果为七步可播放教程，源码提交与试读记录一致。

## 依据与验证

按 Spec Kit v1.4.0 增量维护 [008](../../../../../specs/008-loop-authoring/spec.md) 的故事 8、FR-014/015、SC-015/016，沿用 U101、D064 直接行段和 D065–D067 播放契约。从已安装的 specify、plan、tasks、analyze、implement 阅读并执行适用阶段。解析 `spec-template`、`plan-template`、`tasks-template` 的实际生效内容，运行 `setup-plan.ps1 -Json`、`setup-tasks.ps1 -Json` 和两阶段 `check-prerequisites.ps1`。增量保留已有研究与模型，设计前后复核宪法，五阶段未发现配置的扩展 hooks。需求表达检查表 16/16。只读分析覆盖本批 FR-013–015、SC-015–016 与 T023–T026，对应率 5/5，无新增重叠、待澄清或宪法冲突。使用 writing-for-agents 及宿主 skill-creator；包入口按任务路由，教程参考与命令分别按需读。

| 验证 | 实际结果 |
| --- | --- |
| Node 24.11.1 下 `npm run typecheck`、`npm run build`、`npm pack` 与隔离安装 | 类型和生产构建通过。常规打包在编译完成后遇到默认缓存目录 EPERM，改用本任务缓存并打包刚构建的文件，随后 `npm install --offline --ignore-scripts --omit=dev` 成功。用宿主 `quick_validate.py` 检查 Skill 结构通过。 |
| 已安装 CLI 和 HTTP，Node test runner 串行 | `tests/unit/loop-tutorial.test.mjs` 与 `tests/integration/{loop-tutorial,loop-cards,loop-source-ranges,loops}.test.mjs` 共 17 项。先读无稿，再制作无卡与有卡稿。坏节点、虚构边、收起边、缺入口卡各指出具体字段，保留先前字节；替换锁仍归原写入者。另证实无卡稿能在无效卡包旁读回及只读命令无需重写文件。最终包的 289 个 dist 文件与这轮测试包逐件同 SHA，随包差异只涉及 ID 写法说明。[执行日志](../../../../../.local/D068/targeted.log) |
| 正式 Edge 158.0.4370.45，1440 × 900 库存样例 | 从最终包检查成品及暂存可见性。坏入口手牌稿失败后重开，仍播放旧稿并代演交易，得到下轮的手牌。用相同写入命令改一处讲法，读回再重开，显示新文案。其余步骤、图和卡包及浏览器实际保存的布局逐项或逐字节核对。[桌面记录](../../../../../.local/D068/desktop-ucVPIa/desktop.json) · [重开截图](../../../../../.local/D068/desktop-ucVPIa/revised.png) |
| Marked 盲测与桌面 | 新讲解 AI 接受安装包、固定提交与问题，自行选线，首份 8 步稿一次通过。执行在 1440 × 900 和 960 × 780 重开，点到决定性 Git 行段，删去一处转交停顿后再次从头走完。题目已给出结果，比较两组输入即足以解释因果。交回稿未使用交易或单独的预测。记录、首稿和最终稿见上方盲测入口。 |

**验证边界** T023 在基线的默认沙箱第一次停在既有闭环发布 EPERM。在授权的本机环境重试时，确实到达新命令调用并得到基线缺命令的预期失败。后续定向套件通过。另跑现有 `tests/browser/loop-tutorial-trades.mjs` 两次，在全新答卷样例生成 `plain` 闭环时各收到 `LOOP_WRITE_FAILED / EPERM`，均未启动浏览器。保留两个样例，停止重试。此次实际库存交易和答卷单元入口推导已验证，答卷完整桌面交互沿用 [D067 回执](../D067-loop-tutorial-motion/handoff.md) 的播放器证据。未跑全量、Chrome、Firefox 或手机专项。[首次样例](../../../../../.local/D068/desktop-trades.log) · [复跑](../../../../../.local/D068/desktop-trades-r1.log)

## 资源与交回

- 试读使用 `.local/D068/blind/final-package/installed/node_modules/aftertaste-reader`。对应 [tarball](../../../../../.local/D068/blind/final-package/aftertaste-reader-0.1.0-alpha.2.tgz) SHA-256 为 `0285B4D84ABE7379FFCC6B13386DAD92C0C7953EF5D523321F3A5E3C7A3DBB48`。独立目标项目在 `.local/D068/blind/project`，源码是 Marked `b4eb83bbb48107720d95162ccecf829ba16be91e`。
- 本机回环 `127.0.0.1:43685` 的试读服务保留给作者。桌面脚本使用同一份安装包，服务停止后可重开。稳定起读位置为 `#aftertaste-loop/marked-gfm-table-width/try-table`。试读结束后，给该包 CLI 的 `stop-reader --project` 指定上述目标项目即可关闭。其他自测的浏览器和临时服务已关闭。
- 盲测沿 U101 保存文件、行段与文案。归档图和两份教程随仓，安装包、隔离源码仓及截图是本机资源，可按盲测记录复刻。作者试读后把本回执交回主脑。
