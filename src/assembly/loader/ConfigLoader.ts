import { readFile, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { PluginContributes, PluginModule } from '../../kernel/extension-points/PluginModule.js';
import type { PluginPipeline } from '../PluginPipeline.js';

interface ConfigEntry {
  readonly module: string;
  readonly enabled?: boolean;
  readonly options?: Readonly<Record<string, unknown>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPluginModule(value: unknown): value is PluginModule {
  return isRecord(value) && typeof value.name === 'string' && typeof value.activate === 'function';
}

function isEntry(value: unknown): value is ConfigEntry {
  return isRecord(value) && typeof value.module === 'string' && value.module.length > 0
    && (value.enabled === undefined || typeof value.enabled === 'boolean')
    && (value.options === undefined || isRecord(value.options));
}

function validContributes(value: unknown): value is PluginContributes {
  return isRecord(value) && ['shapes', 'commands', 'decorators', 'attributes'].every(key =>
    value[key] === undefined || (Array.isArray(value[key]) && value[key].every((name: unknown) => typeof name === 'string')));
}

async function nearestManifest(entryPath: string): Promise<{ name: string; contributes: PluginContributes }> {
  let directory = dirname(entryPath);
  for (;;) {
    try {
      const value: unknown = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
      if (!isRecord(value) || typeof value.name !== 'string' || !validContributes(value.contributes ?? {})) {
        throw new Error('invalid package manifest');
      }
      return { name: value.name, contributes: value.contributes ?? {} };
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    const parent = dirname(directory);
    if (parent === directory) throw new Error('package manifest not found');
    directory = parent;
  }
}

async function resolveDirectoryEntry(directory: string): Promise<string> {
  const manifestPath = join(directory, 'package.json');
  try {
    const raw: unknown = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (isRecord(raw) && typeof raw.main === 'string' && raw.main.length > 0) {
      const target = resolve(directory, raw.main);
      await stat(target);
      return target;
    }
  } catch {
    // Fall back to default index entry below.
  }
  for (const fallback of ['index.js', 'index.ts']) {
    const candidate = join(directory, fallback);
    try {
      await stat(candidate);
      return candidate;
    } catch {
      // Try next default entry filename.
    }
  }
  throw new Error('directory entry not found');
}

export class ConfigLoader {
  constructor(private readonly pipeline: PluginPipeline) {}

  async load(configPath: string): Promise<{ valid: boolean; errors: string[] }> {
    let entries: readonly ConfigEntry[];
    try {
      const config: unknown = JSON.parse(await readFile(configPath, 'utf8'));
      if (!isRecord(config) || !Array.isArray(config.plugins) || !config.plugins.every(isEntry)) {
        return { valid: false, errors: ['error: invalid plugin config'] };
      }
      entries = config.plugins;
    } catch {
      return { valid: false, errors: ['error: invalid plugin config'] };
    }

    const errors: string[] = [];
    for (const entry of entries) {
      if (entry.enabled === false) continue;
      const moduleName = entry.module;
      let url: string;
      try {
        if (moduleName.startsWith('.') || isAbsolute(moduleName)) {
          const resolvedPath = resolve(dirname(configPath), moduleName);
          const info = await stat(resolvedPath);
          const entryPath = info.isDirectory() ? await resolveDirectoryEntry(resolvedPath) : resolvedPath;
          url = pathToFileURL(entryPath).href;
        } else {
          url = import.meta.resolve(moduleName);
          await stat(fileURLToPath(url));
        }
      } catch {
        errors.push(`error: plugin not found: ${moduleName}`);
        continue;
      }

      let manifest: { name: string; contributes: PluginContributes };
      try {
        manifest = await nearestManifest(fileURLToPath(url));
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        errors.push(`error: plugin failed to activate: ${moduleName} (${reason})`);
        continue;
      }

      let loaded: Record<string, unknown>;
      try {
        loaded = await import(url) as Record<string, unknown>;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        errors.push(`error: plugin failed to activate: ${manifest.name} (${reason})`);
        continue;
      }
      if (!('default' in loaded)) {
        errors.push(`error: plugin has no default export: ${moduleName}`);
        continue;
      }
      const plugin = loaded.default;
      if (!isPluginModule(plugin)) {
        errors.push(`error: plugin failed to activate: ${manifest.name} (invalid default export)`);
        continue;
      }
      const error = await this.pipeline.load(plugin, { name: manifest.name, ...manifest.contributes }, entry.options);
      if (error) errors.push(error);
    }
    return { valid: true, errors };
  }
}
