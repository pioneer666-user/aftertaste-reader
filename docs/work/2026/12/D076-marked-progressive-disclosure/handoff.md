# D076 · 回执

## 当前结论与入口

- 成果候选 `966f95fb6a62af23b3c5a974f84ab0a09b903091`，基线 `dev@049d478`。[任务单](task.md) 无调整。已交付主线、深档、五行标杆卡、公开重开说明和随包取材路径。[成品与重开说明](../../../../../skills/aftertaste-reader/assets/examples/marked-breaks/README.md) · [标杆卡](../../../../../skills/aftertaste-reader/references/marked-breaks.md)
- 自测通过。自由阅读首卡链在原版深档和无 `tutorial.json` 的副本均可按普通规则完成。教程五幕、两次 Marked 输出、打包重开及标杆卡迁移分别验证。独审覆盖固定成果候选，结论通过，无需修复，已明确交还写入。[独审原文](review.md)
- 2026-12-05，作者在 D076 交回后的聊天中明确授权「合并到dev」。桌面体验结果待确认。试读时先用深档自由领卡，再从刷新后的深档点「开始教程」，在第二幕预测，第三幕揭晓。关注「自己能找到并用上首卡」和「揭晓后能解释为何换行留到下一轮」。
- 已合入本地 `dev`，合并提交 `def0fac`，父提交 `049d478` 和 `a789256`。合并结果与受审成果及原回执归档的分支尖端同树，复用候选 `966f95f` 的自测与独审。已确认包含整个任务分支并删除本地 `codex/feat-marked-progressive-disclosure`，当前检出 `dev`。三处原有 rc.1 修改的文件哈希一致，仍在工作区。试读实例继续使用隔离安装与 Marked 克隆。推送、标签、版本变更与发布仍待各自授权。

## 自由阅读首卡

从解包成品还原的深档试读项目开始。默认显隐只留下「两行输入」「Lexer 按选项挑行内规则」，展开集合为空，布局 `revision` 为 `null`，`initial_cards` 为 `[]`。首节点正文明确写出「闭环卡片」、左侧「出卡」、落地拾取、开关「看两轮扫描」和「第一轮文本匹配」。核正式页面中节点选中和侧钮出卡分别绑定，教程的标记另有状态。下表为按 `LoopCards.vue` 普通出卡、拾取、确认规则，对 CLI 读回的卡包重放所得。

| 自由阅读动作 | 输入与输出 | 手牌与落地卡 |
| --- | --- | --- |
| 「两行输入」左侧出卡 | `issue-input`，`input: null`，只发 `raw-input` | 手牌仍空，地上有「原始输入」一张 |
| 拾取落地卡 | `raw-input`，卡面两行 `Alpha`、`Beta` 和 `pedantic: false, gfm: true, breaks: true` | 手牌是「原始输入」，地上空 |
| 展开「看两轮扫描」，拖到「第一轮文本匹配」并确认 | `scan-text` 消耗 `raw-input`，所得 `remaining-input`。按源码推演，匹配只取走 `Alpha` | 手牌仅余「剩余输入」，卡面标出 `\nBeta` 的开头就是换行 |
| 把所得拖到「第二轮换行匹配」并确认 | `scan-br` 消耗 `remaining-input`，所得 `br-token`。本轮消耗换行，下轮尚有 `Beta` | 手牌仅余「br token」 |
| 展开「对照两次 HTML」 | 结果节点显示实测 `<p>Alpha<br>Beta</p>`，另有段落尾换行 | 手牌仍为「br token」 |

在另一份干净克隆，只复制同字节深档 `loop.json` 和 `cards.json`，没有 `tutorial.json`。整条规则链得到相同四个手牌状态，正式 Reader API 返回默认布局、有效卡包和可读固定源码，教程字段缺席。原版和副本均从自由阅读状态开始，没有借用教程手牌。[规则与固定源码验证日志](../../../../../.local/D076/verification.log) · [实际读取 API 验证](../../../../../.local/D076/reader.log)

## 教程与固定源码

- 正式 `read-loop`、`read-loop-cards`、`read-loop-tutorial` 读取两档和深档配套。两档共 10 处节点行段，命令返回的每一行均在内存与固定 Git 对象比对一致。主线无卡、无教程。
- 第一幕从空手发卡，第二幕「先猜，扫描从 A 开始会读到哪里？」接到原始卡，两个开关均收起。预测时可见输入和规则选择，当前高亮、历史高亮、预览和交易为空。第三幕「揭晓第一轮」展开扫描，自动预览「第一轮文本匹配」，高亮已有边。该幕手动拖卡或「下一步」代演时出现交易确认窗。第四幕拿第三幕的所得继续交易。第五幕打开对照，手牌为 `br-token`。编译出的教程入口依次为 `[] → [raw-input] → [raw-input] → [remaining-input] → [br-token]`，所得与自由模式逐笔相同。两条具名路线的每对相邻节点均有对应有向边。
- Marked v15.0.12 固定 `b4eb83bbb48107720d95162ccecf829ba16be91e`。Node `24.11.1` 中运行该干净检出的 TypeScript，先核源文件无工作区差异。输入 `Alpha\nBeta` 的中间是真实换行，行末无空格。两次均 `pedantic: false, breaks: true`。关闭 GFM，实测行内仅 `text(Alpha\nBeta)`，HTML 为 `"<p>Alpha\nBeta</p>\n"`。只开启 GFM，实测 `text(Alpha) → br(\n) → text(Beta)`，HTML 为 `"<p>Alpha<br>Beta</p>\n"`。分轮剩余输入依据 `src/Lexer.ts:38–55、396–401、441–454`、`src/rules.ts:254–255、423–430` 和 `src/Tokenizer.ts:778–786` 推演。两档图中只保存提交、相对路径和行段。

