# Quickstart

## 在新目录重建试读

在 Windows 的仓库 PowerShell 中使用 Node 24、Git 和锁文件已安装的开发依赖。下列命令向新目录构建并通过正式 CLI 创建订单和库图例闭环。

```powershell
$run = Join-Path $PWD ('.local/D016/rebuild-' + [guid]::NewGuid().ToString('N'))
$env:AFTERTASTE_BUILD = Join-Path $run 'build'
node node_modules/typescript/bin/tsc --outDir $env:AFTERTASTE_BUILD
node node_modules/vite/bin/vite.js build --outDir (Join-Path $env:AFTERTASTE_BUILD 'web')
node tests/fixtures/loop-reader.mjs (Join-Path $run 'project')
node (Join-Path $env:AFTERTASTE_BUILD 'cli/main.js') serve --project (Join-Path $run 'project') --port 4336
```

打开启动输出中的本机 URL。选择订单，沿实际连线读完两个分支，检查两个服务步骤的讲解、源码和坐标。在带库图例闭环与依赖图各自拖放、分组、缩放和重开，核闭环移出组、成员范围及保组重排。

## 串行自动验证

在同样设置了 `AFTERTASTE_BUILD` 的 PowerShell 中运行，测试各自启动隔离服务并在结束时关闭。

```powershell
node --test --test-concurrency=1 tests/integration/loop-reader.test.mjs
$env:AFTERTASTE_BROWSER = 'edge'
node tests/browser/loop-reader.mjs
$env:AFTERTASTE_BROWSER = 'chrome'
node tests/browser/loop-reader.mjs
$env:AFTERTASTE_BROWSER = 'firefox'
node tests/browser/loop-reader.mjs
```

浏览器脚本核对页面操作与磁盘结果。受控延迟覆盖切图时的晚到读取和保存响应，另验同图冲突、失败和重试。

执行命令与试读入口见 [D016 回执](../../docs/work/2026/11/D016-loop-reader/handoff.md)。

## D031 主阅读与源码对照

沿用同一项目固定副本，在 1440 × 900 CSS px 窗口打开订单闭环：

1. 选择「规则转换并检查边界」，本步讲解无需展开即可读；提示就近呈现，原块讲解默认折叠。
2. 悬停或键盘聚焦「对照源码」，核贴右栏左缘的代码、路径、行号与提交；移入代码后选字、复制和横滚，画布视野不变。点击或 Enter 固定，Esc 或关闭按钮收起并归还焦点。
3. 固定后点击「无效数量让创建提前结束」，左侧仍为 `src/rules.mjs` 第 1–7 行，右侧换成该步讲解。从校验点再走另一分支，核 `src/service.mjs` 第 4–6 行与第 7–10 行。
4. 在开栏时点空白看到闭环概览；D032 起闭环工具常驻，由共用顶栏开合闭环目录。鼠标掠过两类图的卡面仅内部轻抬约 2 CSS px，拖动时直接跟手，Vue Flow 节点与端口坐标不变。固定提示为「点击节点查看详情，点击空白关闭」。
5. 390 CSS px 窄窗点按入口，在本步内展开并读到末行；关闭后选另一步。键盘、English、减少动态效果和触摸仿真分别复验。源码不可用显示既有诊断，纯讲解步骤无源码入口。

先在旧构建运行 `node tests/browser/loop-main-experience.mjs` 记录新行为缺失，再对候选执行。候选构建后串行运行本页三浏览器闭环回归、`reader-history.mjs`、受影响画布与导航回归；每个脚本使用独立样例和服务。实图与详细结果归 `.local/D031/`，独立审查和共用试读换版按 D031 任务执行。

### D031 实测记录（2026-11-21）

以下 R1 修复后结果来自 `.local/D031/build-r1fix`，最终候选提交与受审固定副本另由 D031 回执绑定。所有浏览器脚本均串行运行，各自使用隔离项目和服务。

