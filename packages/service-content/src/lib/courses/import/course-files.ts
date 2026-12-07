/**
 * Which files of a course folder the sync reads.
 *
 * A course folder holds `course.yml` and one markdown file per language
 * (`fr.md`, `en.md`, `presentation.md`). Assets, quizzes and assignments are
 * handled elsewhere. Anything else (an extra data file, an unknown subfolder)
 * belongs to a tool the LMS does not know: it is skipped, not parsed as a
 * language, so one unknown file cannot fail the course.
 */
export const isCourseContentFile = (path: string): boolean => {
  const parts = path.split('/');

  // Expecting exactly "courses/<slug>/<file>"
  if (parts.length !== 3 || parts[0].toLowerCase() !== 'courses') {
    return false;
  }

  const file = parts[2].toLowerCase();
  return file === 'course.yml' || file.endsWith('.md');
};
