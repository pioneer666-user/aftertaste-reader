# D074 · 节点说明固定在卡下回执

## 当前结论与入口

- 节点说明固定在卡底左缘，随节点、组和视角移动，越界由画布裁切。默认或手动展开的说明在平移往返中保持展开，手动收起也保留。固定候选为 `18a446d33c596df7ac5abd116ea8a0d5c1f7a017`，比较基线为 `4a0429b`。无浏览器自测通过，独审 R1 通过并交还写入。[独审原文](review.md)
- **待作者试读。** 双击快捷方式打开「数量越界时，订单为什么没有增加？」。收起右侧阅读栏，同图展开「规则转换并检查边界」和「无效数量让创建提前结束」的节点说明。拖动画布空白处，让两张卡经下沿移出，再拖回来，观察说明是否一直在各自卡下并保持展开。可在靠边时首次展开，也可收起一份后再往返确认。[本机试读](../../../../../.local/D074/author/D074-trial.url)
- 当前在 `codex/fix-loop-annotation-anchor`，`dev` 仍指向 `4a0429b`。开工前的三处无关修改在工作区保留。作者验收或明确允许合并后，按派单完成本地 Git 收尾。尚未合并、推送或发布。[派单](task.md)

## 依据与验证

- 派单前 `dev@7ee925c`，批准单 `4a0429b`，无调整。采用 Spec Kit v1.4.0 `speckit-specify` 和 `resolve-template.ps1 spec-template -Json` 解析的模板，对原有阅读场景、FR-012、SC-012 做增量维护。前后查无 `.specify/extensions.yml`。需求质量清单原有 16 项均已勾选，增量核对了可观察场景和验收条件。沿原目录和范围维护，未调用完整的新建规划流程。[009 规格](../../../../../specs/009-loop-reader/spec.md)
- Windows、Node 24.11.1。新增回归直接使用画布组件调用的开合状态逻辑。先在保留旧取值规则 `choices.get(id) ?? defaults.value.has(id)` 的提取版执行，靠近下沿时实际为 `[false, true]`，断言失败。候选中同一用例通过，覆盖靠边首次展开、两条同时展开、完全离屏并返回、手动收起覆盖默认及再次展开。[回归用例](../../../../../tests/unit/annotation-disclosure.test.mjs)
- `npm run typecheck`、`tsc --outDir .local/D074/candidate/dist` 和 `vite build --outDir <绝对路径>/.local/D074/candidate/dist/web` 通过。Vite 报有超过 500 kB 的分块。设 `AFTERTASTE_BUILD=.local/D074/candidate/dist` 和 `AFTERTASTE_TEST_TASK=D074`，串行运行 `node --test --test-concurrency=1 tests/unit/annotation-disclosure.test.mjs tests/integration/loops.test.mjs tests/integration/loop-reader.test.mjs`，9/9 通过。
- 按新锚点更新已有附注浏览器脚本的边缘预期。`node --check tests/browser/loop-annotations.mjs` 通过。依派单，执行与独审均未运行浏览器或截图。连续平移中的真实裁切、不同窗口尺寸和操作手感留给作者试读。[浏览器用例](../../../../../tests/browser/loop-annotations.mjs)

## 资源与交回

- 试读由 `tests/fixtures/loop-annotations.mjs` 生成公开合成项目 `.local/D074/author/project`，采用候选 `18a446d` 的隔离构建 `.local/D074/candidate/dist`。服务以 `open-reader --mode link` 启动，监听 `127.0.0.1:43743`，交回时 PID `9584`。经授权 HTTP 请求核对入口、候选页面资源指纹 `index-C2JVsYO4.js` 与闭环读回，页面和闭环接口返回 200。快捷方式的私密入口保存在本机忽略目录。
- 快捷方式在服务重启后失效时，可双击启动脚本重开同一合成项目。`open-D074.cmd link` 已确认复用该实例，验证时跳过浏览器。验收期间保留构建和资料。结束后可用该构建的 `stop-reader --project` 加试读项目路径关闭对应服务。[重开试读](../../../../../.local/D074/author/open-D074.cmd)
