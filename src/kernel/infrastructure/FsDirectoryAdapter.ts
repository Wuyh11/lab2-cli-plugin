import { readdir } from 'node:fs/promises';
import type { DirectoryEntry, DirectoryEntryKind, DirectoryReader } from '../ports/DirectoryReader.js';

export class FsDirectoryAdapter implements DirectoryReader {
  async readEntries(directoryPath: string): Promise<readonly DirectoryEntry[]> {
    const entries = await readdir(directoryPath, { withFileTypes: true });
    return entries.map(entry => {
      let kind: DirectoryEntryKind = 'other';
      if (entry.isDirectory()) kind = 'directory';
      else if (entry.isFile()) kind = 'file';
      else if (entry.isSymbolicLink()) kind = 'symlink';
      return { name: entry.name, kind };
    });
  }
}
