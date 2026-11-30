# 调用回味工具

首次调用前读取本页。运行需要 Node.js 24 LTS 与本地 Git 2.45+。

## 定位与参数传递

从实际读取到的 `SKILL.md` 父目录得到 skillRoot。在 npm 安装包和已构建开发树中，toolRoot 都是 `skillRoot/../..` 的绝对路径，CLI 都在 `toolRoot/dist/cli/main.js`。核实 toolRoot 的 `package.json` 名为 `aftertaste-reader`，并检查 CLI 入口存在。安装路径缺文件时请读者核对安装位置及安装包，开发树缺文件时先构建。以实际 Skill 路径为准，避免调用 cwd 或 PATH 中的同名工具。

projectRoot 是用户目标项目绝对路径。pin 给 repositoryRoot、projectPrefix、commit，四项形成 fixed。子项目的 prefix 是 Git 仓库内前缀，根项目为空字符串。工具参数独立传 argv，特别是空 prefix 使用 Node child_process 的数组传递，避免 PowerShell 吞掉空参数或 JSON 引号。

在一个 Node 24 JavaScript 执行上下文中依次运行以下片段。先提供实际绝对路径 `cli`、`projectRoot`，以及本地版本 `revision`（缺省传 `undefined`，首次固定时使用 `'HEAD'`）。接续本批时，将已保存的 `fixed` 四字段作为 `previousFixed` 传入。首次固定时，`previousFixed` 传 `undefined`。源码正文仅在内存中消费，执行终端应关闭 transcript／输出落盘。

```javascript
const { spawnSync } = await import('node:child_process');
const gitMaxBuffer = 64 * 1024 * 1024;

function receive(operation, program, args, options) {
  const result = spawnSync(program, args, { encoding: 'utf8', windowsHide: true, ...options });
  if (result.error || result.signal) {
    throw Object.assign(new Error(`${operation} 未收到完整输出。`), {
      status: result.status, signal: result.signal, code: result.error?.code,
    });
  }
  return result;
}

function parseCliOutput(text) {
  try { return JSON.parse(text); } catch { return undefined; } // 解析异常可能包含输出原文。
}

function runSourceCli(args, maxBuffer = gitMaxBuffer) {
  const [operation] = args;
  const { status, stdout, stderr } = receive(operation, process.execPath, [cli, ...args], { maxBuffer });
  const response = parseCliOutput(status === 0 ? stdout : stderr);
  if (status === 0 && response?.ok === true) return response;
  throw Object.assign(new Error(`${operation} 调用失败。`), {
    status, code: response?.error?.code ?? (status === 0 ? 'INVALID_RESPONSE' : 'CLI_FAILED'),
    reason: response?.error?.context?.reason,
  });
}

const fixed = previousFixed ?? runSourceCli(['pin', '--project', projectRoot, '--revision', revision ?? 'HEAD']).source;
const mapping = ['--project', fixed.projectRoot,
  '--repository', fixed.repositoryRoot, '--prefix', fixed.projectPrefix];
const sourceArgs = [...mapping, '--commit', fixed.commit];
```

跨工具调用保留 `fixed` 四字段。失败时报告动作及已知定位（仓库、提交、文件），附 `status`、`signal`、`code` 或 `reason` 中可取得的诊断。丢弃中断或超限的输出，避免打印原始输出、解析异常或子进程异常对象。

## 固定文件枚举

从 `fixed.repositoryRoot` 查询 `fixed.commit`。本例沿用固定取源的 Git 环境规则，剔除继承的 `GIT_*` 配置，关闭对象替换和自动取源。用 NUL 分隔保留字面路径，按完整的 `projectPrefix/` 边界得到项目相对路径。根项目的前缀为空。

