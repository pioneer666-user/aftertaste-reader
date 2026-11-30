# Quickstart · 生成和重读一条订单闭环

准备 Node.js 24、Git 2.45+ 和仓库锁定依赖。从开发仓库运行：

```powershell
npm run build
node --test --test-concurrency=1 tests/integration/loops.test.mjs
```

测试在 `.local/D015/` 的隔离目录创建样例，调用真实 CLI。检查读者提出数量校验问题后可从服务跟到规则并回到服务，合法与非法两种结果都能说明。机器检查结构和固化行为，作者试读判断因果是否讲清。

需生成一份可打开的试读：

```powershell
$trial = Join-Path (Get-Location).Path ('.local/D015/trial-' + [guid]::NewGuid())
node tests/fixtures/loop-authoring.mjs $trial
```

生成目录下的 `order-quantity.md` 可以直接阅读，CLI 保存的成品位于同一目录下 `project/docs/aftertaste/loops/order-quantity/current/loop.json`。生成选线对照 [D015 试讲过程](../../docs/work/2026/11/D015-loop-authoring/sample/session.md)。

按 [CLI 协议](contracts/cli.md)在新进程读同一闭环。集成用例覆盖原讲解与图例改写及 HEAD 前进、原提交引用暂不可用、失效块与悬空边、重复 ID 和一次中断后的重试。Markdown 试读仅落盘解释与源码定位。

