# Aftertaste Reader · 回味

简体中文 · [English](README.en.md)

会写基本功能，想读懂真实项目？回味让讲解 AI 把一个问题串成跨文件的闭环，你可以顺着图阅读，并打开固定 Git 提交中决定结果的源码。

[获取安装包和校验值](https://github.com/pioneer666-user/aftertaste-reader/releases) · [首次安装](#首次安装) · [反馈体验](https://github.com/pioneer666-user/aftertaste-reader/issues)

## 从一个问题开始

有一个已有提交的本地 Git 项目即可，不必先生成逐文件讲解。安装后，把下面的话里的路径和问题换成自己的，直接发给能读本机文件的 AI：

> 请显式读取「Skill 完整路径」，为「Git 项目完整路径」制作回味闭环，回答「同一个请求提交两次，还会再写一次数据库吗？」。这次我想看懂主线和结论，请告诉我怎样打开。

制作这一次闭环时，可以改选 **「追清原因和去向」**：先回答同一个问题，再对比改变结果的条件，或追到数据转换、拦截、写入或生效的位置。**「看懂主线和结论」**则沿关键环节走到结果，适合先弄清发生了什么。两档都能点开关键源码；项目讲法另用于表达你的基础和喜欢的讲述方式。

例如，同一用户第二次收藏同一问题时，Apache Answer 查到已有关系便提前返回，跳过插入和计数更新。图上可沿两条路径看结果；读者也可打开对应源码。讲解 AI 还可在合适时用逐步教程或卡片帮助比较数据的变化。

想亲手走一遍，打开 [Marked 换行试读](skills/aftertaste-reader/assets/examples/marked-breaks/README.md)。同一问题有主线和深档，深档可以自己领卡，也可以跟教程先预测再揭晓。

![回味闭环画布：收藏请求经查询后分成首次收藏和直接返回两条路径。](docs/usage/assets/alpha2-bookmark-loop.png)

![回味源码对照：左边是提前返回的 Go 条件，右边解释收藏目标和已有关系。](docs/usage/assets/alpha2-bookmark-source.png)

截图来自回味 `0.1.0-alpha.2` 和 [Apache Answer v1.5.0 固定提交](https://github.com/apache/answer/commit/3f1ed50f6776452c11b6ffdbdc767cd1887d629b)，源码节选按 Apache License 2.0 使用，版权归 The Apache Software Foundation。[源码位置](https://github.com/apache/answer/blob/3f1ed50f6776452c11b6ffdbdc767cd1887d629b/internal/service/collection/collection_service.go#L57-L63) · [许可](docs/usage/assets/apache-answer-LICENSE.txt) · [NOTICE](docs/usage/assets/apache-answer-NOTICE.txt)

## 首次安装

以下适用于 Windows PowerShell。准备 Node.js 24、npm、Git 2.45+、已有 Git 提交的本地项目，以及能读取本机文件并运行终端命令的 AI。用 `node --version`、`npm --version` 和 `git --version` 检查；Node 应显示 `v24.x`。

从[发行列表](https://github.com/pioneer666-user/aftertaste-reader/releases)获取 `aftertaste-reader-*.tgz` 和校验值；本地候选请使用提供给你的包。输入包的完整路径与项目目录，npm 会联网安装运行依赖：

```powershell
$package = (Resolve-Path -LiteralPath (Read-Host '回味安装包的完整路径') -ErrorAction Stop).Path
$tools = Join-Path $env:LOCALAPPDATA 'Aftertaste Reader'
New-Item -ItemType Directory -Path $tools -Force | Out-Null
npm install --prefix "$tools" --omit=dev "$package"
if ($LASTEXITCODE -ne 0) { throw '安装失败，请查看 npm 输出。' }
$project = (Resolve-Path -LiteralPath (Read-Host '要阅读的 Git 项目目录') -ErrorAction Stop).Path
$installed = Join-Path $tools 'node_modules/aftertaste-reader'
$skill = Join-Path $installed 'skills/aftertaste-reader/SKILL.md'
$skill
$project
```

将最后输出的 Skill 和项目路径填入上面的提问。AI 会确认缺失的路线、项目讲法和本次深度，并在写入前检查 Git 可见性；默认固定开始时的 HEAD，也可指定本地 Git 提交。想按文件阅读时，可请 AI「为这个项目先生成一小批逐文件讲解，告诉我怎样打开第一篇」。

阅读服务在本机运行，讲解、闭环和个人阅读记录保存在所读项目里。生成讲解时，源码如何交给模型处理取决于你选择的 AI 宿主及其设置。

## 日常打开与关闭

请已读取回味 Skill 的 AI「帮我打开回味阅读器」。浏览器没有自动打开时，将 AI 或终端返回的完整私密入口粘贴到本机浏览器；也可说「只给我链接」。私密入口仅供自己使用，服务停止后失效。

也可以在 PowerShell 自己启动：

```powershell
$tools = Join-Path $env:LOCALAPPDATA 'Aftertaste Reader'
$cli = Join-Path $tools 'node_modules/aftertaste-reader/dist/cli/main.js'
$project = (Resolve-Path -LiteralPath (Read-Host '要阅读的 Git 项目目录') -ErrorAction Stop).Path
node "$cli" serve --project "$project"
```

将终端输出的 `url` 复制到浏览器，从顶栏「闭环阅读」打开已保存的闭环，或从左栏选逐文件讲解。断网时已有页面、字体和讲解由本机提供，源码从原项目的 Git 提交读取。端口占用可加 `--port 4318` 或另一个空闲端口。在启动终端按 Ctrl+C，看到 `status=stopped` 即已关闭；下次用同一命令重开。

将 `serve` 换成 `open-reader` 可请求打开默认浏览器，加 `--mode link` 只取链接。后台服务在命令退出后继续，可请 AI 停止，或执行 `node "$cli" stop-reader --project "$project"`。同一服务、同一浏览器可用地址栏普通链接重开；换浏览器用私密入口，重启后用新入口。

进一步操作见仓库中的[阅读器说明](https://github.com/pioneer666-user/aftertaste-reader/blob/dev/docs/usage/file-reader.md)和[生成讲解与闭环](https://github.com/pioneer666-user/aftertaste-reader/blob/dev/docs/usage/generation-skill.md)。

## 构建本地包

维护者在干净仓库检出中使用 Node.js 24 和仓库锁文件：

```powershell
npm ci
npm run typecheck
$packageDir = Join-Path ([System.IO.Path]::GetTempPath()) 'aftertaste-pack'
New-Item -ItemType Directory -Path $packageDir -Force | Out-Null
npm pack --pack-destination "$packageDir"
```

`npm pack` 会先编译 CLI 并构建网页。读者运行已打包成果需要 Node.js、npm 和 Git。当前本地候选版本为 `0.1.0-alpha.3`；公开下载以发行列表为准。

## 开源许可

回味代码、产品 Skill、文档、设计和开发记录采用 [MIT 许可](LICENSE)。网页构建依赖见包内 `dist/web/third-party-licenses.md`，其他归属见[第三方声明](THIRD-PARTY-NOTICES.md)。[项目开发与现行规格](https://github.com/pioneer666-user/aftertaste-reader/blob/dev/AGENTS.md)。
