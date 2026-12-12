# ADR 001 · 属性处理器的选择与事务边界

## 决策

沿用内核默认的 `priority` 策略。一次 `set` 最多由一个处理器执行，整个命令只产生一条历史记录。这样，新增属性无需扩大普通图形的属性白名单，同一属性也不会被两个插件悄悄覆盖。

[插件入口](../../plugins/shape-box/index.ts) 注册两个 [BoxAttributeHandler](../../plugins/shape-box/BoxAttributeHandler.ts) 实例。清单中的名称用于注册和判重，用户输入的属性名用于匹配。

| 注册名 | 命中条件 | 修改 |
| --- | --- | --- |
| `box-fill` | 目标是 BoxShape，属性为 `fill` | 通过 `setFill` 调用直接子矩形的 `set('fill', value)` |
| `box-label` | 目标是 BoxShape，属性为 `label` | 通过 `setLabel` 调用直接子文本的 `set('text', value)` |

[SetOperation.execute](../../src/kernel/application/operations/SetOperation.ts) 从工作副本查找目标，传入 `{ document, shape }`。[AttributeHandler](../../src/kernel/extension-points/AttributeHandler.ts) 的 `handles` 只读取目标、ID 和属性。处理器在同步的 `apply` 中调用公开领域方法，不能另行调用编辑器、保存工作副本引用或产生外部副作用。历史快照只能回滚文档内的修改。

## 选择规则

[AttributeHandlerRegistry.resolve](../../src/kernel/registries/AttributeHandlerRegistry.ts) 收集所有命中项。默认优先级为 0，两个 box 处理器都用此默认值。

1. 没有命中时调用原有 `shape.set`。普通矩形可以改 `fill`，设置 `label` 仍报 `error: unknown attribute: label`。
2. 唯一最高优先级者执行。最高优先级并列时，按注册顺序列出并列者，报 `error: ambiguous attribute handler conflict for <id>.<attr>: <names>`，不执行修改。
3. 命中后任何异常都沿调用链上报，不能再尝试低优先级处理器或默认路径。内核另支持显式配置的 `reject` 和 `chain`，本次两种装配均使用默认策略。

## 撤销与失败

[CommandHistory.execute](../../src/kernel/application/CommandHistory.ts) 克隆当前文档，在副本上执行操作。执行成功才保存前后快照、压入一条 undo 记录并清空 redo。[Editor.execute](../../src/kernel/application/Editor.ts) 随后替换文档并通知编辑事件。一次修改多个部件仍可用一次 undo 或 redo 整体恢复，重做直接恢复快照。

若匹配或修改中途抛错，工作副本被丢弃，原文档和两个历史栈均保留。即使出错属性是普通分组也支持的 `fill`，也不得回退写入容器。

[独立测试](../../tests/plugins/shape-box.test.ts) 用高优先级处理器同时改两个部件，再制造并列冲突。另一个处理器在写完矩形后抛错，测试从 undo、redo 均非空的状态出发，核对失败前后的树及随后撤销、重做的顺序。
