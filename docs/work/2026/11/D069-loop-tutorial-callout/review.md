# D069 · 独立审查原文

## R1 · 2026-11-30

**结论：需修复。** 审查依据为 D069 派单及附图 `9b6abf5`，有效调整为无。比较基线 `9b6abf51f2f1662811714ce650a7e6de45637777`，固定候选 `966e2b842da438604764d8ed7b878b856a6c1aea`。覆盖旁白布局、节点预览状态、取源链路、教程节拍与布局保存边界，以及受影响的规格、契约和指南。

1. **指针和键盘分别停在两个节点时，Esc 收不起预览。** 在无卡库存第 6 步，用键盘聚焦 `decision`，保持焦点后悬停 `reserve`。实际打开了 `reserve` 的原文，按 Esc 等待 500 毫秒后仍显示。`src/web/step-preview-state.ts:62–74` 先把当前指针节点标为已关闭，再用旧键盘焦点覆盖它，当前指针请求仍然有效。FR-016 要求静止时保持关闭。建议按输入通道分别抑制当前触发，直到指针重新进入、键盘重新聚焦或重新入步，并保留从预览链接回焦的处理。该轮复现零 PUT、零页面错误。 [复现记录](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/review-r1/result.json>) · [Esc 后实屏](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/review-r1/mixed-escape.png>)

核读 009 FR-016、FR-021、SC-023 与 008 契约。候选在步骤揭晓后将显式预览交给既有纸面组件，源码目标来自该步声明，临时预览所有权无取源或读写布局调用。已复核 Marked 两尺寸的执行记录、无卡库存往返及含卡交易记录。独立用 Edge 158.0.4370.45 解码录像，确认 1440 × 900、23.44 秒、1×。约 7.2 秒可读第 1 步的代码围栏，约 9.6 秒可同时看见第 2 步旁白、节点原文、节点附注和教程按钮。通过另存的宽窄截图核对旁白未盖住预览及源码侧栏。未独立重跑全量测试、手机、其他浏览器或桌面重启入口，观感仍待作者试读。 [录像](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/author-966e2b8/marked-callout.webm>) · [宽窄量测](<D:/project/SpecDev Harness/aftertaste-reader/.local/D069/trial/marked.json>)

复核结束时 HEAD 仍为 `966e2b8`，工作树干净，固定构建清单的 335 个文件逐一核对 SHA-256，全部匹配。独审 Edge 与临时本机阅读服务均已关闭。**采集结束，可以恢复写入。**
