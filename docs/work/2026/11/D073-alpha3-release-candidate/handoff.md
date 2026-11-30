# D073 · alpha.3 本地候选回执

## 当前结论与入口

2026-11-30，作者确定下一阶段优先做高质量示例，同时推进导出与跨提交更新。新会话从[rc.1 主脑交接](mainbrain-handoff.md)接手。

- **[回味 v0.1.0-alpha.3 已在 GitHub 公开预发行](https://github.com/pioneer666-user/aftertaste-reader/releases/tag/v0.1.0-alpha.3)。** 2026-11-30 作者明确要求「可以推送到远程并发布alpha.3了。你来做吧」。北京时间 21:48 公开。受审成果为 `7c4fdc3`，正式标签指向 `943ed95cb02dceb7af2e54ea00323581f0656be5`；其间差异仅为本单回执与独审记录。批准派单为 `b26d217`，基线为 `3dde43e`。两份首页：[简体中文](../../../../../README.md) · [English](../../../../../README.en.md)。
- [公开安装包](https://github.com/pioneer666-user/aftertaste-reader/releases/download/v0.1.0-alpha.3/aftertaste-reader-0.1.0-alpha.3.tgz) · [公开校验文件](https://github.com/pioneer666-user/aftertaste-reader/releases/download/v0.1.0-alpha.3/SHA256SUMS.txt)。发布后匿名访问页面返回 HTTP 200，下载两个附件并与本地受审文件逐字节比对，两项一致。安装包为 2,330,446 字节，SHA-256 为 `792ce787f1998958a96c5b243ac6d409935e29db5b23fa4d26e695383b54bed7`，与公开校验文件相符。同时查得远端 `main`、`dev` 及标签目标均为上述发布提交。[公开下载核验记录](../../../../../.local/D073/release/public-verification.json)
- 作者在本机双击对应脚本，将窗口中 `url` 的值复制到浏览器：[主线档](../../../../../.local/D073/rc1/open-mainline.cmd) · [深档](../../../../../.local/D073/rc1/open-deep.cmd) · [答卷教程](../../../../../.local/D073/rc1/open-answer.cmd) · [alpha.2 收藏闭环](../../../../../.local/D073/rc1/open-bookmark.cmd)。这些入口使用同一候选安装和各自隔离项目。重点请对读两档：主线是否回答了问题，深档多解释的一层原因是否有帮助；也请看两份首页是否能引导首次开读。
- 已知 960 像素分屏同时打开两扇源码窗时，浮动按钮可能遮住局部文字，旁边未遮挡的源码仍可选择。公开发行说明已注明此限制。作者对具体教学体验可继续反馈。
- 2026-11-30 作者先回复「合并到dev」，授权本地整合。合并提交为 `f4ffc8eb480af283a3ef06332e8febe8b0b260ab`，父提交为 `b26d217` 和 `ac2d9ec`。合并树与任务分支尖端一致。已确认任务分支进入 `dev`、试读资源独立于分支，并正常删除本地 `codex/release-alpha-3`。此后按作者单独给出的公开发布授权，将远端两分支快进并推送注释标签。

## 依据与验证

按 [D073 派单](task.md) 执行，无调整。首页直接给出从已有 Git 提交制作闭环的首问，区分本次深度与项目讲法；两个版本保留逐文件入口、安装、启动、关停、隐私和许可。截图为 alpha.2 的实机图，固定源码、Apache Answer 许可和 NOTICE 随包。B011 已改指 D071 成果，保留作者对读反馈。

### 最终包和实装

- Windows 11、Git 2.50.1.windows.1、Node 24.22.3、npm 10.9.8。`npm run typecheck`、`npm run build` 通过；`npm pack` 实际执行预构建。首次打包因默认 npm 缓存不允许写入失败，改用本单隔离缓存后成功。[打包日志](../../../../../.local/D073/rc1/pack-retry.log)
- 英文首页的安装代码从空工具目录与空缓存联网执行，安装 83 个包；中文代码在另一个隔离目录用已下载缓存执行。两页代码路径、参数及提示分别核对。前台 `serve` 的英文原样代码在隔离项目启动，Ctrl+C 返回 `status=stopped`；两页该代码仅提示语言不同。[英文安装](../../../../../.local/D073/rc1/install-en-desktop.log) · [中文安装](../../../../../.local/D073/rc1/install-zh.log)
- 归档 309 个成员逐字节与实际安装一致；含 CLI、网页、产品 Skill、两份首页、图片和许可，未见测试、任务、实验或本地运行资料。[检查结果](../../../../../.local/D073/rc1/inspection.json)。仓库与解包目录分别渲染两页，互链、页内锚点、图片及许可证本地目标均存在；Edge 以 818 像素正文宽检查四个预览、两图均加载。[链接](../../../../../.local/D073/rc1/readme-links.jsonl) · [预览](../../../../../.local/D073/rc1/readme-preview.json)。发行列表、仓库延伸阅读及 Apache 固定源码链接以 HTTPS HEAD 核查均返回 200。
- `npm ls --all` 成功。实装依赖相对仓库锁有五处间接版本变化，记录于[对照](../../../../../.local/D073/rc1/runtime-differences.json)。2026-11-30 的 `npm audit --omit=dev` 和仓库锁 `npm audit` 均报告 0 项；公告结果只绑定当日及所查版本。[运行审计](../../../../../.local/D073/rc1/runtime-audit.json) · [构建审计](../../../../../.local/D073/rc1/build-audit.json)
- 实际读取安装包 Skill、选择第 2 档项目讲法和主线深度，按首问在只有源码的合成 Git 项目检查可见性、固定 `4b7fa72d11d59c1a32c31f54757c141d3c707d66`，创建并读回闭环；固定源码检查通过。执行者依 Skill 流程完成此试讲，未另派独立讲解 AI。Edge 图上打开 `src/service.mjs:2–3`，看到提前返回；停服后重开。没有逐文件讲解。[制作结果](../../../../../.local/D073/rc1/new-loop-result.json) · [图上源码](../../../../../.local/D073/rc1/new-canvas.json) · [读回与重开](../../../../../.local/D073/rc1/reader-results.json)
- 首次沙箱安装访问 npm Registry 返回 EACCES，正常权限新空目录联网成功。沙箱创建的 Git 项目归属与桌面账户不同，产品的固定源码读取忽略全局信任例外，导致 `GIT_READ_FAILED`；另由桌面账户创建隔离项目后通过，没有改 Git 信任或产品。

### 三条阅读路径和回归

- 同一安装、Edge 158.0.4370.45，Marked 固定 `b4eb83bbb48107720d95162ccecf829ba16be91e`，1440 × 900 与 960 × 780。主线解释 `gfm: false, breaks: true` 时选普通规则，段内换行留作字面换行；深档对比开启 GFM，说明除了放宽 `br` 匹配，文本规则也须在换行前停下，换行才会交给 `br`。两档逐步读回，关键行与 Git 对象逐行一致，深档两条路线高亮符合成品；均冷启、复用、停服重开。[主线](../../../../../.local/D073/rc1/marked-mainline-desktop.json) · [深档](../../../../../.local/D073/rc1/marked-deep-desktop.json) · [D071 固定首稿说明](../../../../../experiments/D071-loop-depth/README.md)
- 答卷教程在第 2 步手动把原始答卷换成成绩和剔除字段，再以「下一步」接演出示成绩、交出剔除字段；步序 1 → 2 → 3 → 4 → 完成，交易确认共 3 次，最终手牌为及格线、成绩记录、核验回执。[记录](../../../../../.local/D073/rc1/answer-result.json)
- alpha.2 收藏闭环保持原提交 `3f1ed50f6776452c11b6ffdbdc767cd1887d629b`，核到判断步通往「首次收藏」和「直接返回」，阅读器所示 `collection_service.go:61–64` 与 Git 对象一致。[记录](../../../../../.local/D073/rc1/reader-results.json)
- 960 × 780 双源码窗复核：旧手势起点命中仍显示的源码按钮，选区长度为 0；直接拖选旁边未被按钮遮挡的第 474 行文字，命中源码窗并选中 4 个字符。按钮局部真实遮挡，但不是整扇窗无法选文；Esc 会关闭源码窗。未修改产品或重新启动 D072 已停的修复轮次。[坐标和结果](../../../../../.local/D073/rc1/source-960.json) · [实屏](../../../../../.local/D073/rc1/source-960.png) · [Esc 尝试](../../../../../.local/D073/rc1/source-960-recheck.log)
- 单元和集成 `npm test` 在正常用户权限串行通过 132/132，失败、跳过均 0；Skill 静态检查 2/2。[全套日志](../../../../../.local/D073/rc1/test-desktop.log) · [Skill 检查](../../../../../.local/D073/rc1/skill-test.log)。首次沙箱运行因无权读用户 Git 全局忽略文件使卡片隐私检查返回 `PRIVACY_CHECK_FAILED / GIT_WARNING`，终止后在正常权限完整重跑；原日志保留。[首次日志](../../../../../.local/D073/rc1/test.log)

## 发行说明草稿：相对 alpha.2

这版可以从已有 Git 项目直接制作闭环，按本次问题选择先看主线结论或继续追查原因与去向。画布上可以打开和移动节点源码窗，也可借逐步教程、节点预览和卡片交易跟随数据变化。源码仍取自本地固定 Git 提交；阅读资料与个人记录留在项目中。Windows / Edge 已实测上述路径，其他浏览器、操作系统、手机及其他 AI 宿主本批未做完整验证；跨提交更新和单文件导出仍属后续。需 Node.js 24、npm、Git 2.45+ 和能访问本机项目的 AI。

## 资源与交回

试读入口与实装均在 `.local/D073/rc1/`，与切换代码分支无关；各入口使用隔离项目，双击启动或复用本机实例，复制窗口里 `url` 的值到浏览器；脚本不会自动打开浏览器。需要停止时以该安装的 `dist/cli/main.js stop-reader --project <对应 desktop 项目路径>` 执行；无需时在作者试读结束后清理本单可重建目录。验证脚本启动的服务已各自停止。私密入口不写入本回执。R1 指出作者入口的自动打开和失败回退缺证；四个入口改为显示链接并保留窗口后，逐个实际执行、在 Edge 打开、停服并重开均通过。[入口实测](../../../../../.local/D073/rc1/author-entries.json) · [独审原文与 R2 复核](review.md)。R2 已明确交还写入。
