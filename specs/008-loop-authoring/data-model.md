# Data Model · 闭环 current

alpha.2 的闭环成品为目标项目的 `docs/aftertaste/loops/<loop-id>/current/loop.json`，UTF-8，版本 `aftertaste-loop/v1`。循环 ID 为 1–64 个小写字母、数字和单连字符组成的分段名称，拒绝 Windows 设备名。项目内只创建新 ID。

| 成品字段 | 值和规则 |
| --- | --- |
| `format`、`id` | 版本及路径对应的闭环 ID。 |
| `source_commit`、`project_prefix` | 完整 Git 提交和仓库内的项目相对前缀，根项目为空。源码位置由它们和节点的项目相对路径组成。 |
| `title`、`goal`、`explanation` | 闭环标题、目标与独立串讲 Markdown。 |
| `nodes` | 每节点含 `id`、`path`、`block_id`、`title`、`explanation`、可选 `hint` 和节点说明 `annotation`。程序补充 `block_explanation` 及对照块的 `lines:{start,end}`。纯讲解块无范围。不同节点可引用同一个块，用于不同教学步骤。 |
| `entry`、`edges` | 入口节点 ID 与边列表。边含 `from`、`to`、`reason`，可选 `label`、`color` 遵循[共用标注规则](../004-dependency-graph/data-model.md#dependencygraph)，支持分支、汇合及环。各节点从入口可达。 |
| `reading_order` | 每个节点 ID 恰好出现一次，允许独立于边方向安排读法。 |
| `legends` | 本路线的开关定义及实际采用的库图例快照。库快照沿用 [图例结构](../004-dependency-graph/contracts/cli.md#库图例)，用法为本路线明确使用的参与文件。 |

步骤可含`annotation?: string`；存在时须为非空白、合法 Unicode 的 Markdown，保留原文。身份为闭环 ID 与步骤 ID。

节点可附 `library_uses: [{id,reason,label?,color?}]`。每步每库唯一，ID 需已选且包含本步文件用法，reason 说明本步作用。缺省表示没有确定的步骤关联。

两种 JSON 的教学字段均为非空文本。节点至少来自两个项目相对源码文件。节点 ID、起止节点和图例引用在各自命名空间内校验。源码范围来自有效文件文档，1 起始且含末行。创建输入不能提交替代范围、已存块正文或图例正文。

校验完毕后暂存并发布整目录。正式 ID 下无成品时读回失败；无法读某条固定源码时成品依旧可读，运行时为每个节点返回自己的状态与具体诊断。一次生成始终以实际读到并校验的各文档与图例为依据。

## 同提交的步骤定位及修订

剪贴板标识为 `aftertaste-loop-step/v1`。JSON 的 `loop_id`、`step_id` 和 `source_commit` 取自保存的成品；选文时增加 `field`（explanation 或 hint）与原样 `selection`。整步省略这两项。两个步骤可共享来源块。修订从磁盘最新成品核对原版本，只替换指定节点字段，验证固定来源后安全替换。运行时 sources 不进入成品。

## D053 · 为闭环自拟一个问句

开关包含 id、type=switch、question、nodes（步骤 id）、edges（{from,to} 对）。至少一个目标，库选择沿用 id、paths。

## D054

输入与成品可省略 `examples`，或提供数组。每项为 `{name, scenario, steps}`，名称非空且在列表中唯一；scenario 是非空情景文本，含辨认输入和必要前提；steps 是至少一个本图 ID 的有序数组，可重复。每次转移必须命中同向教学边。CLI 错误含 inputPath、带下标字段与原因。

<a id="card-authoring"></a>

## alpha.3 · 卡片制作与交易（D060）

2026-11-26，作者在本轮卡片设计讨论中确认「那就按你说的定义」。一条用卡的闭环在 `current/loop.json` 旁保存一份 `cards.json`，继承本闭环的步骤及固定源码依据。普通闭环可以没有卡片文件。读者可读取和复制卡面，讲解 AI 负责编写和修订。

### 同一份草稿中的两种内容

AI 用 Markdown 编写每张卡的正文，可以包含带语言标记的 JSON 和教学代码块。它另外按字段填写卡的身份、起始手牌、节点及交易的输入输出。工具从这些显式字段生成规则，原样保存 Markdown 字符串和换行。页面读取后渲染正文并按代码块语言高亮。真实项目源码沿用固定提交引用。

| 成品字段 | 含义 |
| --- | --- |
| `format` | 卡片文件的格式版本。 |
| `cards` | 每张卡有本图稳定 ID、卡名、类别、颜色和 Markdown 正文，可选一条悬停预览短句。颜色可用主题、绿、红、黄。 |
| `initial_cards` | 起始手牌的卡 ID 列表。 |
| `trades` | 本图交易的唯一清单。每笔有稳定 ID、已有教学节点的 ID、输入及用法、输出卡 ID 列表。 |

### 一次交易怎样解释

输入为空表示读者点节点出卡。有输入时写明出示后保留（`show`）或交出后消耗（`consume`）。一次确认产生列出的所有输出卡，只收卡时输出为空，AI 另写一句去向供确认窗展示。读者先看确认内容，成交后才发生收发。只发卡时可以先产生待拾卡，拾取后才进入手牌。

例如，在「上次收藏成功、关系仍存在」的推演中，AI 写一张「重复收藏请求」，在正文交代前提。它另行给出下面这条交易草稿。工具按已有节点 `lookup` 和卡 ID 检查本笔交易，页面可据此显示原请求保留，同时获得「已查到收藏关系」。

```json
{
  "id": "lookup-existing",
  "node": "lookup",
  "input": { "card": "repeat-request", "use": "show" },
  "outputs": ["existing-relation"]
}
```

同一张卡可在不同节点有不同用途。同一节点接到同一卡 ID 的一次拖放只匹配一笔交易。「查到」与「未查到」若会引发不同结果，各自用稳定 ID 表达。卡名、正文和颜色可随讲解修订。界面由交易清单推得可接收的节点和确认前后的卡。

草稿和成品共用 `aftertaste-loop-cards/v1`。卡面字段为 `id`、`name`、`category`、`color`、`body` 与可选的单行 `preview`。起始手牌和每笔输出内卡 ID 唯一；卡 ID、规则 ID 沿用节点 ID 语法，各自独立。规则总是显式提供 `input`，只发卡填 `null`，且至少输出一张。只收卡使用 `consume` 且填写非空 `destination`。配色值为 `theme`、`green`、`red`、`yellow`。

### 制作、检查与修订

AI 核对固定源码后，一次提交可互相引用的卡片和交易草稿。工具检查格式版本、必填字段、颜色和用法，核对重复 ID、起始手牌、节点、输入输出引用及拖放歧义。出错时指出规则和字段，保留上一份可读成果。整批通过才保存。给已有闭环补卡、按 ID 修订某张卡的正文也沿用同一套检查。最后 AI 读回实际成品，从起手手牌走一遍，核对条件和结果是否符合固定源码。

`cards.json` 保存讲解 AI 制作的资料。读者的手牌、待拾卡、成交状态与手摆挂点只在当前页面的本闭环有效。关开工具接续，刷新从 `initial_cards` 和默认挂点重演。只发卡时先落地待拾，交易产物自动挂绳；其余取卡、回位与对照行为见 [009 卡片阅读](../009-loop-reader/spec.md#loop-card-exchange)。