- `npm run typecheck`、TypeScript 编译与 Vite 构建通过；全量 Node 测试 100／100 通过。[Node 日志](../../.local/D031/npm-test-r1fix.log)
- `loop-main-experience.mjs` 在 Edge 157.0.4341.60、Chrome 157.0.8103.80、Firefox 159.0 各通过 12 组，覆盖两条分支、相同源码位置保持、键盘／窄窗开合、源码选字复制与横滚、390 CSS px 布局、English、减少动态及仿真触摸；另覆盖 R1 的桌面固定后直接缩窗、长文底部直接点节点和三图工具状态隔离。[Edge](../../.local/D031/main-edge-BK7qAl/report.json) · [Chrome](../../.local/D031/main-chrome-L4Vpih/report.json) · [Firefox](../../.local/D031/main-firefox-hwKKzx/report.json)
- `loop-reader.mjs` 在修复后 Edge 通过 8 组旧行为回归；Chrome／Firefox 的 8 组记录来自 R1 前构建，受影响交互由上述修复后三浏览器 12 组主路径复验。Chrome 旧脚本补跑在隔离样例创建阶段遇到 EPERM，未进入页面，不计为通过或产品断言失败。[修复后 Edge](../../.local/D016/browser-edge-8xiwJx/report.json) · [此前 Chrome](../../.local/D016/browser-chrome-TKnjnq/report.json) · [此前 Firefox](../../.local/D016/browser-firefox-aBK5ii/report.json)
- `loop-canvas-interactions.mjs`、`dependency-canvas-selection.mjs`、`dependency-canvas-tools.mjs` 和 `reader-history.mjs` 在修复后 Edge 分别通过 4、6、4、13 组，覆盖抓手、Ctrl、框选、分组、键盘顺序、小地图、两图独立状态、历史恢复及个人资料保护。[闭环画布](../../.local/D031/canvas-edge-kvQ9xI/report.json) · [依赖图选择](../../.local/D026/browser-edge-ZAX2Cf/report.json) · [工具](../../.local/D027/tools-edge-zQMI0k/report.json) · [历史](../../.local/D028/history-edge-0rGDiD/report.json)
- 候选实图与连续帧记录零资料写入、零页面错误；悬停位移读数为 `0、0、-2、-2、0` CSS px，正常桌面与窄窗源码图已人工查看。R1 修复后 Impeccable `detect --json` 仍返回空数组。[实图报告](../../.local/D031/candidate-visual/report.json)

作者体验、实体触屏和屏幕阅读器实读不在上述自动检查范围内，仍待验收。

## D032 目录与画布

构建后运行 `node tests/browser/loop-catalog.mjs`。以 1440 × 900 打开依赖图和未选、已选闭环，核满幅四边。订单校验步平移缩放、固定源码并滚动右栏，在目录滑动期间记录节点、小地图、阅读位置、写请求和焦点。390 px 选图再读步骤。切换路径图和订单，再离开后退。空列表、失败重试和坏条目在隔离项目验证。

脚本把共用试读项目复制到新的 `.local/D032/catalog-*/project` 后启动。可用 `AFTERTASTE_TRIAL_PROJECT` 指定同一试读的固定副本，`AFTERTASTE_BUILD` 指向包含 CLI 和 web 的固定构建。目录清空、恢复及故障注入只发生在本次副本和浏览器中。输出含全窗 PNG 和逐帧屏幕坐标的 `report.json`。

## D033 收栏阅读与分组

1. 在共用试读副本打开订单，校验步固定源码并滚动，收起再展开核原位。再次收起，点「通向」的失败步，展开读集合未变；实点「来自」、推荐上一步与入口。
2. 比对平移缩放后收展前、中、后的节点和小地图，检查目录、图例、长名、多出口、键盘及 390 px 点按。
3. 框选命名、拖动并保存。用「⋯」取消、改名、调整成员，再解散并重开。核坐标、其他组、视野、连线及失败重试，按任务单归档证据。

## D034 满幅与步骤阅读

在冻结的共用项目副本运行 `node tests/browser/loop-reading-panel.mjs`。1440 × 900 打开订单、点校验步，靠近把手、Enter 开栏、空格收栏。逐帧比较绘图区、视野、节点、小地图与底部关系条。点面板边界两侧，检查选择及布局请求。按每条真实出口读通过后的建单、追加，以及提前退出；在失败步比较「来自」和推荐上一步。390 px 点按与中英文目标全名、长文底部键盘导航、同一步滚动及固定源码分别复验。报告及截图归 `.local/D034/`。作者用概览中的文本「4」独立回答哪一步首次改变集合。

## D042 · 依赖图与闭环往返

运行 `node tests/browser/loop-reading-panel.mjs`。选中校验步，点击底部展开、沿两个出口换步，再回原依赖图。多出口样例查第三个理由与目标。

## D043 订单试读

打开 order-quantity 的 resume 步，选择「建立对象这一步还没有改变集合」，复制后核 JSON，再加入笔记。从浮层及工作台重开引文。按 [D043 任务](../../docs/work/2026/11/D043-reading-qa-and-revision/task.md) 分别只问、同意补例和明确改写；对比文件与闭环 current、个人资料。

## D049 · 步骤连线和密集分支

