# CLI Contract · 生成与读回闭环

沿用[固定取源参数](../../002-fixed-source/contracts/cli.md)和单 JSON 输出。项目路径为绝对路径，空 `--prefix` 用 Node argv 数组传递。

## create-loop

```text
create-loop --project <absolute> --repository <absolute> --prefix <project-prefix> --commit <full-oid> --id <loop-id> --input <json-file>
```

文件为 UTF-8 JSON。根字段 `format:"aftertaste-loop-input/v1"`、`title`、`goal`、`explanation`、`nodes`、`entry`、`edges`、`reading_order` 必填。节点、边和顺序见[数据模型](../data-model.md)。可选 `legends` 可混列库选择与本图开关。库选择写作 `{id,paths:[sourcePath,...]}`，逐库明确本路线使用的文件。节点可附 `library_uses: [{id,reason,label?,color?}]`；解析输入和读回均检查库与本步路径，JSON 与 Markdown 均保留本步用法与步骤连线各自的理由和标注。格式字段、正文与行号由各自的输入方或程序填充。未知字段、重复项和悬空引用拒绝。

程序检查完整固定映射及提交，按[步骤来源](../data-model.md#step-source)逐个处理 `nodes[i]`。给 `lines` 时直接读该提交的文件检验起止行。给 `block_id` 时文档须通过原文档机械校验、与固定提交一致、被选块有正文。选用了库图例才查询同版依赖图，验证库和用法。无图例或仅用本图开关时可直接创建。整图校验后才发布，成功返回 `{ok:true,result:{id,path,source_commit,mechanicallyValid:true,teachingQuality:"unchecked"}}`。

## read-loop

```text
read-loop --project <absolute> --id <loop-id> [--format json|markdown]
```

默认 JSON。结果含 `loop` 完整成品及 `sources`（每节点一条，含 `node_id`，状态 `available`、`unavailable` 或 `not-applicable`）。可用条目含相应行的 `lines` 文本数组，仅供当次内存消费。不可用条目含 `error` 以及节点、提交、文件和范围；只有块来源另带文档和块号。JSON 返回 `{ok:true,result}` 表示成品可读；检查 `result.sourceCheck` 和 `result.mechanicallyValid` 判断取源是否完整。任一范围不可用时 `sourceCheck:"unavailable"`、`mechanicallyValid:false`。成功读到结构并输出成果时退出 0，包括固定源码部分不可用的情况。

Markdown 模式输出目标、串讲、顺序、来源定位、路线连线、提示和所用图例。有块来源时列出实际保存的原块讲解；全图直接引用时省略该节。若源码不可用，文内标出具体位置和诊断。输出只含讲解与引用，可作为可读试讲材料。

## 错误及保护

- 错误 JSON 走 stderr。调用参数、ID 或路线输入无效退出 2。其余未能完成操作退出 1。
- 来源二选一、行号形状等输入错误指出节点字段。固定 Git 路径或实际范围无效时，返回真实失败原因和相应步骤、提交、文件、请求行段。诊断中只列实际存在的来源身份，不带源码正文。
- `LOOP_INPUT_INVALID`、`LOOP_INPUT_READ_FAILED` 定位输入失败字段或文件。 `LOOP_BLOCK_INVALID`、`LOOP_LEGEND_INVALID` 定位欠缺的引用。直接 Git 或依赖图失败保留原诊断。
- `LOOP_EXISTS` 表示 ID 已被占用。 `LOOP_NOT_FOUND` 表示未找到成品。 `LOOP_INVALID` 表示成品结构不合法。
- `LOOP_PATH_UNSAFE` 拒绝不安全的资料入口，`LOOP_READ_FAILED` 和 `LOOP_WRITE_FAILED` 给出失败类别与位置。失败的同名创建保留旧成果；未发布的创建可用原 ID 重试。

D043 的 revise-step 以固定提交、原文件 SHA-256、闭环 ID、步骤 ID 和字段为条件，stdin 仅为该字段的新讲解。成品与固定源码校验后同目录安全替换，重新读回核对。范围取源失败时，诊断指出实际失败的步骤、提交、文件和行段。具体调用见[修订命令](../../../skills/aftertaste-reader/references/tools.md#revise-current)。

create-loop 的 nodes[i].annotation 接受可选非空 Markdown 字符串。read-loop 在 JSON 中原样返回，在 Markdown 中于该步列出「节点说明」。缺字段的 v1 成品仍可读。

## D053 · 为闭环自拟一个问句

开关包含 id、type=switch、question、nodes（步骤 id）、edges（{from,to} 对）。至少一个目标，库选择沿用 id、paths。

## D054

见[本批数据模型](../data-model.md#d054)。从安装包制作并用 JSON、Markdown 读回顺序和前提。无示例仍可读，失效步骤、跳边或逆向引用指出输入位置，失败不发布。

## D060 · 卡片制作和读回

- `write-loop-cards --project <绝对路径> --id <闭环ID> --input <UTF-8 JSON 绝对路径>` 校验并整批保存 [卡片文件](../data-model.md#card-authoring)。已有闭环才可使用；同 ID 追加或修订卡片时仍提交全批。
- `read-loop-cards --project <绝对路径> --id <闭环ID>` 读回。两条命令成功均返回 `result`，含 `id`、`path`、`source_commit` 与 `cards`。无卡时 `cards: null`，继续用 `read-loop` 查步骤和固定源码。
- 草稿错误返回 `LOOP_CARDS_INPUT_INVALID`，成品错误返回 `LOOP_CARDS_INVALID`，上下文含路径、字段、原因。写入使用资料路径 `staging: "file"`，失败保留当前成果。

## D068 · 教程制作和读回

```text
write-loop-tutorial --project <绝对路径> --id <闭环ID> --input <仓外草稿绝对路径>
read-loop-tutorial --project <绝对路径> --id <闭环ID>
```

草稿为完整 UTF-8 [教程 JSON](tutorial.md)。已有闭环才可制作。工具按当前图、可见边和需要时的同图卡包校验全稿。使用 `staging: "file"` 先检查 Git 可见性。成功创建或整份替换 `current/tutorial.json`，两条命令返回 `{ok:true,result:{id,path,source_commit,tutorial}}`。有教程时 `tutorial` 是可再次提交的原稿对象，保留省略项；未制作时读命令返回 `tutorial: null`。读命令只读。

坏 JSON 或无效教程报告 `LOOP_TUTORIAL_INVALID`，包含文件、步骤字段、相关 ID 和原因。提交坏稿退出 2，读到无效成品退出 1。坏输入编码或读取失败沿用 `LOOP_INPUT_READ_FAILED`；路径与替换失败沿用附属资料的安全诊断。用卡教程遇到无效的同图卡包时返回卡包的诊断。失败保全旧文件。整批读回后使用现有画布起读入口并点「开始教程」。
