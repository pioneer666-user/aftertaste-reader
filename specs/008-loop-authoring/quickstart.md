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
