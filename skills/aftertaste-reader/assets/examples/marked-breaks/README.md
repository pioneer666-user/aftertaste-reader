# Marked 换行试读

同一段 `Alpha` 和 `Beta`，中间一个真实换行，行末无空格。主线解释为什么打开 `breaks` 仍没有 `<br>`。深档只打开 GFM，继续跟两轮扫描。两档都读取 [Marked v15.0.12 的固定源码](https://github.com/markedjs/marked/tree/b4eb83bbb48107720d95162ccecf829ba16be91e)。

## 在本机重开两档

准备 Node.js 24、Git 和安装好的回味。打开 PowerShell，在想放试读项目的位置执行。两个路径提示分别填 `node_modules/aftertaste-reader` 安装目录和本说明所在的 `marked-breaks` 目录。若使用包内示例，第二个路径就是安装目录下的 `skills/aftertaste-reader/assets/examples/marked-breaks`。

```powershell
$installed = (Resolve-Path -LiteralPath (Read-Host '回味安装目录') -ErrorAction Stop).Path
$example = (Resolve-Path -LiteralPath (Read-Host '本说明所在的 marked-breaks 目录') -ErrorAction Stop).Path
git clone https://github.com/markedjs/marked.git marked-aftertaste-trial
if ($LASTEXITCODE -ne 0) { throw 'Marked 克隆失败' }
$project = (Resolve-Path -LiteralPath 'marked-aftertaste-trial').Path
git -C $project checkout --detach b4eb83bbb48107720d95162ccecf829ba16be91e
if ($LASTEXITCODE -ne 0) { throw '固定提交检出失败' }
$loops = Join-Path $project 'docs/aftertaste/loops'
New-Item -ItemType Directory -Path $loops -Force | Out-Null
foreach ($id in 'marked-breaks-mainline', 'marked-breaks-deep') {
  Copy-Item -LiteralPath (Join-Path $example $id) -Destination $loops -Recurse -ErrorAction Stop
}
$cli = Join-Path $installed 'dist/cli/main.js'
node "$cli" open-reader --project "$project" --mode link --target '#aftertaste-loop/marked-breaks-mainline/input'
node "$cli" open-reader --project "$project" --mode link --target '#aftertaste-loop/marked-breaks-deep/input'
```

将返回的各自 `url` 粘贴到本机浏览器。源码从这个克隆的 Git 提交读取，试读资料只带引用。

- **主线 · 为什么没有 `<br>`**。从「两行输入，HTML 里没有 br」点到 Lexer，看看 `breaks` 的判断在哪个分支。
- **深档 · 哪一轮才轮到 `br`**。直接在「两行输入」打开左栏「闭环卡片」，点节点左侧「出卡」并拾起。展开「看两轮扫描」，将输入卡拖到「第一轮文本匹配」，再把所得拖到「第二轮换行匹配」。最后展开「对照两次 HTML」。
- **深档教程**。点画布上方「开始教程」，在「先猜，扫描从 A 开始会读到哪里？」停一下，下一幕再看交易揭晓。自由读过后，可以刷新页面从空手重开，再启动教程。
