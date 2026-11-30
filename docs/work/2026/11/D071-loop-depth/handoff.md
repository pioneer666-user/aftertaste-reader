# D071 · 闭环两档深度回执

## 当前结论与入口

- 新闭环已接入「看懂主线和结论」与「追清原因和去向」。两档由讲解 AI 随本次请求使用，沿同一项目讲法、固定取源、写入许可及交付流程。追问和已有成果继续读回原图。自测完成，独审通过。比较基线为 `7db242b`，行为候选为 `63b2baa0db8e42565368a97e930922d934677bd1`，独审复核候选为 `a39b4190c69387b1d11e25e781b2de7e09a20ab4`。[独审原文](review.md)
- 作者待对读 Marked 的同题首稿。本机双击对应入口重开。请看主线是否能很快说明结论，深档多追的规则差异是否值得读。试稿的路线、节点与辅助形式由各自的讲解 AI 决定。[打开主线档](../../../../../.local/D071/first-pair/open-mainline.cmd) · [打开深档](../../../../../.local/D071/first-pair/open-deep.cmd) · [固定输入、首稿、对照与重建](../../../../../experiments/D071-loop-depth/README.md)
- 当前保留 `codex/feat-loop-depth`，本地 `dev` 仍停在 `7db242b`，master／main 与远端未动。待作者对读确认或明确授权后合入本地 `dev`，发布另行安排。

## 依据与验证

- 批准依据为 [D071 派单](task.md) `7db242b` 与作者 2026-11-30 转交指令。按本次深度、偏好、追问三处落实 [008 用户故事 9、FR-016–018 与 SC-017–018](../../../../../specs/008-loop-authoring/spec.md#loop-depth)。005 的项目讲法及偏好维护仍可直接使用，普通文件入口、重读与补做教程验证沿现有契约。
- 按 Spec Kit v1.4.0 的 specify、plan、tasks 和实际解析模板增量维护 008 的规格、方案、模型、研究、快验和清单。`setup-plan -Json` 保留原计划，`setup-tasks -Json` 和 `check-prerequisites -Json -RequireTasks` 定位到了 008 的真实材料。无扩展 hooks，需求 checklist 16 项、0 项未勾。实现按 writing-for-agents 和 skill-creator 校验随包入口与引用。CLI、成品协议与浏览器程序均复用已有实现。
- 两份有效盲测同用行为候选 `357b638` 的包、同一题、同一 Marked 提交 `b4eb83bbb48107720d95162ccecf829ba16be91e` 和同字节第二档项目讲法。首次无效试跑曾打开上层开发材料，已排除，使用两位新的隔离讲解 AI 重做。主线的稿件在深档制作前移出目录并按原哈希恢复。后续选档边界根据实际误判修至 `63b2baa`。修复包逐项比对 308 个文件，只有 `references/loops.md` 的选档段落变化，两个首稿与试读运行构建原样保留。修复包实测只问缺项、复用自然语言选择及项目讲法、普通文件入口和无偏好重读。首稿、用时、版本、未取得的用量、失败及复验见[实验记录](../../../../../experiments/D071-loop-depth/README.md)。
- Node 24.11.1 下 `npm pack` 构建及打包通过，Skill 快验和 `tests/skills/generation-static.test.mjs`（2 项）、`tests/integration/loop-source-ranges.test.mjs`（4 项）、`tests/integration/loop-tutorial.test.mjs`（2 项）通过。两份试读在 Edge 158.0.4370.45 的 1440 × 900、960 × 780 均冷启、复用、重开成功。两个 `.cmd` 的仅链接模式各实际返回正确起读位置。决定性行段与 Git 对象逐行一致，深档的两条高亮路线匹配各自节点与有向边。页面错误、布局写入均为零。[主线运行摘要](../../../../../.local/D071/first-pair/trial-a-desktop.json) · [深档运行摘要](../../../../../.local/D071/first-pair/trial-b-desktop.json)
- R1 独审绑定 `4b2e8da`。审查者独立复现深档的新增因果，随后指出重建文档会误从 PATH 取得 Node 22。已改为优先使用已验证的本机 Node 24，并核对候补版本。执行和审查者分别验证原文命令，R2 关闭发现并明确交还写入，原首稿与桌面证据可复用。[重建说明](../../../../../experiments/D071-loop-depth/README.md#输入与复现) · [独审原文](review.md)
- 验证范围是 Windows／Edge、定向 CLI 检查与上述 Skill 请求。手机、Chrome／Firefox、全量回归和用户默认浏览器的前台打开由本轮保留为未验证项，启动脚本可在前台请求失败后给出同一入口的可复制链接。教学效果待作者亲验。

## 资源与交回

- 桌面试读使用 `.local/D071/first-pair/package` 的固定构建及桌面账号拥有的 `reader-a`、`reader-b` 两份 Git 项目，与任务分支切换无关。主线端口为 `127.0.0.1:43731`，深档为 `127.0.0.1:43732`。自建试读及验收脚本检查的服务均已关闭，双击重开时启动对应实例。下次需关闭时从同包 CLI 执行 `stop-reader --project`，项目路径使用对应试读项目的绝对路径。
- 本机包、试读项目、启动脚本与日志保留至作者对读完成。可从上面的实验入口重建成品和画布。盲测、试读及独审材料含固定源码引用，源码由原 Git 对象提供。