已有路线但首次未选讲法的真实会话，按 [D050 行为用例](../../tests/skills/generation.md#项目讲法)独立验证。另以无讲法的会话直接重读已保存闭环。

## D064 · 从只有源码的项目起步

1. 在新的双文件 Git 样例里先提交一条有明确分支的业务路线。确认项目中没有逐文件讲解或依赖图。向讲解 AI 提出一个能由这条路线回答的问题，沿已有流程确定路线、讲法和本次资料的 Git 可见性。
2. 用正式工具固定该提交，依据实际调用和结果制作[直接引用节点](data-model.md#step-source)。创建后用 JSON 和 Markdown 读回，核对步骤正文、方向及各自的行段。检查磁盘上的闭环只保存引用，项目里没有新增逐文件讲解或依赖图。
3. 从交付的起读步骤打开画布，读到分支，点开源码对照。让 HEAD 前进并在工作区修改同一段，再重开阅读器，从目录进入这张图，比对显示的仍是原提交所选行段。
4. 在另一个用例中，只为一处生成有效文件讲解，另一处继续直接引用。逐步核原块折叠项、真实行号及同提交的步骤修订。对范围越界的草稿检查失败定位，修正后用同一 ID 重新创建。

构建后可串行重跑固定样例和 Edge 页面检查。脚本为各场景新建隔离项目，将结果留在 `.local/D064/`。核对已生成的试读副本时，可把 `AFTERTASTE_TRIAL_PROJECT` 设为其绝对项目路径。

```powershell
node --test --test-concurrency=1 tests/integration/loop-source-ranges.test.mjs
node tests/browser/loop-source-ranges.mjs
```

## D053 · 两图试读

在仓库根运行 `npm run build`，再执行 `node tests/browser/switch-legends.mjs`。脚本以隔离的固定源码项目验证两图。此分册核对的场景为读回 quantity-outcomes 的问句、两个步骤及固定源码。

## D054 · 生成示例并试读

在仓库构建后，从新建的空运行目录生成订单项目。若验证已安装的包，先将进程变量 `AFTERTASTE_BUILD` 指向安装包的 `dist`。执行 `node tests/fixtures/loop-examples.mjs <运行目录>/project`，经 CLI 制作两例并核对两种读回。再用 `node tests/browser/loop-examples.mjs` 串行验证双图；`AFTERTASTE_TRIAL_PROJECT` 可指向刚创建的项目，浏览器检查使用其独立副本。

## D060

从 [闭环卡片指南](../../skills/aftertaste-reader/references/loops.md#制作闭环卡片) 使用正式命令制作和读回。在同图将卡面文字改一处再写入；依次提交坏节点、坏卡 ID、重复 ID、同节点同输入的第二笔交易，检查各字段及修订成品保持完整。用 `node --test tests/integration/loop-cards.test.mjs` 重走合成案例。

<a id="tutorial-format-trial"></a>

## 从安装包制作、修订及试读教程

1. 在 Node.js 24 下运行 `npm pack`，在隔离目录安装产出的包。从实际安装位置读取 Skill。按 [D064](#d064--从只有源码的项目起步) 制作同图闭环或用已有图。先检查 Git 可见性，草稿放目标仓外。
2. 按[教程命令](contracts/cli.md#d068--教程制作和读回)分别制作无卡教程和使用同图交易的教程。随后读回原稿，只改一处讲法，从相同入口重开。核对原 ID、其他步骤、图、卡包和个人布局。
3. 在同一份有效教程上分别提交坏 ID、不存在或收起的有向边、入口缺少指定输入卡的稿件。核对错误字段及旧稿字节，重开并播放旧稿。修正后用同一命令成功保存。串行运行 `node --test tests/integration/loop-tutorial.test.mjs`，播放可复跑 [009 试读](../009-loop-reader/quickstart.md)。

在开发仓库运行 `npm run build` 后，可另用只读设计工具查看每步推导的状态。

```text
node scripts/check-tutorial-design.mjs
node scripts/check-tutorial-design.mjs <tutorial.json> <已保存的loop.json> [cards.json]
```

不带参数时，工具读[六步教程](examples/stock-tutorial/tutorial.json)，在内存给 [D064 库存图](../../tests/fixtures/loop-source-ranges.mjs) 加上[两个分支开关](examples/stock-tutorial/switches.json)，并用[配套卡包](examples/stock-tutorial/cards.json)查交易。原 D064 试读项目无需改动。自定义输入的闭环须是合法成品；卡包只在教程用卡时必需。

| 步骤 | 镜头 | 展开 | 入口手牌 | 当前强调 |
| --- | --- | --- | --- | --- |
| 1 起点 | start | 无 | request-three | 无 |
| 2 预测 | decision | 无 | request-three | start → decision |
| 3 揭晓 | decision | 拒绝 | request-three | decision → reject，焦点浮卡解释本轮数量 |
| 4 拒绝 | reject | 拒绝 | request-three | decision → reject，提示拒绝交易 |
| 5 换输入 | decision | 拒绝 | request-two | 无，之前讲过的拒绝线降亮 |
| 6 成功 | reserve | 拒绝、通过 | request-two | start → decision → reserve，提示预留交易 |

**三组反例可在副本上试。** 把第 5 步写成高亮 `reject → decision`，应报不存在的有向边；把第 3 步的 `open_switches` 改成空数组，应报拒绝边不可见；把第 4 步的 `hand` 设为只有 `request-two`，应报交易所需的 `request-three` 缺失。改成只在某一步聚焦 `{"legend":"show-reject"}`，镜头引用应可通过。

第 4 步点「下一步」，读者会先看到拒绝回执到手，随后第 5 步用新的请求卡开第二轮。已经亲手换到回执时直接换轮。向后回到第 4 步只恢复入口；当场退出则保留实际手牌。

**供独立讲解 AI 试写。** 给一个全新会话候选安装包、陌生项目的固定提交和具体读者问题。沿正常流程明确讲法和写入许可，由它自行选行、制图、读回、编排并交付。保留首稿和所需帮助。桌面重开试读，走过预测与揭晓（如有），打开决定性行段。指出可删的停顿或交易并实改，若都值得保留则逐项说明理由。分别记录机械结果和教学判断。

## D071 · 同题两档试读

准备同一安装包和两个同提交的隔离 Git 项目，用相同项目讲法和写入许可。向两个新会话各给同一问题和一项深度，依次完成。用 `read-loop` 核源码与成品，打开两图的正式起读位置并对照决定性源码。按 [SC-017、SC-018](spec.md#measurable-outcomes)核实际内容与选择边界。首稿、输入与重建入口见 [D071 实验](../../experiments/D071-loop-depth/README.md)。
