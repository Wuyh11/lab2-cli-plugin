import type { PluginContext } from './PluginContext.js';

export interface PluginContributes {
  readonly shapes?: readonly string[];
  readonly commands?: readonly string[];
  readonly decorators?: readonly string[];
  readonly attributes?: readonly string[];
}

export interface PluginModule {
  readonly name: string;
  readonly contributes?: PluginContributes;
  activate(context: PluginContext, options?: Readonly<Record<string, unknown>>): void | Promise<void>;
}
