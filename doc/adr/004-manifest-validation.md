# ADR 004: Plugin manifest validation and atomic registration

## Decision

Both assembly routes call `PluginPipeline`. Activation receives a staging context: its four registration methods collect entries without changing the live registries. After activation completes, the pipeline compares the registered names with the package's `contributes` arrays for all four categories. Missing categories mean empty arrays. Names are sorted for comparison, so declaration order does not affect validation. The package `name` must match the plugin's exported `name`.

Only after the manifest matches does the pipeline check every staged name against the live registries, then commit in registration order. A failure discards the staged entries. If a registry rejects an entry during commit, the pipeline unregisters entries already committed by that plugin. Earlier plugins remain loaded. A duplicate within one plugin is rejected by the staging context.

Way A's built-in plugins use their package manifests. Way B reads each loaded module's nearest `package.json`; it resolves relative module paths against the config file's directory and bare package names through Node ESM resolution. It processes enabled entries in array order and passes `options` to `activate`. An invalid config starts the default built-ins. A valid config specifies the complete plugin set, including built-ins.

## Error policy

The loader reports each failure and continues with the next plugin. A missing entry module is `plugin not found`; a module that exists but fails evaluation, including a missing dependency, is `plugin failed to activate`. A missing default export has its own error. Manifest mismatches print sorted JSON objects for `declared` and `registered`, in the stable category order `shapes`, `commands`, `decorators`, `attributes`. Duplicate errors identify `category/name` exactly. Errors go to CLI stdout before the REPL starts.

## Consequences

An optional plugin cannot leave partial registrations behind. A valid config can intentionally omit built-ins, yielding only the listed commands and shapes. Plugin modules can still have side effects outside the registration context during evaluation or activation; the pipeline only guarantees registry rollback.
