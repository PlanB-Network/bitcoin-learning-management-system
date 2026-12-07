import { sql } from '@blms/database';

/**
 * A course's index and the English titles of its chapters, to find
 * its sources file and tie each entry to its chapter. One row per English
 * chapter; one row with null chapter fields when the course has none.
 */
export const getCourseSourcesChaptersQuery = (courseId: string) => {
  return sql<
    { courseIndex: string; chapterId: string | null; title: string | null }[]
  >`
    SELECT c.index AS course_index, cl.chapter_id, cl.title
    FROM content.courses c
    LEFT JOIN content.course_chapters_localized cl
      ON cl.course_id = c.id AND cl.language = 'en'
    WHERE c.id = ${courseId}
  `;
};
