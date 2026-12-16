# Metrics: final → HEAD

Nonblank physical lines in tracked source files. One per function-like body plus each branch, loop, catch, case and &&, ||, ?? expression.

## LOC by layer

| Layer | final | target |
|---|---:|---:|
| kernel | 832 | 1297 |
| assembly | 7 | 328 |
| plugins | 0 | 484 |

## Target file inventory and responsibility

| File | Layer | Responsibility | LOC | Complexity |
|---|---|---|---:|---:|
| plugins/builtin-commands/BuiltinCommandsPlugin.ts | plugins | Plugin builtin-commands | 89 | 25 |
| plugins/builtin-commands/SimpleCommand.ts | plugins | Plugin builtin-commands | 20 | 2 |
| plugins/builtin-commands/index.ts | plugins | Plugin builtin-commands | 5 | 0 |
| plugins/builtin-shapes/BuiltinShapesPlugin.ts | plugins | Plugin builtin-shapes | 21 | 7 |
| plugins/builtin-shapes/Circle.ts | plugins | Plugin builtin-shapes | 9 | 6 |
| plugins/builtin-shapes/Ellipse.ts | plugins | Plugin builtin-shapes | 9 | 6 |
| plugins/builtin-shapes/Line.ts | plugins | Plugin builtin-shapes | 9 | 6 |
| plugins/builtin-shapes/Rect.ts | plugins | Plugin builtin-shapes | 9 | 6 |
| plugins/builtin-shapes/StandardShapeProvider.ts | plugins | Plugin builtin-shapes | 29 | 11 |
| plugins/builtin-shapes/Text.ts | plugins | Plugin builtin-shapes | 20 | 10 |
| plugins/builtin-shapes/index.ts | plugins | Plugin builtin-shapes | 9 | 0 |
| plugins/command-dir/index.ts | plugins | Plugin command-dir | 33 | 11 |
| plugins/command-stats/index.ts | plugins | Plugin command-stats | 28 | 6 |
| plugins/shape-box/BoxAttributeHandler.ts | plugins | Plugin shape-box | 20 | 10 |
| plugins/shape-box/BoxPart.ts | plugins | Plugin shape-box | 30 | 12 |
| plugins/shape-box/BoxShape.ts | plugins | Plugin shape-box | 38 | 20 |
| plugins/shape-box/BoxShapeProvider.ts | plugins | Plugin shape-box | 42 | 9 |
| plugins/shape-box/index.ts | plugins | Plugin shape-box | 14 | 1 |
| plugins/tree-box-label/BoxTypeLabelDecorator.ts | plugins | Plugin tree-box-label | 8 | 3 |
| plugins/tree-box-label/index.ts | plugins | Plugin tree-box-label | 8 | 1 |
| plugins/tree-modified-star/ModifiedStarDecorator.ts | plugins | Plugin tree-modified-star | 26 | 13 |
| plugins/tree-modified-star/index.ts | plugins | Plugin tree-modified-star | 8 | 1 |
| src/assembly/ConfiguredAssembly.ts | assembly | Composition and startup | 14 | 2 |
| src/assembly/DefaultAssembly.ts | assembly | Composition and startup | 59 | 13 |
| src/assembly/PluginPipeline.ts | assembly | Composition and startup | 106 | 53 |
| src/assembly/loader/ConfigLoader.ts | assembly | Composition and startup | 128 | 57 |
| src/kernel/application/CommandHistory.ts | kernel | Domain, application, ports and extension contracts | 38 | 8 |
| src/kernel/application/DocumentFormatter.ts | kernel | Domain, application, ports and extension contracts | 45 | 23 |
| src/kernel/application/Editor.ts | kernel | Domain, application, ports and extension contracts | 118 | 31 |
| src/kernel/application/HistoryEntry.ts | kernel | Domain, application, ports and extension contracts | 14 | 5 |
| src/kernel/application/InputNumber.ts | kernel | Domain, application, ports and extension contracts | 4 | 1 |
| src/kernel/application/operations/AddToOperation.ts | kernel | Domain, application, ports and extension contracts | 9 | 2 |
| src/kernel/application/operations/BackOperation.ts | kernel | Domain, application, ports and extension contracts | 9 | 2 |
| src/kernel/application/operations/CreateOperation.ts | kernel | Domain, application, ports and extension contracts | 17 | 2 |
| src/kernel/application/operations/DeleteOperation.ts | kernel | Domain, application, ports and extension contracts | 10 | 2 |
| src/kernel/application/operations/EditOperation.ts | kernel | Domain, application, ports and extension contracts | 4 | 0 |
| src/kernel/application/operations/FrontOperation.ts | kernel | Domain, application, ports and extension contracts | 9 | 2 |
| src/kernel/application/operations/GroupOperation.ts | kernel | Domain, application, ports and extension contracts | 9 | 2 |
| src/kernel/application/operations/MoveOperation.ts | kernel | Domain, application, ports and extension contracts | 10 | 2 |
| src/kernel/application/operations/ScaleOperation.ts | kernel | Domain, application, ports and extension contracts | 10 | 2 |
| src/kernel/application/operations/SetOperation.ts | kernel | Domain, application, ports and extension contracts | 26 | 7 |
| src/kernel/application/operations/UngroupOperation.ts | kernel | Domain, application, ports and extension contracts | 9 | 2 |
| src/kernel/cli/Arguments.ts | kernel | Domain, application, ports and extension contracts | 24 | 15 |
| src/kernel/cli/CommandDispatcher.ts | kernel | Domain, application, ports and extension contracts | 41 | 9 |
| src/kernel/cli/Repl.ts | kernel | Domain, application, ports and extension contracts | 24 | 6 |
| src/kernel/cli/Tokenizer.ts | kernel | Domain, application, ports and extension contracts | 33 | 17 |
| src/kernel/domain/Group.ts | kernel | Domain, application, ports and extension contracts | 41 | 29 |
| src/kernel/domain/Shape.ts | kernel | Domain, application, ports and extension contracts | 74 | 37 |
| src/kernel/domain/SvgDocument.ts | kernel | Domain, application, ports and extension contracts | 95 | 60 |
| src/kernel/extension-points/AttributeHandler.ts | kernel | Domain, application, ports and extension contracts | 17 | 0 |
| src/kernel/extension-points/Command.ts | kernel | Domain, application, ports and extension contracts | 43 | 0 |
| src/kernel/extension-points/PluginContext.ts | kernel | Domain, application, ports and extension contracts | 10 | 0 |
| src/kernel/extension-points/PluginModule.ts | kernel | Domain, application, ports and extension contracts | 12 | 0 |
| src/kernel/extension-points/ShapeProvider.ts | kernel | Domain, application, ports and extension contracts | 28 | 0 |
| src/kernel/extension-points/TreeDecorator.ts | kernel | Domain, application, ports and extension contracts | 21 | 0 |
| src/kernel/infrastructure/FsDirectoryAdapter.ts | kernel | Domain, application, ports and extension contracts | 14 | 5 |
| src/kernel/infrastructure/LocalDocumentStore.ts | kernel | Domain, application, ports and extension contracts | 34 | 12 |
| src/kernel/infrastructure/SvgCodec.ts | kernel | Domain, application, ports and extension contracts | 179 | 86 |
| src/kernel/infrastructure/SvgTransform.ts | kernel | Domain, application, ports and extension contracts | 47 | 24 |
| src/kernel/ports/DirectoryReader.ts | kernel | Domain, application, ports and extension contracts | 9 | 0 |
| src/kernel/ports/DocumentStore.ts | kernel | Domain, application, ports and extension contracts | 5 | 0 |
| src/kernel/registries/AttributeHandlerRegistry.ts | kernel | Domain, application, ports and extension contracts | 48 | 25 |
| src/kernel/registries/CommandRegistry.ts | kernel | Domain, application, ports and extension contracts | 24 | 7 |
| src/kernel/registries/DuplicateRegistrationError.ts | kernel | Domain, application, ports and extension contracts | 10 | 1 |
| src/kernel/registries/KernelRegistries.ts | kernel | Domain, application, ports and extension contracts | 26 | 6 |
| src/kernel/registries/ShapeRegistry.ts | kernel | Domain, application, ports and extension contracts | 52 | 22 |
| src/kernel/registries/TreeDecoratorRegistry.ts | kernel | Domain, application, ports and extension contracts | 45 | 14 |
| src/main.ts | assembly | Composition and startup | 21 | 6 |

