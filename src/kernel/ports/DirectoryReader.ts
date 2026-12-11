export type DirectoryEntryKind = 'directory' | 'file' | 'symlink' | 'other';

export interface DirectoryEntry {
  readonly name: string;
  readonly kind: DirectoryEntryKind;
}

/** Abstract port for reading directory listings (Adapter pattern target for the `dir` plugin). */
export interface DirectoryReader {
  readEntries(directoryPath: string): Promise<readonly DirectoryEntry[]>;
}
