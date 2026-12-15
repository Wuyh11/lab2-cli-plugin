# ADR 002 · box 的创建、结构保护与 SVG 读回

## 创建与结构

[BoxShapeProvider.create](../../plugins/shape-box/BoxShapeProvider.ts) 生成一棵待插入的子树。根是 `kind=box`、SVG 标签为 `g` 的 [BoxShape](../../plugins/shape-box/BoxShape.ts)。它必须直接包含 `rect#<id>-rect` 和 `text#<id>-label`，允许额外子节点和嵌套 box。固定后缀使读回、重排和克隆后的部件定位不依赖数组下标。

插件只依赖公开领域模型和扩展接口。创建时 [BoxPart](../../plugins/shape-box/BoxPart.ts) 通过 Shape 的几何与属性方法构造叶子，读回时接受宿主已解码的对应类型。按 [Phase 1 §4.4](../../phase_cli_1.md#44-复合图形类型-box带标题的矩形框) 的示例，矩形初始填充为 `#4a90d9`，文字左缩进 20，基线在框体垂直中线下方 5 个单位。缩进和偏移分别以半宽、半高为上限。

[SvgDocument.add](../../src/kernel/domain/SvgDocument.ts) 在插入前把整棵子树的 ID 与文档已有 ID、同批新增 ID 比较，任一冲突都报 `id already exists: <id>`。不自动改名，以免破坏部件的派生关系。创建失败不会插入空容器或单独的叶子。

## 保护与编辑

- 沿用 Group 的整体平移、缩放和克隆。克隆时 `blank()` 保留 BoxShape 类型，随后由 Group 克隆全部孩子。删除整个 box 可以一次撤销。
- `canUngroup()` 返回 false。`validateChildRemoval` 拒绝通过 `delete`、`addto` 或 `group` 拆出必要部件。允许 `front` 和 `back` 在原容器内重排，也允许移动或删除额外孩子。
- 属性传播见 [ADR 001](001-attribute-handler-contract.md)。树行的 `(box)` 标记由独立 TreeDecorator 提供，图形插件仅提供语义类型。

## 读回决策

`getSerializationAttributes()` 将 `data-kind="box"` 写到普通 SVG 分组上。保留部件的真实属性、顺序和文本，读回不重新套用创建模板。

| 情况 | 结果 |
| --- | --- |
| 已安装插件且两个必要部件完整 | [ShapeRegistry.resolveForDecode](../../src/kernel/registries/ShapeRegistry.ts) 按 `g` 和 `data-kind` 选择 provider。磁盘上的直接子节点经校验后成为 BoxShape 的孩子。 |
| 已安装插件但缺件、类型错误或必要部件只在更深层 | 拒绝整个文件，明确报告期望的直接子节点。此时静默修补会凭空添加几何或文本，降级会掩盖结构损坏。 |
| 未安装插件，保留内置图形 | 按普通 `g` 读回并保留标记、顺序和可见内容，不提供 box 的属性传播和拆分限制。 |
| 任意位置有重复 ID | [SvgCodec.decode](../../src/kernel/infrastructure/SvgCodec.ts) 在分派前拒绝整个文件，降级也不例外。 |

[Editor.read](../../src/kernel/application/Editor.ts) 等待读取和解码全部成功才替换文档、路径并重置历史。上述失败均保留原文档和 undo、redo 历史。

## 验证

独立运行 `node --import tsx --test tests/plugins/shape-box.test.ts`。测试以最小图形替身解码 SVG，无需加载其他插件。

两种装配均接入后，在仓库根目录运行以下命令。会话会写入当前目录的 `flowchart-box.svg`。除核对两条路径输出一致，还应确认无错误、保存 8 个元素、第二个框的填充为 `#f5a623` 且撤销后标题为“处理数据”。

```sh
npm run cli < doc/transcript/box-session.txt
npm run cli -- --config plugins.config.json < doc/transcript/box-session.txt
node --import tsx scripts/verify-dual-assembly.ts doc/transcript/box-session.txt
```