## Final file inventory and responsibility

| File | Layer | Responsibility | LOC | Complexity |
|---|---|---|---:|---:|
| src/application/CommandHistory.ts | kernel | Domain, application, ports and extension contracts | 30 | 8 |
| src/application/DocumentFormatter.ts | kernel | Domain, application, ports and extension contracts | 31 | 19 |
| src/application/Editor.ts | kernel | Domain, application, ports and extension contracts | 47 | 19 |
| src/application/HistoryEntry.ts | kernel | Domain, application, ports and extension contracts | 10 | 5 |
| src/application/InputNumber.ts | kernel | Domain, application, ports and extension contracts | 4 | 1 |
| src/application/commands/AddToCommand.ts | kernel | Domain, application, ports and extension contracts | 8 | 2 |
| src/application/commands/BackCommand.ts | kernel | Domain, application, ports and extension contracts | 6 | 2 |
| src/application/commands/Command.ts | kernel | Domain, application, ports and extension contracts | 4 | 0 |
| src/application/commands/CreateCommand.ts | kernel | Domain, application, ports and extension contracts | 12 | 3 |
| src/application/commands/DeleteCommand.ts | kernel | Domain, application, ports and extension contracts | 8 | 2 |
| src/application/commands/FrontCommand.ts | kernel | Domain, application, ports and extension contracts | 6 | 2 |
| src/application/commands/GroupCommand.ts | kernel | Domain, application, ports and extension contracts | 8 | 2 |
| src/application/commands/MoveCommand.ts | kernel | Domain, application, ports and extension contracts | 9 | 2 |
| src/application/commands/ScaleCommand.ts | kernel | Domain, application, ports and extension contracts | 8 | 2 |
| src/application/commands/SetCommand.ts | kernel | Domain, application, ports and extension contracts | 9 | 2 |
| src/application/commands/UngroupCommand.ts | kernel | Domain, application, ports and extension contracts | 6 | 2 |
| src/application/ports/DocumentStore.ts | kernel | Domain, application, ports and extension contracts | 5 | 0 |
| src/cli/Arguments.ts | kernel | Domain, application, ports and extension contracts | 23 | 15 |
| src/cli/CommandDispatcher.ts | kernel | Domain, application, ports and extension contracts | 76 | 32 |
| src/cli/Repl.ts | kernel | Domain, application, ports and extension contracts | 18 | 6 |
| src/cli/Tokenizer.ts | kernel | Domain, application, ports and extension contracts | 30 | 17 |
| src/domain/Circle.ts | kernel | Domain, application, ports and extension contracts | 9 | 6 |
| src/domain/Ellipse.ts | kernel | Domain, application, ports and extension contracts | 9 | 6 |
| src/domain/Group.ts | kernel | Domain, application, ports and extension contracts | 36 | 26 |
| src/domain/Line.ts | kernel | Domain, application, ports and extension contracts | 9 | 6 |
| src/domain/Rect.ts | kernel | Domain, application, ports and extension contracts | 9 | 6 |
| src/domain/Shape.ts | kernel | Domain, application, ports and extension contracts | 70 | 35 |
| src/domain/ShapeFactory.ts | kernel | Domain, application, ports and extension contracts | 35 | 17 |
| src/domain/SvgDocument.ts | kernel | Domain, application, ports and extension contracts | 89 | 59 |
| src/domain/Text.ts | kernel | Domain, application, ports and extension contracts | 20 | 10 |
| src/infrastructure/LocalDocumentStore.ts | kernel | Domain, application, ports and extension contracts | 31 | 11 |
| src/infrastructure/SvgCodec.ts | kernel | Domain, application, ports and extension contracts | 113 | 69 |
| src/infrastructure/SvgTransform.ts | kernel | Domain, application, ports and extension contracts | 44 | 24 |
| src/main.ts | assembly | Composition and startup | 7 | 1 |

