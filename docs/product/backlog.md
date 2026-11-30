# 项目待办

## rc.1 优先做什么

### B016 · 给讲解 AI 能学以致用的高质量示例

先挑一个真实问题，把读者想弄懂的事、固定提交里的证据和可重开的成品放在一起。示范里说明为什么在这个判断换一个输入、为什么此处一张静态图就够，或哪次交易让数据的变化更容易看见。拿成品给读者试读，再让另一个讲解 AI 在陌生项目回答不同问题，观察它能否自己选对表达方式。适合随包供 AI 按需阅读的示例由试读结果决定。[rc.1 主脑交接与候选素材](../work/2026/11/D073-alpha3-release-candidate/mainbrain-handoff.md)

<a id="offline-export"></a>

### B009 · 导出可离线阅读的单文件 HTML

让读者只带走一个 HTML，断网、停服务、移走项目后仍能读当前讲解和闭环。源码、笔记、书签和批注分别勾选，导出页保留中英界面。已有资料的导出可先验证；更新中的资料与 B007 联验。[R21、A25 与导出边界](../../specs/001-first-release/08-current-spec-and-acceptance.md#offline-html)

### B007 · 源码换了提交，更新已有讲解和闭环

源码从 A 变到 B 后，由读者发起更新。先试一篇文件讲解的差异、首次备份、中断接续和收尾，再按闭环自身固定的提交更新整条路线。还需验证删除确认、独立历史、回退，以及笔记链接、书签和理解标记的回访。[R19、R20 与 A20–A24](../../specs/001-first-release/08-current-spec-and-acceptance.md#5-文档和闭环的更新)

## 有具体阅读场景再排期

| 编号 | 还想解决的问题 | 再看时的起点 |
| --- | --- | --- |
| B012 | 教程中某个值经过几个节点后，读者仍说不清它在哪一步改变。 | 在真实试读出现这种困难时，再比较沿边移动的值与读者可拖动的进度。[闭环阅读](../../specs/009-loop-reader/spec.md) |
| B014 | 读者自己标了多少「已理解」？ | 可先试「本篇 5 块，已理解 3 块，60%」。扩到闭环前再定同一段源码在两个步骤中怎样计数。[理解标注](../../specs/012-understanding-marks/spec.md) |
| B015 | 读者拆组、移动、重组后，怎样恢复 AI 给的初始分组？ | 用「三个大步骤展开为十二步」比较手动展开与缩放收合。[现有分组](../usage/file-reader.md#dependency-canvas) |
| B017 | 怎样替换、分享个人讲解偏好，又能选择带走哪些经验？ | 从已有项目偏好文件试一次替换与分享。[偏好读写](../../skills/aftertaste-reader/references/feedback.md#讲解偏好) |
| B006 | 阅读时反复寻找的操作，以及笔记正文中引用的行内外观。 | 有实际操作困难时再定快捷键或外观。[阅读操作](../work/2026/11/D036-reader-note-actions/task.md) · [笔记引用](../work/2026/11/D038-note-workbench/task.md) |
| B008 | 页面联动或保存逻辑反复漏改，多项浏览器用例因同一操作一起改动。 | 随实际问题评估组件拆分、共用写入或测试步骤。涉及 Windows 启动 Git 时核实所用可执行文件。[启动任务边界](../work/2026/11/D058-reader-launch/task.md) |

<a id="loop-depth"></a>
<a id="loop-cards"></a>
<a id="b002--根-readme-整理为项目介绍"></a>
<a id="b003--网页界面支持中文与英文"></a>
<a id="b004--裁剪-impeccable-在小任务中的流程"></a>
<a id="b005--减少接单时的重复阅读"></a>
<a id="b006--个人阅读记录做完后查漏再集中优化页面"></a>

历史条目的原文可从 [alpha.3 时的清单](https://github.com/pioneer666-user/aftertaste-reader/blob/v0.1.0-alpha.3/docs/product/backlog.md)和 [alpha.2 时的清单](https://github.com/pioneer666-user/aftertaste-reader/blob/v0.1.0-alpha.2/docs/product/backlog.md)追溯。开发规范的反馈归[规范反馈观察](../standards/feedback.md)。
