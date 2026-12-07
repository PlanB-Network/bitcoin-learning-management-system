import { readFile, stat } from 'node:fs/promises';
import yaml from 'js-yaml';

import { MAX_SOURCES_BYTES } from './course-sources.js';

interface Entry {
  mtimeMs: number;
  size: number;
  /** The parsed YAML; null when the file could not be parsed. */
  data: unknown;
}

interface Options {
  /** Files kept parsed (least recently read dropped first). */
  maxEntries?: number;
  readText?: (file: string) => Promise<string>;
}

/**
 * A sources.yml read and parsed once per version of the file: the
 * cache is keyed by the file (one per course) and checked against its mtime
 * and size, so a sync that rewrites the file is seen on the next request.
 * Resolves to null when there is no file (the usual case: no log), when it
 * is too big, or when it is not YAML (logged once per version). Rejects only
 * when the file cannot be stat'ed or read for another reason.
 */
export const createSourcesFileCache = ({
  maxEntries = 64,
  readText = (file) => readFile(file, 'utf8'),
}: Options = {}) => {
  const entries = new Map<string, Entry>();

  const remember = (file: string, entry: Entry) => {
    entries.delete(file);
    entries.set(file, entry);
    for (const oldest of entries.keys()) {
      if (entries.size <= maxEntries) break;
      entries.delete(oldest);
    }
    return entry.data;
  };

  return async (file: string): Promise<unknown> => {
    const info = await stat(file).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
      throw error;
    });
    if (!info?.isFile()) return null;

    const known = entries.get(file);
    if (known?.mtimeMs === info.mtimeMs && known.size === info.size) {
      return remember(file, known);
    }

    const version = { mtimeMs: info.mtimeMs, size: info.size };
    if (info.size > MAX_SOURCES_BYTES) {
      console.warn(
        `[sources] ${file} is ${info.size} bytes (max ${MAX_SOURCES_BYTES}): ignored`,
      );
      return remember(file, { ...version, data: null });
    }
    const content = await readText(file);
    try {
      return remember(file, { ...version, data: yaml.load(content) ?? null });
    } catch (error) {
      console.error(`[sources] ${file} is not valid YAML:`, error);
      return remember(file, { ...version, data: null });
    }
  };
};

/** The process-wide cache the API reads through. */
export const readSourcesFile = createSourcesFileCache();