按[共用双图检查](../007-dependency-canvas/quickstart.md#d049--双图遮线与重排)在输入样例闭环中查看入口到汇总的直达线，确认重排后对照最左库列和三个并列样例子列。

## D053 · 两图试读

在仓库根运行 `npm run build`，再执行 `node tests/browser/switch-legends.mjs`。脚本以隔离的固定源码项目验证两图。此分册核对的场景为从 check 展开两步，定位、返回、收起，再从 reject 深链读固定源码。

## D060

构建后用 `node tests/browser/loop-cards.mjs` 在隔离合成答卷项目走 [SC-017](spec.md#measurable-outcomes)。从入口捡卡、拖给规范化、先取消再确认，比较 `"95"`、`95`、被剔除的 `debug`。继续出示保留、只收卡、重领、关开、切图、刷新，查看固定源码和实图报告。

## D065 · 无卡教程

构建后依次运行 `node --test tests/unit/loop-tutorial.test.mjs`、`node --test tests/integration/loop-tutorial.test.mjs`、`node tests/browser/loop-tutorial.mjs`。桌面回归使用 Edge，输出到新的 `.local/D065/edge-*/`。

在库存试读图先选拒绝示例，开始教程，揭晓后退回预测。打开源码、打断换步、退出并移动节点，刷新核实际布局。再按住小地图用键盘退出，或拖着拒绝节点退回预测后松手。核镜头、工具可用状态及布局文件。从末步打开固定源码，退回预测检查旧答案已收起。另以延迟布局响应检查请求快照与实际文件，按任务回执重开桌面候选。

## D066 · 四步答卷接力

构建后串行运行教程单元及 HTTP 检查和 `node tests/browser/loop-tutorial-trades.mjs`。需保留桌面入口时，在同一构建运行 `node tests/fixtures/loop-tutorial-trades.mjs`，双击它输出的 `reopen.cmd`。打开答卷教程，领卡后将原始答卷拖到规范化节点，留着对照窗按下一步。核验成绩时手动确认便退出，核对成绩与回执。再走完全程，逐步核 SC-021；中断、快进、库存换轮及隔离核 SC-022。

## D067 · 对照两段常速播放

从 [D067 回执](../../docs/work/2026/11/D067-loop-tutorial-motion/handoff.md) 打开库存或答卷。库存第 2 步停在预测，点下一步观察分支、箭头和讲解出现的次序。立即回退应恢复预测。再到第 5、6 步比较两轮路线。答卷第 2 步拖原始答卷到规范化节点，读完左右卡面，点底栏「下一步」接演。第 3 步手动确认，看成绩卡及回执。第 4 步确认时看调试记录的去向。

构建后依次运行 `node tests/browser/loop-tutorial.mjs` 和 `node tests/browser/loop-tutorial-trades.mjs`。可将 `AFTERTASTE_TUTORIAL_RUNS` 指向新的本机采集目录。后者还检查揭晓中回退及两次起飞之间退出后的实际持牌。

按[作者试读调整](../../docs/work/2026/11/D067-loop-tutorial-motion/amendments.md)，在库存第一步点入口节点，检查下方关系条与教程导航能分别操作。检查播放中的绳子回到画布上缘，导航标题跟随浮卡揭晓。答卷第二步确认后观察两张所得依次飞回各自挂点，落稳后再切步。

## D069 · 旁白与节点原文

按 [SC-023](spec.md#measurable-outcomes) 试读原版 Marked 七步稿、第 4、6 步自动预览的无卡库存稿及 D067 含卡稿。先在 1440 × 900 看预览出现前后的旁白，再以 960 × 780 打开源码、拖动、缩放和回退。复核跨节点时「对照源码」标注的归属，Esc 后等待、移开再进及重新入步的三种结果。

观察旁白步号左侧的小声波。标准动效下三根短线交错起伏，系统设置为减少动态时静止。

构建后串行运行 `node tests/browser/loop-tutorial.mjs`、`node tests/browser/loop-step-preview.mjs` 和 `node tests/browser/loop-tutorial-trades.mjs`。固定构建、重开脚本、录像和几何证据见 [D069 回执](../../docs/work/2026/11/D069-loop-tutorial-callout/handoff.md)。

## D070 · Marked 并排对读

按 [D068 盲测说明](../../experiments/D068-loop-tutorial-authoring/README.md) 准备固定 Marked 试读。把项目路径设为 `AFTERTASTE_MARKED_PROJECT`，用 Node 24 构建后，从本仓库执行 `node tests/browser/loop-node-source.mjs`。脚本复制该样例，在两种桌面宽度核 SC-024。另串行运行直接行段、附注、教程、选文历史回归，覆盖样例中的同文件步骤、右栏、预测与揭晓以及选文操作。

D072 沿用同一用例。保持词法器窗口的初始位置，滚动列数判断窗口至第 496 行，把它拖过右边缘。拖动空白处让两窗完全离屏，再原路返回，检查摆放、滚动和各自引线。回归在 `.local/D072/` 保留平移前、完全离屏及返回画面和坐标。

## D075 · 同屏缩放与讲解摆放

打开 [D075 试读回执](../../docs/work/2026/12/D075-loop-attached-panels/handoff.md) 的库存样例，从教程第 3 步「把比较结果带回下单函数」起读。展开库存规则的节点说明，保留显式预览，点讲解的「对照源码」。把讲解拖去左边并跨过焦点。空白处用滚轮缩到约一半，再放回原倍率。比较框、正文、偏移、尾尖与两端引线，平移到裁切边缘后返回。换第 2、3、4、5 步，看同焦点换文、不同焦点的位置及返回。退出重开后仍找回本页已摆过的讲解；刷新复位。底栏随时可用，长文滚轮只滚正文。

构建后用 `node --test tests/unit/attached-panels.test.mjs` 检查各档比例、非 1 倍首开及拖放与两端。源码窗、预览、注释和教程的浏览器用例保留实际命中与文字尺寸检查，本批只做语法与静态核查。