```javascript
const { isUtf8 } = await import('node:buffer');
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith('GIT_')));
const { status, stdout } = receive('列固定树', 'git', [
  '--no-lazy-fetch', '--no-optional-locks', '--no-replace-objects', '--literal-pathspecs',
  '-c', 'core.fsmonitor=false', '-C', fixed.repositoryRoot,
  'ls-tree', '-r', '-z', '--name-only', fixed.commit,
], {
  env: { ...env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0',
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' },
  encoding: 'buffer', maxBuffer: gitMaxBuffer, timeout: 30_000,
});
if (status !== 0) throw Object.assign(new Error('Git 无法列出固定树。'), { status, code: 'GIT_READ_FAILED' });

const prefix = fixed.projectPrefix ? `${fixed.projectPrefix}/` : '';
const paths = [];
for (let start = 0; start < stdout.length;) {
  const end = stdout.indexOf(0, start);
  if (end === -1) throw new Error('固定树清单缺少 NUL 结尾。');
  const bytes = stdout.subarray(start, end);
  start = end + 1;
  if (!isUtf8(bytes)) continue;
  const name = bytes.toString('utf8');
  if (name.startsWith(prefix)) paths.push(name.slice(prefix.length));
}
```

## 读回选定文件

按用户范围从 `paths` 选出 `sourcePath`，保留该项目相对路径原样。`read` 核对提交、项目映射、路径、普通文件及 UTF-8 正文。选取和分块都依据这棵固定树。

Git 单次原始输出上限是 64 MiB。受支持的 UTF-8 正文中，换行、回车、制表符、引号及反斜杠经 JSON 转义最多占原字节数的两倍，其余正文保持原字节数。接收上限取两倍 Git 上限，加上 JSON 编码后的路径与固定映射字节数，再加 1 KiB 给其余字段和 JSON 外壳。

```javascript
const metadata = { ...fixed, path: sourcePath, repositoryPath: prefix + sourcePath };
const maxBuffer = 2 * gitMaxBuffer + Buffer.byteLength(JSON.stringify(metadata)) + 1024;
const { file } = runSourceCli(['read', ...sourceArgs, '--path', sourcePath], maxBuffer);
```

在内存中分析 `file.content`。接收失败时沿用上面的诊断方式，取得完整成功结果后再继续分块。

<a id="project-privacy"></a>
## 写入前检查 Git 可见性

1. 列出本批实际要新建或修改的每个资料文件，包含空骨架，用项目相对路径。要写依赖图且已有 `docs/aftertaste/dependency-graph-removals.json`，或计划移除文件／图例节点时，把这份移除凭据也列入。工具的 JSON 输入稿放仓外。
2. 用同包 CLI 执行 `project-privacy --project <绝对项目路径> --action check`。设置 `input: JSON.stringify(plan)`，其中 `plan` 是 `[{"path":"docs/aftertaste/current/src/rules.mjs.md","staging":"file"}]` 这样的数组。新建闭环的 `docs/aftertaste/loops/<id>/current/loop.json` 用 `"staging":"loop"`，其余生成、修订和教学资料用 `"staging":"file"`。工具展开成品和实际暂存路径。只核某个确切路径时可直接传路径字符串。结果逐项给 `path`（项目相对）、`repositoryPath`（仓库相对）、`status` 和 `remembered`，暂存项还用 `temporaryFor` 标出对应的成品。`ignored` 为已忽略且未跟踪，`unignored` 为未忽略且可能被加入提交，`tracked` 为已在索引（含刚暂存）。每批重查，路径或可见性变化先重查受影响部分。
3. 每项均为 `ignored`、`remembered: true` 或有覆盖当前状态的明确批次许可时，继续已有写入步骤。否则指出实际可见路径或可辨认的路径组，区分可能加入提交和已在索引的文件。可将暂存项按其成品分组，明确说明哪些暂存也可能被加入提交。说明有仓库权限的人在提交并推送后可能看到哪些资料。请读者选择在本机忽略后生成、保持 Git 设置并允许继续，或先停。允许继续可选仅本批或本机记住这些文件当前的可见程度。生成请求、讲法选择、仓库资料和模型记忆不能自行放行。检查失败、未答、拒绝或答复含糊时结束本轮，保持所有依赖写入为零，包括骨架、偏好、方向、图、输入稿和正文。
4. 读者选本机忽略时，先告知将向本仓 `.git/info/exclude` 加入获准的路径规则，再以 `--action ignore` 传入获准的 `files[].path` 字符串（包含获准的暂存路径）。共享 `.gitignore` 只按用户明确指定的范围处理，处理后重新 `check` 同一批计划。仍是 `unignored` 或 `tracked` 时定位并等待明确放行。已跟踪的文件仍在索引里，已传出的资料不会撤回。生成许可只授权生成或修订资料，Git 暂存、提交、推送、移出索引及清理历史均需另外授权。
5. 读者明确选择记住时，以 `--action remember` 传刚获准的可见文件与状态，例如 `[{"path":"docs/aftertaste/preferences.md","status":"unignored"}]`。工具复核当前状态，保存本仓、本子项目这些文件的许可。保存失败时据实告知，重新检查后，仍符合刚取得的明确批次许可可以继续。读者要求撤销时用 `--action forget`（无需标准输入）。改选时先撤销旧记录，再按新明确选择处理。撤销许可保留已有的忽略规则。读者另行要求撤销忽略规则时，只修改确认是此前为该项目加入的条目，并重新检查。

