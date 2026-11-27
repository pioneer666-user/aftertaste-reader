# D063 · 持卡光晕与交易目标试读

## 当前结论与入口

**[打开或重开答卷试读](../../../../../.local/D063/trial-1/reopen.cmd)**。点「闭环卡片」即可从绳上拖起「原始答卷」。为了方便反复比较，本试读预挂了这张卡，并把「规范化字段」放在桌面和分屏都能直接拖到的位置。

1. 在空白处停一下，看持卡边缘的类别色柔光和卡片下方两层投影。把「原始答卷」交给「规范化字段」并确认，便能拖起绿色的「成绩记录」与作者截图对照。[绿色卡实图](../../../../../.local/D063/trial-1/drag-shadow.png)
2. 移入「规范化字段」并按住。节点停止呼吸、底色加深并放大，上方「可交易」徽标抬起。移出再移回，松手后可先取消，再试一次确认。[节点悬停近景](../../../../../.local/D063/trial-1/hover-detail.png) · [桌面](../../../../../.local/D063/trial-1/hover-1440.png) · [分屏](../../../../../.local/D063/trial-1/hover-970.png)

行为候选 `853e48813bf6e31ce6207355130a80842e3a230b`，比较基线为 `dev@6e7aa22`。构建、Edge 与 Chrome 卡片回归及[独审 R1](review.md)通过。当前保留本地 `codex/fix-loop-trade-target` 供作者在本会话试读和微调。光晕强度和拖动手感待作者确认。归档提交只补回执和独审原文，尚未合入 dev、推送或发布。

## 依据与验证

- [派单](task.md)、[作者调整及拖卡截图](amendments.md)与 [009 FR-018、FR-019](../../../../../specs/009-loop-reader/spec.md#loop-card-exchange)。下载的 `code_artifact.html` 与归档原型在本次涉及的动画上相符。沿用 1.5 秒节点呼吸、1.9 秒交易图标循环、悬停节点 1.035 倍及徽标 1.12 倍。卡面投影取原型的纵向偏移 20／6 px、模糊 42／14 px、透明度 24%／12%。作者追加的持卡柔光取卡色，内外两层分别为 30%／18%，随整张卡移动。减少动态时用静态外圈区分合法与当前命中。
- Windows，Node 24.11.1。本机运行 `tsc --outDir .local/D063/trial-1/dist`、`vue-tsc --noEmit -p tsconfig.web.json` 和 `vite build --outDir ../../.local/D063/trial-1/dist/web`。最终构建的页面资源为 `index-5vbvNcq7.css`、`index-2NYiQqzS.js`。Vite 提示有大于 500 kB 的产物。
- 以[答卷样例](../../../../../tests/fixtures/loop-cards.mjs)建立独立项目，源码固定在 `d2798be`。用 Node 24 运行 `tests/browser/loop-cards.mjs`，指定 `AFTERTASTE_BUILD=.local/D063/trial-1/dist` 和 `AFTERTASTE_TRIAL_PROJECT=.local/D063/trial-1/fixture/project`。同一候选在 Edge 158.0.4370.33 与 Chrome 158.0.8127.38 串行通过 SC-017～019。检查覆盖双目标切换、空白和不匹配节点、移出移回、取消指针、Esc、关工具、挂点恢复、取消与明确确认、减少动态和主题。实际采样 CSS 的呼吸和旋转、持卡位置与两层阴影。交易前手牌、网络写请求、资料字节及节点外框均已核对。[Edge 结果](../../../../../.local/D063/browser-OR4tCN/) · [Chrome 结果](../../../../../.local/D063/browser-yvOGdY/)
- 用[真实入口检查](../../../../../.local/D063/trial-1/check-entry.mjs)在专属服务停后重启，再请求一次入口确认复用。在全新 Edge 上下文实走 1440×900 和 970×630，持卡到目标、在节点上边缘外 8 px 松手、打开对应确认窗，并取到绿色结果卡。Firefox、手机专项和帧率未验。
- 验证中沙盒的 Git 忽略配置不可读，改在新隔离目录以本机 Git 配置生成样例后通过。两处异步断言先于界面停稳取样，分别改为等待答卷回到画布、等待卡片恢复原挂点与原角度，各经一轮修正后通过。[检查记录](../../../../../.local/D063/trial-1/checks.md)

## 试读资源

本机服务监听 `127.0.0.1:43671`。重开脚本使用本候选独立构建 `.local/D063/trial-1/dist` 和答卷副本 `.local/D063/trial-1/reading`。需停止时，用同一构建的 `stop-reader --project` 指向该副本的绝对路径。保留构建、样例和实图供本次微调，均不随克隆恢复。临时测试浏览器和回归用服务均已关闭。
