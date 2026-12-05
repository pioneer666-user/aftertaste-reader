# 回味 · Aftertaste Reader

[English](README.md) · 简体中文

用 AI 读懂真实项目。你提一个关于代码的问题，AI 把决定结果的几个步骤连成一张交互式闭环图。你可以沿着同一份输入追踪分支和数据变化，在节点旁打开固定 Git 提交的源码，弄懂代码为什么得到这个结果。

[下载 v0.1.0-rc.1](https://github.com/pioneer666-user/aftertaste-reader/releases/tag/v0.1.0-rc.1) · [首次安装](#首次安装) · [试读 Marked](#试读-marked)

![Apache Answer 的收藏闭环。查询已有收藏后，首次请求走写入分支，重复请求提前返回。](docs/usage/assets/alpha2-bookmark-loop.png)

*图中是回味 0.1.0-alpha.2 讲解 Apache Answer v1.5.0 的示例。源码版权归 The Apache Software Foundation。* [查看节点旁的源码对照](docs/usage/assets/alpha2-bookmark-source.png) · [Go 源码](https://github.com/apache/answer/blob/3f1ed50f6776452c11b6ffdbdc767cd1887d629b/internal/service/collection/collection_service.go#L57-L63) · [许可](docs/usage/assets/apache-answer-LICENSE.txt) · [NOTICE](docs/usage/assets/apache-answer-NOTICE.txt)

## 首次安装

准备 Windows PowerShell、Node.js **24.x**、npm 和 Git **2.45 或更高版本**。随包的 Marked 示例可以直接读。要给自己的仓库制作讲解，还需要一个能读取本机文件、运行终端命令的 AI。

从 [rc.1 发行页](https://github.com/pioneer666-user/aftertaste-reader/releases/tag/v0.1.0-rc.1) 下载 `aftertaste-reader-0.1.0-rc.1.tgz` 和 `SHA256SUMS.txt`，放在同一目录。在该目录打开 PowerShell，校验安装包并安装到个人工具目录。npm 会联网安装运行依赖。保留这个窗口，后面的命令会用到这里的路径。

```powershell
$package = (Resolve-Path -LiteralPath 'aftertaste-reader-0.1.0-rc.1.tgz' -ErrorAction Stop).Path
$expected = ((Get-Content -LiteralPath 'SHA256SUMS.txt' -Raw -ErrorAction Stop).Trim() -split '\s+')[0]
if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne $expected) {
    throw '安装包校验值不符。'
}
$tools = Join-Path $env:LOCALAPPDATA 'Aftertaste Reader'
npm install --prefix "$tools" --omit=dev "$package"
if ($LASTEXITCODE -ne 0) { throw '安装失败，请查看 npm 输出。' }
$installed = Join-Path $tools 'node_modules/aftertaste-reader'
$cli = Join-Path $installed 'dist/cli/main.js'
$skill = Join-Path $installed 'skills/aftertaste-reader/SKILL.md'
```

## 试读 Marked

**明明开了 `breaks`，为什么 `Alpha` 和 `Beta` 之间的换行还是没有变成 `<br>`？** rc.1 自带同一道题的两张图，取源自 Marked v15.0.12。

- **先读主线，找到决定结果的那一步。** 跟到 Lexer 选规则的位置。关着 GFM（GitHub Flavored Markdown）时，Marked 选择普通行内规则，裸换行留在文本里。
- **再读深档，自己推一轮扫描。** 只打开 GFM，先猜第一次文本匹配会停在哪里，教程下一幕才揭晓。也可以从输入节点自由领卡，拿到扫描节点交换，看手里依次变成原始输入 `Alpha\nBeta`、剩余输入 `\nBeta` 和 `br` token。

在同一 PowerShell 窗口切换到想存放示例的目录，运行下面的命令。它会克隆公开的 Marked 仓库，检出讲解对应的提交，从安装包复制两张图，然后给出主线的本机私密链接。

```powershell
git clone https://github.com/markedjs/marked.git marked-aftertaste-trial
if ($LASTEXITCODE -ne 0) { throw 'Marked 克隆失败。' }
$project = (Resolve-Path -LiteralPath 'marked-aftertaste-trial').Path
git -C "$project" checkout --detach b4eb83bbb48107720d95162ccecf829ba16be91e
if ($LASTEXITCODE -ne 0) { throw '固定提交检出失败。' }
$example = Join-Path $installed 'skills/aftertaste-reader/assets/examples/marked-breaks'
$loops = Join-Path $project 'docs/aftertaste/loops'
New-Item -ItemType Directory -Path $loops -Force | Out-Null
foreach ($id in 'marked-breaks-mainline', 'marked-breaks-deep') {
    Copy-Item -LiteralPath (Join-Path $example $id) -Destination $loops -Recurse -ErrorAction Stop
}
node "$cli" open-reader --project "$project" --mode link --target '#aftertaste-loop/marked-breaks-mainline/input'
```

把返回的 `url` 粘贴到本机浏览器。想切到深档，在同一窗口运行下面这行并打开新链接。领卡位置和教程入口见[示例操作说明](skills/aftertaste-reader/assets/examples/marked-breaks/README.md)。

```powershell
node "$cli" open-reader --project "$project" --mode link --target '#aftertaste-loop/marked-breaks-deep/input'
```

## 给自己的项目提问

在安装窗口输入 `$skill`，复制输出的完整路径。准备一个至少有一次提交的本地 Git 项目，把下面两处路径换成自己的，发给讲解 AI。

> 请读取「SKILL.md 完整路径」。在「项目完整路径」里，同一个请求提交两次，会再写一次数据库吗？给我做一张“看懂主线和结论”的闭环图，指出哪一行决定了第二次请求的结果，然后帮我打开。

想看深一层，可以要求“追清原因和去向”，让 AI 跟到数据被改写、被拦下或真正写入的位置。也可以让 AI 按文件讲解。阅读器在本机运行，讲解、闭环和个人阅读记录保存在所读项目中，源码按固定 Git 提交读取。生成讲解时，所选 AI 如何处理源码取决于它的宿主和设置。

## 日常打开与关闭

上面的示例运行在后台。在同一窗口执行以下命令停止该项目的阅读器。停服开始时，这个实例的私密入口和会话就会失效。再次运行对应的 `open-reader` 命令可取得新链接。也可以让已读 Skill 的 AI 帮你打开或停止阅读器。

```powershell
node "$cli" stop-reader --project "$project"
```

## 构建本地包

开发者可在仓库根目录用 Node.js 24 依次运行 `npm ci`、`npm run typecheck` 和 `npm pack`。打包会先构建 CLI 和网页，再在当前目录生成 tgz。

## 文档与许可

[阅读器使用说明](https://github.com/pioneer666-user/aftertaste-reader/blob/v0.1.0-rc.1/docs/usage/file-reader.md) · [生成讲解与闭环](https://github.com/pioneer666-user/aftertaste-reader/blob/v0.1.0-rc.1/docs/usage/generation-skill.md) · [反馈问题](https://github.com/pioneer666-user/aftertaste-reader/issues)

回味使用 [MIT 许可](LICENSE)。随包依赖和字体的授权见[第三方声明](THIRD-PARTY-NOTICES.md)及安装目录中的 `dist/web/third-party-licenses.md`。