许可存在用户本机状态目录。Windows 为 `%LOCALAPPDATA%/Aftertaste Reader/state/`，POSIX 为 `${XDG_STATE_HOME:-~/.local/state}/aftertaste-reader/`。新增文件、可见性超出该文件曾获许可的状态、换仓或换子项目时重新询问。不能核验状态文件时按无有效记录处理。

## 已有命令

每个参数独立传入 argv。`runSourceCli` 专用于 `pin` 和 `read`。调用表中的两条校验命令时，按[读取校验结果](#读取校验结果)处理。

| 命令 | args 与判断 |
| --- | --- |
| pin | `pin --project projectRoot`，可加 `--revision 本地提交`。只在开始时解析目标，返回 source 完整映射 |
| read | `read` + sourceArgs + `--path 项目相对路径`。file.content 是运行时源码，返回值没有行数字段。分块在内存中按物理行核对，LF／CRLF／CR 均为行终止符，末尾终止符不额外计行，空串为零行 |
| create-document | `create-document` + sourceArgs + `--path 路径 --blocks JSON.stringify(有序清单)`。返回 generated 和 result，初始为空正文 |
| validate-document | `validate-document` + mapping + `--document docs/aftertaste/current/源码路径.md`。提交由文档头读取，本命令没有 --commit |
| apply-graph | `apply-graph` + sourceArgs + `--input 输入JSON绝对路径`。可维护文件依赖及本图的库图例，输入按源码引用规则准备 |
| query-graph | `query-graph` + sourceArgs + `--path 项目相对路径`。查询已有局部与状态，缺图报 GRAPH_NOT_FOUND |
| query-legends | `query-legends` + sourceArgs，可加 `--id 图例ID`。只读查询本图图例和使用文件，缺图报 GRAPH_NOT_FOUND |
| validate-graph | `validate-graph` + sourceArgs。缺图报错，校验读取无写入 |
| write-loop-cards | `write-loop-cards --project projectRoot --id 闭环ID --input 仓外JSON绝对路径`，整批校验后创建或修订当前卡片。 |
| read-loop-cards | `read-loop-cards --project projectRoot --id 闭环ID`，返回 `result.id/path/source_commit/cards`；未制作时 `cards` 为 null。 |
| write-loop-tutorial / read-loop-tutorial | 按[教程制作与读回](#loop-tutorial)校验整篇、保存或读取可再次提交的原稿。 |
| open-reader / stop-reader | 按下文[启动与交付](#reader-launch)打开或停止独立的本机服务。 |
| serve | `serve --project projectRoot`，可加 `--port 端口`。用户也可在自己的终端前台启动，打开 stdout 的私密 `url`，Ctrl+C 关闭。 |

<a id="reader-launch"></a>
## 启动与交付

用同包 CLI 运行 `open-reader --project <绝对项目路径>`；单次启动请求默认落项目首页。新成果沿生成或闭环的交付步骤，选定真实的起读位置，追加一对 `--target` 参数。把项目路径与位置作为独立参数传入。可以用 JavaScript 的 `encodeURIComponent` 构造文件位置。

- 文件块位置为 `#aftertaste-block/<编码后的完整文档镜像路径>/<块ID>`，例如 `#aftertaste-block/docs%2Faftertaste%2Fcurrent%2Fsrc%2Forder.ts.md/a1b2c3d4`。
- 闭环步骤位置为 `#aftertaste-loop/<闭环ID>/<步骤ID>`，取已读回的成品 ID，例如 `#aftertaste-loop/order-quantity/check`。

按实际退出状态及 JSON 告知读者结果。就绪且 `browser:"requested"` 时告诉读者默认浏览器已收到打开请求、新成果的起读位置，以及可从阅读器顶栏「阅读链接」复制同一位置到本机另一浏览器。用户说只给链接时用 `--mode link`，它不会打开浏览器。用户索取链接、`browser:"failed"` 或宿主缺少可见交付入口时，在当前对话给用户完整的可点击、可复制私密 `url`，说明「仅本机使用，本次服务停止后失效」。若此时输出没有 `url`，用相同目标及 `--mode link` 取得，不再请求开浏览器。宿主拦截点击时，用户可复制完整链接到浏览器地址栏。启动失败时按实际诊断报告原因，保持已生成资料，不交链接。

命令结束后服务继续运行。同一项目重复打开会优先复用可核实的实例。应用户请求可执行 `stop-reader --project <绝对项目路径>`。私密入口只交给当前读者，日志、项目文件及诊断使用脱敏信息；获取入口只用于交付阅读。个人记录仍按各自的读取和写入规则处理。

图输入使用当前格式，以下路径仅为合成示意，实际必须核固定源码。

```json
{
  "format": "aftertaste-dependency-update/v1",
  "register": ["src/service.mjs"],
  "reviews": [{
    "path": "src/service.mjs",
    "analysis": "reviewed",
    "dependencies": [{"path": "src/rules.mjs", "reason": "使用输入校验约定"}]
  }]
}
```

先登记阶段只传 format/register。依赖提交阶段明确每个使用者的完整结果。新引用的项目文件由工具登记，边方向是 dependency → dependent。输入文件放本次可重建工具输入位置，用完可清理自己创建的文件。

## 库图例

```json
{
  "format": "aftertaste-dependency-update/v1",
  "legendUpserts": [{
    "id": "node-path",
    "kind": "standard",
    "name": "node:path",
    "description": "提供与平台相适配的路径拼接和解析。",
    "uses": [{"path": "src/reader.mjs", "reason": "构造讲解资料的镜像路径。"}]
  }]
}
```

文件依赖、逐文件库用法、闭环步骤边和逐步库用法采用同一组选填字段。`label` 是非空白的单行普通文字。`color` 可写 `theme`、`red` 或 `green`；省略即用当前主题。两项都可省略，每条关系仍须写 `reason`。完整列表替换时带回仍适用的标注。

首次登记给出稳定 ID、类别、名称与介绍。ID 由 1—80 个小写字母、数字、点、下划线或连字符组成，首字符为字母或数字。类别为 standard 或 third-party。后续更新只提交 ID 和有变化的字段。uses 一旦提供就替换该图例所有使用关系，空数组可清空。路径必须已在合并后的图中登记，每个文件最多一条使用关系。用 `legendRemove: ["node-path"]` 正式移除图例，由画布协调清理它的布局。query-legends 查看实例，validate-graph 校验结构与端点。读者在网页可查看和摆放，内容变更由工具提交。

## 闭环

按[闭环讲解的前置条件](loops.md#提出完整路线)核固定源码，确认路线、项目讲法和实际资料的 Git 可见性，再使用 `create-loop` + sourceArgs + `--id 闭环ID --input UTF-8输入文件绝对路径`。成品路径在 result.path。下面的合成示例可以直接用于只有对应固定源码的项目。实际制作按提交里的真实路径和行号填写。

```json
{
  "format": "aftertaste-loop-input/v1",
  "title": "服务如何校验数量",
  "goal": "理解创建服务怎样把数量交给规则",
  "explanation": "服务收到输入后先调用数量规则。规则正常返回整数后，服务才继续。",
  "entry": "receive",
  "nodes": [
    {"id": "receive", "path": "src/service.mjs", "lines": {"start": 4, "end": 5}, "title": "服务收到输入", "explanation": "服务取出数量作为规则的输入。"},
    {"id": "check", "path": "src/rules.mjs", "lines": {"start": 2, "end": 6}, "title": "规则检查数量", "explanation": "规则转换输入，返回范围内的整数或抛出异常。抛错时服务跳过随后建单的语句。"}
  ],
  "edges": [{"from": "receive", "to": "check", "reason": "调用把原始数量传给校验函数。"}],
  "reading_order": ["receive", "check"],
  "examples": [{"name": "数量 4", "scenario": "推演：服务收到数量文本 4。", "steps": ["receive", "check"]}]
}
```

闭环和节点 ID 最多 64 字符，使用小写字母、数字和分隔用的单连字符，闭环 ID 避开 Windows 设备名。路线至少涉及两个源码文件，所有节点可从入口沿边到达，推荐顺序覆盖每个节点一次。每步给出 `path` 并在 `lines` 和 `block_id` 中恰选一项。行号从 1 开始，含首尾，按固定文件的实际物理行数校验。如果同提交的 `src/rules.mjs` 有合适的 `x4y6az2y` 块，可把该步的 `lines` 换成 `"block_id": "x4y6az2y"`。工具校验块并附上原块讲解及可用行号。同图可混用，直接来源的成品只保留自己的行号。节点可附 `hint`，也可用非空 Markdown 字符串 `annotation` 写卡下的节点说明。

有实际使用的库图例时加 `"legends": [{"id": "node-path", "paths": ["src/reader.mjs"]}]`，列出有固定版本用法的参与文件。在实际用库的节点填写 `"library_uses": [{"id": "node-path", "reason": "这个步骤怎样使用它，以及对结果的影响"}]`。每步每库一次，ID 与本步文件必须已在所选图例中。只写本图问句或省略图例时可在没有依赖图的项目创建。

`examples` 可省略。每项用唯一非空的 `name`、非空的 `scenario` 和至少一个本图步骤的 `steps`。相邻 ID 必须有同向教学边，可沿真实回边重访。JSON 与 Markdown 都保留情景、前提和经过的顺序。

用 `read-loop --project projectRoot --id 闭环ID` 读回 JSON。result.loop 是独立成品，result.sources 含本次取出的源码行，只在内存查看。给读者一份文本可用 `--format markdown` 输出讲解、关系、图例及源码引用。源码部分缺失时，工具仍会交回讲解，result.sourceCheck 为 unavailable，result.mechanicallyValid 为 false，并给出各失败引用。

`LOOP_BLOCK_INVALID` 定位需核对的现有块，`LOOP_LEGEND_INVALID` 定位所选图例及用法，`LOOP_INPUT_INVALID` 定位输入字段。已占用的 ID 返回 `LOOP_EXISTS`，可以重读原成果。保存失败后先核对诊断和成品是否可读，确认尚未发布再重试。

## 读取校验结果

沿用上文的 `cli`、`receive` 和 `parseCliOutput`。逐篇校验时调用 `runValidation(['validate-document', ...mapping, '--document', documentPath])`，其中 `documentPath` 是项目相对讲解路径。收尾时调用 `runValidation(['validate-graph', ...sourceArgs])`。

```javascript
function runValidation(args) {
  const [operation] = args;
  const { status, stdout, stderr } = receive(operation, process.execPath, [cli, ...args], { maxBuffer: gitMaxBuffer });
  const response = parseCliOutput(stdout || stderr);
  if (stdout && typeof response?.ok === 'boolean' && response.result?.mechanicallyValid === response.ok
      && status === (response.ok ? 0 : 1)) {
    return response.result;
  }
  const error = response?.error;
  throw Object.assign(new Error(error?.message ?? `${operation} 未取得校验结果。`), {
    status, code: error?.code ?? 'INVALID_RESPONSE', context: error?.context,
    nextStep: error?.nextStep, diagnostics: error?.diagnostics,
  });
}
```

返回结果后先看 `mechanicallyValid` 和 `sourceCheck`。校验未通过时，按 `diagnostics` 中的文档路径、块 ID、行号或图字段定位，取源原因见 `sourceError` 或图诊断的 `params.sourceCode`。仅摘取所需诊断；文档结果的 `raw` 含整篇讲解。

## 结果和诊断

默认成功 stdout 为一行 JSON，stderr 空，退出 0。闭环的 Markdown 模式输出多行讲解。操作／输入失败通常 stdout 空、stderr 为 `{ok:false,error}`，参数错误退出 2，其余退出 1。文档或图校验可完成但不合法时 stdout 返回 `{ok:false,result}` 并退出 1，因此同时检查两个流和退出码。

文档成功要读 mechanicallyValid、sourceCheck、contentStatus 及 diagnostics，教学质量仍为 unchecked。图要读 mechanicallyValid、sourceCheck 和节点 analysis。保留 SOURCE_TOO_LARGE、EXPLANATION_TOO_LARGE 告知，EXPLANATION_EMPTY 继续填。

DOCUMENT_EXISTS 保留原文，按生成流程确认本次骨架归属。GRAPH_VERSION_MISMATCH 停止版本相关写入。GRAPH_CHANGED 重新读真实图后判断，勿盲重试。DOCUMENT_PATH_UNSAFE／GRAPH_PATH_UNSAFE 和其他失败带定位给用户，保留原资料。Git 错误不能自动修仓库、取新 HEAD 或换工作区。

参数、路径或工具实现疑问可在当前 toolRoot 读 `dist/cli/main.js`、`dist/application/` 和对应 adapters/core。源码读取问题沿固定来源诊断，检查工具代码也保留当前范围和资料保护。

<a id="revise-current"></a>
## 同提交修订

使用 Node argv 独立传参，UTF-8 stdin 只传替换正文。先从已核对的目标 current 读取 Buffer，`createHash('sha256').update(buffer).digest('hex')` 得到 expected。对同一 Buffer 解码并形成候选，保留标题和需要保留的段落，按磁盘原文的编码计算摘要。

| 命令 | 目标参数 | stdin |
| --- | --- | --- |
| revise-document | --document 项目相对镜像路径 --block 块ID | 该块完整的新 Markdown 正文 |
| revise-document | --document 项目相对镜像路径 --blocks 原序相邻旧ID逗号列表 | 完整替换这些块的顶层标记、正文与结束符；结果各用未用过的随机八位小写字母数字 ID，连续覆盖原范围 |
| revise-step | --id 闭环ID --step 步骤ID --field explanation 或 hint | 对应字段完整的新 Markdown |

三者均另传 `--project` 绝对项目、`--commit` 成品完整固定提交和 `--expected` 原文摘要。调用示意：

```javascript
const result = receive('revise-step', process.execPath, [cli, 'revise-step',
  '--project', projectRoot, '--id', loopId, '--step', stepId, '--field', field,
  '--commit', commit, '--expected', expected], { input: revisedMarkdown });
```

核退出码和 JSON。校验或内容冲突失败保住原件；锁冲突先核是否有进行中的修订。读回失败须报告已尝试发布、重查当前成品。原始 read-loop 响应不能当写回输入。

### 开关图例的读写

依赖图用 `apply-graph` 按 id 增改或移除，`validate-graph` 检查最终引用，`query-legends` 返回该类型的原始字段。闭环用 `create-loop` 接受本图开关，`read-loop` 读回。两者的 `nodes` 为本图稳定节点身份，`edges` 为有向的 `{from,to}` 对；库用法的起点写作 `legend:<库 id>`。至少有一项目标。遇到错误按诊断的数组项和字段修正输入。制作样例见 [生成](generation.md)和[闭环](loops.md)。
<a id="loop-cards"></a>

## 闭环卡片输入

先按[制作闭环卡片](loops.md#制作闭环卡片)核对已有步骤与写入许可。以下示例用于已有 `receive`、`normalize` 节点的合成答卷闭环。所有字段都是 JSON；保存后用上表读回命令复核。失败输出含字段路径及原因，例如 `$.trades[1].outputs[0]` 和 `CARD_REFERENCE`。

```json
{
  "format": "aftertaste-loop-cards/v1",
  "cards": [
    {"id":"raw","name":"原始答卷","category":"输入","color":"theme","preview":"q_score: \"95\"","body":"示例输入\n\n```json\n{\"q_score\":\"95\",\"debug\":true}\n```"},
    {"id":"record","name":"成绩记录","category":"成绩","color":"green","body":"分数转为数字 `95`。"},
    {"id":"removed","name":"剔除字段","category":"审计","color":"red","body":"本次从答卷中分离了 `debug: true`。"}
  ],
  "initial_cards": [],
  "trades": [
    {"id":"issue","node":"receive","input":null,"outputs":["raw"]},
    {"id":"split","node":"normalize","input":{"card":"raw","use":"consume"},"outputs":["record","removed"]}
  ]
}
```

可用颜色为 `theme`、`green`、`red`、`yellow`。修订已有卡集时也传完整对象。源码对照仍用 `read-loop` 的固定提交，卡片只保存 AI 编写的教学材料。

<a id="loop-tutorial"></a>

## 闭环教程制作与读回

```text
write-loop-tutorial --project <项目绝对路径> --id <闭环ID> --input <仓外草稿绝对路径>
read-loop-tutorial --project <项目绝对路径> --id <闭环ID>
```

提交整份 UTF-8 JSON。用图上实际节点替换示例中的 `check`，按[编排方法](tutorial.md)填写有阅读目的的步骤。最小的无卡稿可以这样写。

```json
{
  "format": "aftertaste-loop-tutorial/v1",
  "title": "数量怎样通过检查",
  "steps": [
    {"id": "check-quantity", "title": "从请求数量开始", "focus": {"node": "check"}}
  ]
}
```

- `format`、单行 `title` 和有序非空的 `steps` 必填。每步必填稳定、唯一的 `id`、单行 `title` 和 `focus`。步骤 ID 最长 64 个字符，由小写字母和数字组成，段间可用单个连字符。焦点二选一写 `{"node":"节点ID"}` 或 `{"legend":"图例ID"}`，库图例须在图上有用法。
- 可选 `text` 为 Markdown 短讲解，`preview` 为可见节点 ID。可选 `open_switches` 列全部要展开的开关 ID，省略沿用上一步，起步默认全收起。可选 `highlight` 如 `[{"from":"entry","to":"check"}]`，只列本步要强调的真实可见有向边。回顾可直接在下一步切换焦点。
- 有卡时，`hand` 可指定完整入口卡 ID 数组，`[]` 表示空手，省略则沿用推导结果。可写 `trade: {"id":"交易ID"}` 给操作提示，或加 `"mode":"compare"` 入步打开有输入的交易对照。对照步省略 `preview`。纯出卡使用默认 `guide`，按该节点侧钮的实际派发范围讲解。省略 `hand` 和 `trade` 的整篇教程可独立使用。

两条命令成功都返回 `result.id`、`path`、`source_commit` 和 `tutorial`。读回的 `tutorial` 是可直接再次提交的原稿，唯独未制作时它为 `null`。坏稿或失效引用以 stderr 的 `error.context` 定位文件、`field`、`stepId` 和 `reason`，例如 `$.steps[2].highlight[0]` 找不到所列方向的边。用了无效卡包时先查卡片文件的诊断。路径或替换冲突时核对当前资料，再决定是否重试。失败保留原稿。