## Complexity delta by file

| File | final | target | Δ |
|---|---:|---:|---:|
| plugins/builtin-commands/BuiltinCommandsPlugin.ts | 0 | 25 | 25 |
| plugins/builtin-commands/SimpleCommand.ts | 0 | 2 | 2 |
| plugins/builtin-commands/index.ts | 0 | 0 | 0 |
| plugins/builtin-shapes/BuiltinShapesPlugin.ts | 0 | 7 | 7 |
| plugins/builtin-shapes/Circle.ts | 0 | 6 | 6 |
| plugins/builtin-shapes/Ellipse.ts | 0 | 6 | 6 |
| plugins/builtin-shapes/Line.ts | 0 | 6 | 6 |
| plugins/builtin-shapes/Rect.ts | 0 | 6 | 6 |
| plugins/builtin-shapes/StandardShapeProvider.ts | 0 | 11 | 11 |
| plugins/builtin-shapes/Text.ts | 0 | 10 | 10 |
| plugins/builtin-shapes/index.ts | 0 | 0 | 0 |
| plugins/command-dir/index.ts | 0 | 11 | 11 |
| plugins/command-stats/index.ts | 0 | 6 | 6 |
| plugins/shape-box/BoxAttributeHandler.ts | 0 | 10 | 10 |
| plugins/shape-box/BoxPart.ts | 0 | 12 | 12 |
| plugins/shape-box/BoxShape.ts | 0 | 20 | 20 |
| plugins/shape-box/BoxShapeProvider.ts | 0 | 9 | 9 |
| plugins/shape-box/index.ts | 0 | 1 | 1 |
| plugins/tree-box-label/BoxTypeLabelDecorator.ts | 0 | 3 | 3 |
| plugins/tree-box-label/index.ts | 0 | 1 | 1 |
| plugins/tree-modified-star/ModifiedStarDecorator.ts | 0 | 13 | 13 |
| plugins/tree-modified-star/index.ts | 0 | 1 | 1 |
| src/application/CommandHistory.ts | 8 | 0 | -8 |
| src/application/DocumentFormatter.ts | 19 | 0 | -19 |
| src/application/Editor.ts | 19 | 0 | -19 |
| src/application/HistoryEntry.ts | 5 | 0 | -5 |
| src/application/InputNumber.ts | 1 | 0 | -1 |
| src/application/commands/AddToCommand.ts | 2 | 0 | -2 |
| src/application/commands/BackCommand.ts | 2 | 0 | -2 |
| src/application/commands/Command.ts | 0 | 0 | 0 |
| src/application/commands/CreateCommand.ts | 3 | 0 | -3 |
| src/application/commands/DeleteCommand.ts | 2 | 0 | -2 |
| src/application/commands/FrontCommand.ts | 2 | 0 | -2 |
| src/application/commands/GroupCommand.ts | 2 | 0 | -2 |
| src/application/commands/MoveCommand.ts | 2 | 0 | -2 |
| src/application/commands/ScaleCommand.ts | 2 | 0 | -2 |
| src/application/commands/SetCommand.ts | 2 | 0 | -2 |
| src/application/commands/UngroupCommand.ts | 2 | 0 | -2 |
| src/application/ports/DocumentStore.ts | 0 | 0 | 0 |
| src/assembly/ConfiguredAssembly.ts | 0 | 2 | 2 |
| src/assembly/DefaultAssembly.ts | 0 | 13 | 13 |
| src/assembly/PluginPipeline.ts | 0 | 53 | 53 |
| src/assembly/loader/ConfigLoader.ts | 0 | 57 | 57 |
| src/cli/Arguments.ts | 15 | 0 | -15 |
| src/cli/CommandDispatcher.ts | 32 | 0 | -32 |
| src/cli/Repl.ts | 6 | 0 | -6 |
| src/cli/Tokenizer.ts | 17 | 0 | -17 |
| src/domain/Circle.ts | 6 | 0 | -6 |
| src/domain/Ellipse.ts | 6 | 0 | -6 |
| src/domain/Group.ts | 26 | 0 | -26 |
| src/domain/Line.ts | 6 | 0 | -6 |
| src/domain/Rect.ts | 6 | 0 | -6 |
| src/domain/Shape.ts | 35 | 0 | -35 |
| src/domain/ShapeFactory.ts | 17 | 0 | -17 |
| src/domain/SvgDocument.ts | 59 | 0 | -59 |
| src/domain/Text.ts | 10 | 0 | -10 |
| src/infrastructure/LocalDocumentStore.ts | 11 | 0 | -11 |
| src/infrastructure/SvgCodec.ts | 69 | 0 | -69 |
| src/infrastructure/SvgTransform.ts | 24 | 0 | -24 |
| src/kernel/application/CommandHistory.ts | 0 | 8 | 8 |
| src/kernel/application/DocumentFormatter.ts | 0 | 23 | 23 |
| src/kernel/application/Editor.ts | 0 | 31 | 31 |
| src/kernel/application/HistoryEntry.ts | 0 | 5 | 5 |
| src/kernel/application/InputNumber.ts | 0 | 1 | 1 |
| src/kernel/application/operations/AddToOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/BackOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/CreateOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/DeleteOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/EditOperation.ts | 0 | 0 | 0 |
| src/kernel/application/operations/FrontOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/GroupOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/MoveOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/ScaleOperation.ts | 0 | 2 | 2 |
| src/kernel/application/operations/SetOperation.ts | 0 | 7 | 7 |
| src/kernel/application/operations/UngroupOperation.ts | 0 | 2 | 2 |
| src/kernel/cli/Arguments.ts | 0 | 15 | 15 |
| src/kernel/cli/CommandDispatcher.ts | 0 | 9 | 9 |
| src/kernel/cli/Repl.ts | 0 | 6 | 6 |
| src/kernel/cli/Tokenizer.ts | 0 | 17 | 17 |
| src/kernel/domain/Group.ts | 0 | 29 | 29 |
| src/kernel/domain/Shape.ts | 0 | 37 | 37 |
| src/kernel/domain/SvgDocument.ts | 0 | 60 | 60 |
| src/kernel/extension-points/AttributeHandler.ts | 0 | 0 | 0 |
| src/kernel/extension-points/Command.ts | 0 | 0 | 0 |
| src/kernel/extension-points/PluginContext.ts | 0 | 0 | 0 |
| src/kernel/extension-points/PluginModule.ts | 0 | 0 | 0 |
| src/kernel/extension-points/ShapeProvider.ts | 0 | 0 | 0 |
| src/kernel/extension-points/TreeDecorator.ts | 0 | 0 | 0 |
| src/kernel/infrastructure/FsDirectoryAdapter.ts | 0 | 5 | 5 |
| src/kernel/infrastructure/LocalDocumentStore.ts | 0 | 12 | 12 |
| src/kernel/infrastructure/SvgCodec.ts | 0 | 86 | 86 |
| src/kernel/infrastructure/SvgTransform.ts | 0 | 24 | 24 |
| src/kernel/ports/DirectoryReader.ts | 0 | 0 | 0 |
| src/kernel/ports/DocumentStore.ts | 0 | 0 | 0 |
| src/kernel/registries/AttributeHandlerRegistry.ts | 0 | 25 | 25 |
| src/kernel/registries/CommandRegistry.ts | 0 | 7 | 7 |
| src/kernel/registries/DuplicateRegistrationError.ts | 0 | 1 | 1 |
| src/kernel/registries/KernelRegistries.ts | 0 | 6 | 6 |
| src/kernel/registries/ShapeRegistry.ts | 0 | 22 | 22 |
| src/kernel/registries/TreeDecoratorRegistry.ts | 0 | 14 | 14 |
| src/main.ts | 1 | 6 | 5 |
| **Total** | | | **346** |
