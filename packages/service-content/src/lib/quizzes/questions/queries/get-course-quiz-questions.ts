import { sql } from '@blms/database';
import type { JoinedQuizQuestion } from '@blms/types';

interface Options {
  courseId: string;
  language: string;
}

/**
 * Every enabled quiz question of a course in one language, with its
 * answer, wrong answers and explanation: the pool of the course exam taken
 * in the browser (diploma without an account). Same columns as
 * `getCourseChapterQuizQuestionsQuery`, by course instead of chapter.
 */
export const getCourseQuizQuestionsQuery = ({
  courseId,
  language,
}: Options) => {
  return sql<JoinedQuizQuestion[]>`
    SELECT
      qq.*, qql.language, qql.question, qql.answer, qql.wrong_answers,
      qql.explanation, ARRAY[]::text[] AS tags
    FROM content.quiz_questions qq
    JOIN content.quiz_questions_localized qql ON qql.quiz_question_id = qq.id
    WHERE
      qq.course_id = ${courseId}
      AND qql.language = LOWER(${language})
      AND qq.disabled = false
    ORDER BY qq.id
  `;
};
