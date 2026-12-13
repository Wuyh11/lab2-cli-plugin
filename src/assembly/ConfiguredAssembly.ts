import type { AssemblyOptions } from './DefaultAssembly.js';
import { DefaultAssembly } from './DefaultAssembly.js';
import { ConfigLoader } from './loader/ConfigLoader.js';

export async function createConfiguredAssembly(configPath: string, options: AssemblyOptions = {}): Promise<DefaultAssembly> {
  const assembly = new DefaultAssembly({ ...options, includeBuiltins: false });
  const result = await new ConfigLoader(assembly.pipeline).load(configPath);
  if (!result.valid) {
    const fallback = new DefaultAssembly({ ...options, includeBuiltins: true });
    fallback.errors.unshift(...result.errors);
    return fallback;
  }
  assembly.errors.push(...result.errors);
  return assembly;
}
