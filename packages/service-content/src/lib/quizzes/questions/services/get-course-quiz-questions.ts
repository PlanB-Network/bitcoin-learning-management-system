import type { Dependencies } from '../../../dependencies.js';
import { getCourseQuizQuestionsQuery } from '../queries/get-course-quiz-questions.js';

interface Options {
  courseId: string;
  language: string;
}

/** The course exam's question pool, for the diploma in the browser. */
export const createGetCourseQuizQuestions = ({ postgres }: Dependencies) => {
  return (options: Options) => {
    return postgres.exec(getCourseQuizQuestionsQuery(options));
  };
};
