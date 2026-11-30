# D069 · 独立审查原文

## R1 · 2026-11-30

**结论：需修复。** 审查依据为 D069 派单及附图 `9b6abf5`，有效调整为无。比较基线 `9b6abf51f2f1662811714ce650a7e6de45637777`，固定候选 `966e2b842da438604764d8ed7b878b856a6c1aea`。覆盖旁白布局、节点预览状态、取源链路、教程节拍与布局保存边界，以及受影响的规格、契约和指南。

1. **指针和键盘分别停在两个节点时，Esc 收不起预览。** 在无卡库存第 6 步，用键盘聚焦 `decision`，保持焦点后悬停 `reserve`。实际打开了 `reserve` 的原文，按 Esc 等待 500 毫秒后仍显示。`src/web/step-preview-state.ts:62–74` 先把当前指针节点标为已关闭，再用旧键盘焦点覆盖它，当前指针请求仍然有效。FR-016 要求静止时保持关闭。建议按输入通道分别抑制当前触发，直到指针重新进入、键盘重新聚焦或重新入步，并保留从预览链接回焦的处理。该轮复现零 PUT、零页面错误。 [复现记录](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/review-r1/result.json>) · [Esc 后实屏](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/review-r1/mixed-escape.png>)

核读 009 FR-016、FR-021、SC-023 与 008 契约。候选在步骤揭晓后将显式预览交给既有纸面组件，源码目标来自该步声明，临时预览所有权无取源或读写布局调用。已复核 Marked 两尺寸的执行记录、无卡库存往返及含卡交易记录。独立用 Edge 158.0.4370.45 解码录像，确认 1440 × 900、23.44 秒、1×。约 7.2 秒可读第 1 步的代码围栏，约 9.6 秒可同时看见第 2 步旁白、节点原文、节点附注和教程按钮。通过另存的宽窄截图核对旁白未盖住预览及源码侧栏。未独立重跑全量测试、手机、其他浏览器或桌面重启入口，观感仍待作者试读。 [录像](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/author-966e2b8/marked-callout.webm>) · [宽窄量测](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/trial/marked.json>)

复核结束时 HEAD 仍为 `966e2b8`，工作树干净，固定构建清单的 335 个文件逐一核对 SHA-256，全部匹配。独审 Edge 与临时本机阅读服务均已关闭。**采集结束，可以恢复写入。**

## R2 · 2026-11-30

**结论：原问题通过复核。** 固定候选 `195a3eacced24858dab84084c4dae97929cfa619`。相对 `966e2b8`，本轮将指针、键盘焦点和步骤声明的预览关闭状态分别记录。Esc 从预览内回焦到节点后，再记录已关闭的键盘触发。指针离开再进入可重新打开预览，重新入步恢复该步声明的预览。

核读改动及执行方真页回归。新增用例在 R1 复现失败，在 R2 确认 `decision` 仍有键盘焦点、鼠标仍停在 `reserve` 时，Esc 能关闭预览，等待后保持关闭。移开再悬停及退一步后重新进入，均重新打开预期节点。R2 未另开浏览器，从预览内链接按 Esc 的回焦场景待实测。作者新增的小声波及新版录像待后续候选复核。 [R2 回归记录](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/final-edge/edge-XrIFbW/result.json>)

核对 HEAD 为 `195a3ea`，固定构建清单的 335 个文件逐一通过 SHA-256 校验。本轮未启动浏览器或服务。**采集结束，可以恢复写入。**

## R3 · 2026-11-30

**结论：通过。** 固定候选 `b01c713e6a8850289a8aa9c16d9f6d74643f1dbb`。按作者追加要求核对库存原型和 `LoopTutorialCard.vue`，旁白步号左侧的三根短线沿用原型的高度、1.65 秒周期和交错时序。Edge 158.0.4370.45 实测三线有起伏，减少动态时保留三线且无动画，辅助技术跳过装饰。 [实测记录](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/review-r3/result.json>)

在库存隔离副本重走 R1 的焦点与指针分居两节点场景。Esc 等待 500 毫秒后预览保持关闭，移开再悬停可重新开启。教程和自由阅读中，从预览内的链接按 Esc 均回焦到对应节点，预览保持关闭。重新进入第 6 步恢复 `decision` 的显式预览，源码入口仍归 `decision`。快速退回预测后，`reserve` 与旧预览均收起。独审过程零 PUT、零页面错误，布局文件前后相同。

独立解码最终录像，确认 1440 × 900、15.48 秒、1×。约 6 秒可读第一步代码围栏，7.5 秒可见第二步旁白及声波，9 秒可见节点原文打开、旁白向左让位。复核执行方的宽窄窗量测与两入口冷启动、复用和停后重开记录。含卡完整交易沿用 R2 回归，本轮未独立重跑桌面启动脚本、全量套件、其他浏览器或手机。 [最终录像](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/author-b01c713/marked-callout.webm>) · [重开记录](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/author-b01c713/reopen.json>)

收尾时 HEAD 仍为 `b01c713`，工作树干净，335 个固定构建文件逐一通过 SHA-256 校验，录像指纹与送审值一致。独审 Edge 和临时服务均已关闭。**采集结束，可以恢复写入。**
