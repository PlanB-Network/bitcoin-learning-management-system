import type { Dependencies } from '../../dependencies.js';
import { getCourseSourcesChaptersQuery } from '../queries/get-course-sources-chapters.js';
import {
  type CourseSources,
  chapterIdsByTitle,
  courseSourcesFile,
  readCourseSources,
} from '../sources/course-sources.js';
import { readSourcesFile } from '../sources/sources-file-cache.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The verified facts of a course (`courses/<index>/sources/sources.yml`),
 * read from the content clone the sync keeps (`contentDirectory`, from
 * `computeSyncDirectory` of `@blms/github`), parsed once per version of the
 * file, for the sources course tab. Null when the course, the file or a
 * readable entry is missing: the tab then hides the block. An error is
 * logged and also gives null.
 */
export const createGetCourseSources = (
  { postgres }: Pick<Dependencies, 'postgres'>,
  contentDirectory: string,
  readFile: (file: string) => Promise<unknown> = readSourcesFile,
) => {
  return async ({
    courseId,
  }: {
    courseId: string;
  }): Promise<CourseSources | null> => {
    if (!UUID.test(courseId)) return null;
    try {
      const rows = await postgres.exec(getCourseSourcesChaptersQuery(courseId));
      const courseIndex = rows[0]?.courseIndex;
      if (!courseIndex) return null;

      const file = courseSourcesFile(contentDirectory, courseIndex);
      if (!file) return null;
      const data = await readFile(file);
      if (data === null) return null;
      return readCourseSources(data, courseIndex, chapterIdsByTitle(rows));
    } catch (error) {
      console.error(
        `[sources] Failed to read the sources of course ${courseId}:`,
        error,
      );
      return null;
    }
  };
};