## 随包与标杆卡迁移

- 从 `049d478` 的隔离构建输入加入候选的 10 个文件，由 `npm pack` 的 `prepack` 编译 CLI 和页面。随后公开说明同步了「开始教程」的实际按钮名，`npm pack --ignore-scripts` 复用相同的构建。最终包 `aftertaste-reader-0.1.0-alpha.3.tgz` 有 315 个条目，SHA-256 为 `35C2516249F7563E0C722E716D0E3780006E8ED60EF23733DB4175EE2F2C4869`。10 个候选文件与解包内容逐文件哈希相符。使用 `npm install --offline --omit=dev` 在隔离目录安装该分发文件和 83 个运行依赖，从安装后 Skill 的 `references/loops.md` 能找到卡和两份完整稿。D071 首稿保留。
- 正式重开遵循包内说明的检出、复制和启动顺序。GitHub 443 未连通，使用已有 Marked 公共 Git 克隆作对象来源，建立 `--no-local` 新克隆，固定提交和资料路径保持相同。桌面账号克隆检出后、复制资料前状态干净。将包内两档复制到同一 Marked 项目，`open-reader --mode link` 返回主线和深档两个目标。正式会话与两档 HTTP 内容读取成功，API 读回同一固定提交与默认布局。[解包清单](../../../../../.local/D076/candidate-pack.json)
- 卡按 008 的 FR-019、FR-020 与 SC-019、SC-020 核查，五行共 248 个可见字符。卡头两个相对链接分别到两档成品，扫描开关、结果对照、具名路线、预测与交易均有图或教程可指认。新 AI 只看同哈希的已安装标杆卡，以及 Apache Answer 固定提交 `3f1ed50f6776452c11b6ffdbdc767cd1887d629b`，选出「开新用户注册，关邮箱注册，为什么页头仍有注册入口但没有邮箱表单」。主线给 `ui/src/components/Header/index.tsx:178–198` 的总开关和 `ui/src/pages/Users/Register/index.tsx:48–63` 的双条件，停在表单分支返回 `null`。深档只再关总开关，给 `ui/src/router/routes.ts:248–264`、`ui/src/utils/guard.ts:244–251`、`ui/src/router/RouteGuard.tsx:45–65、75–86`，停在直接访问注册页被重定向回首页。执行复查了固定对象中的条件、路由返回和重定向。迁移只验选题及证据，未生成第三张图。

## 其他检查与环境记录

- `git diff --check` 通过。`node --test --test-concurrency=1` 串行运行 `tests/unit/loop-tutorial.test.mjs`、`tests/integration/loop-tutorial.test.mjs`、`tests/integration/loop-cards.test.mjs`。前五项通过，卡集成用例首跑因沙箱账号读不到用户 Git ignore 被 `project-privacy` 报 `GIT_WARNING`，该用例未到交易断言。仅给复跑进程设置隔离空排除文件，卡用例通过。累计六项通过。[首跑](../../../../../.local/D076/regression.log) · [卡用例复跑](../../../../../.local/D076/cards-regression.log)
- 根目录尝试打包时，已有 `dist` 六个文件无法覆盖，报 `TS5033 / EPERM`。改用隔离 `build` 目录成功，未停止既有服务。验证脚本第一次记录 Marked 结果时将调用会变异的选项对象直接序列化，报循环引用。复验改为向两个执行入口传入独立的同值选项，完整检查通过，成品未变。
- 桌面试读首跑读取沙箱创建的克隆，固定源码 `GIT_READ_FAILED / locate / 128`。隔离 ignore 配置后同样失败，随后只读诊断确定是 Git 所有者与桌面运行账号不同。按该证据以桌面账号从已有公开对象新建干净克隆，重开后 10 个引用均可用。无教程副本临时实例已关闭。

## 本机试读资源

- [主线快捷方式](../../../../../.local/D076/D076-主线.url) · [深档快捷方式](../../../../../.local/D076/D076-深档.url)。两个入口在同一个 D076 服务，`127.0.0.1:43771`，PID `23344`。两档切换用闭环 ID `marked-breaks-mainline`、`marked-breaks-deep`，均落在 `input`。
- 服务使用 `.local/D076/install-final/node_modules/aftertaste-reader/dist/cli/main.js` 和 `.local/D076/desktop/marked-aftertaste-trial`，与开发树和既有试读独立。临时的 `43772` 副本验证结束并停止。下列命令从回味仓库根执行；重开会输出两条新的私密 `url`。

```powershell
$node = (Resolve-Path '.local/D009/runtime/node.exe').Path
$cli = (Resolve-Path '.local/D076/install-final/node_modules/aftertaste-reader/dist/cli/main.js').Path
$project = (Resolve-Path '.local/D076/desktop/marked-aftertaste-trial').Path
& $node $cli open-reader --project $project --port 43771 --mode link --target '#aftertaste-loop/marked-breaks-mainline/input'
& $node $cli open-reader --project $project --port 43771 --mode link --target '#aftertaste-loop/marked-breaks-deep/input'
```

作者试读完成后，可用同一 `$node`、`$cli`、`$project` 执行 `& $node $cli stop-reader --project $project`。停止后本次私密链接失效。试读候选的包、项目和验证证据保留到作者验收结束。
