import { formatNameForURL } from '@blms/shared';
import { Navigate } from '@tanstack/react-router';
import { useContext } from 'react';
import { CourseContext } from '#src/providers/courseContext.tsx';

/**
 * Back to the course page: what a feature tab route shows when its tab does
 * not apply (option off, or nothing in the course for it).
 */
export const CourseHomeRedirect = () => {
  const { course } = useContext(CourseContext);
  if (!course) return null;
  return (
    <Navigate
      replace
      to={`/courses/${formatNameForURL(course.name)}-${course.id}`}
    />
  );
};
