# Implementation Plan · 跨文件闭环讲解

**Branch** `codex/feat-loop-authoring` | **Date** 2026-11-18 | **Spec** [spec.md](spec.md)

**Input** [D015](../../docs/work/2026/11/D015-loop-authoring/task.md) 的 C01–C04。

## Summary

**D071 增量** 随包 Skill 从新闭环请求确认当次深度。两档的制作与追问规则集中在 `references/loops.md`，项目讲法、教程新建入口和读者说明接入同一流程。仍用现有图、源码引用、卡包、教程和读回命令，深度仅作为会话输入。

**D068 增量** 让讲解 AI 从同包指南和正式命令制作、补做、修订与重读教程。写入前用播放器的推导函数验证全稿，成功时安全发布原稿，读回时重新验证并保留省略项。[协议](contracts/tutorial.md) · [快验](quickstart.md#tutorial-format-trial)

创建与读取沿用两类图共用的选填字段校验。步骤边、逐步库用法与所选文件用法快照分别读写。

**D050 增量** 选线和项目讲法都明确后才新建闭环，Skill 沿 [005 偏好模型](../005-generation-skill/data-model.md#讲解偏好)维护当前讲法。`loops.md` 用既有串讲、步骤正文和连线回答路线问题，讲法调节术语、例子与详略。原成果读回路径照常使用。

**D046 增量** 步骤可附 library_uses。制作输入和已存成品复用同一节点解析，检查步骤的库 ID 和本步文件在选定范围内，沿原成品冻结与读回流程传递。

Skill 引导选定固定源码能支持的路线。CLI 校验并一次发布闭环 current，随后独立从磁盘读回讲解，按原 Git 引用读取对应源码。

**D064 增量** 按[步骤来源](data-model.md#step-source)在现有创建入口分流。行段走固定取源和物理行数校验；块沿用同版文档校验。共同解析步骤身份、正文与图关系，区分草稿允许提交的字段和成品应有的字段。读取、阅读稿和步骤面板仅在有原块时展示其内容。步骤修订仍按闭环与步骤身份写回。

在输入和成品共用的节点解析中检查可选 annotation 字符串，沿已校验步骤保存。JSON 与 Markdown 读回都按步骤呈现；取源沿用该步骤的固定引用。

## Technical Context

**Language/Version** TypeScript 5.9、Node.js 24、Git 2.45+

**Primary Dependencies** 现有固定取源、文档块和依赖图模块，新增依赖为零

**Storage** 目标项目 `docs/aftertaste/loops/<loop-id>/current/` 放闭环图和可选的卡片及教程文件。两种附属资料整批校验后用同目录暂存与安全替换发布。

**Testing** Node test runner、隔离的真实 Git 项目、真实 CLI、产品 Skill 订单试讲

**Target Platform** Windows 主验，沿现有 Node/Git 平台边界

**Project Type** AI Skill 与本地 CLI

**Performance Goals** 每个参与文件在一次生成或读回中只取对应固定源码一次，图例使用一次图快照

**Constraints** 源码只引用，路线与讲法由 Skill 确认，教学偏好写入归 Skill 并遵循 005 的保护边界

**Scale/Scope** 一条从读者的问题追到结果的跨文件路线，含主线、分支、汇合及可选图例

## Constitution Check

| 原则 | 研究前与设计后核对 |
| --- | --- |
| I · 授权 | [规格](spec.md)映射 C01–C04、U101 和 A19 current，业务范围一致。 |
| II · 资料归属 | [数据模型](data-model.md)只存源码引用，暂存发布保护旧成果，分项 Git 诊断保留讲解。 |
| III · 共用规则 | [协议](contracts/cli.md)组装既有文档、固定取源和图例校验，分层职责明确。 |
| IV · 验证 | [快速验证](quickstart.md)包含换会话、失败及试讲，独审绑定候选，作者判断讲解效果。 |
| V · 文档 | 使用已安装 Spec Kit 模板，技术决策与执行证据各归对应材料。 |

D050 前后检查沿原条件，新增的共同项目讲法和写入时点由任务批准。已存闭环结构与固定源码仍由原 CLI 核验，两条新生成入口共用 005 偏好模型。独审绑定真实首次、换会话和读回证据。

**D068 研究前与设计后复核** I 对应已批准的用户故事 8 与 U101。II 教程只存本图引用、文案及入口状态，安全替换限制在教程文件。III 正式命令复用现有播放器推导与卡片解析，继续使用原画布。IV 在安装包中复跑成功、失败和修订路径，由新讲解 AI 盲测，独审绑定候选。V 在原 008 的已解析模板结构内增量维护需求、方案及任务。无需增加复杂度例外。

**D071 研究前与设计后复核** I 对应用户故事 9 及 D071 的两档授权。II 继续从原 Git 提交取源，当次深度不进入持久资料。III 复用 CLI、图与附属材料契约，不增加程序状态。IV 分别核打包入口、独立首稿、画布取源与教学差异，再交独审及作者对读。V 保留 008 规格、计划及任务模板结构。无新增复杂度例外。

## Project Structure

### Documentation (this feature)

```text
specs/008-loop-authoring/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/cli.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/loops.ts
src/core/dependency-graph.ts
src/core/document-blocks.ts
src/core/loop-tutorial.ts
src/application/loops.ts
src/adapters/loop-store.ts
src/cli/main.ts
skills/aftertaste-reader/references/loops.md
skills/aftertaste-reader/references/tutorial.md
tests/fixtures/loop-authoring.mjs
tests/integration/loops.test.mjs
tests/integration/loop-tutorial.test.mjs
```

**Structure Decision** 纯规则管结构及引用关系，用例负责校验与取源，适配器管目录和发布。CLI 提供 JSON 及无需持久源码的 Markdown 读回。

## D053 · 为闭环自拟一个问句

在 `src/core/loops.ts` 接入现有读写流程。开关包含 id、type=switch、question、nodes（步骤 id）、edges（{from,to} 对）。至少一个目标，库选择沿用 id、paths。 复用原固定源码、布局修订和候选验证机制。

## D054

在现有 readRoute 中复用已核实的步骤和出边表检查输入与成品；保存保留列表顺序，Markdown 按该顺序读回。整图 reading_order 保持独立。

## D060 · 卡片制作与修订

解析器在核心层核卡、交易与教学节点引用。应用层读取该图、解释卡片诊断并绑定实际固定提交；存储沿项目资料路径保护与文件暂存惯例。CLI 制作和读回、阅读器投影复用验证。先以合成 Git 项目走完 [quickstart](quickstart.md)，再接 [009 阅读](../009-loop-reader/plan.md)。沿用宪法五项检查，写入仅限卡片资料，源码仍取引用，无新增依赖。

## D068 · 教程制作与修订

CLI 组装现有闭环用例与文件适配器。用例先取得合法闭环，稿件明确使用卡时才解析该图卡包，复用 `resolveTutorial` 检查每步。将验证过的 v1 原稿作为单文件替换输入，读取时返回原稿和实际固定提交。路径、暂存、目标原字节校验与发布复用卡片机制。失败时自由读图继续使用现有降级路径。安装包按需加载制作指南和命令范例。完整路径及反例见 [快验](quickstart.md#tutorial-format-trial)。
