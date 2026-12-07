import { createFileRoute } from '@tanstack/react-router';
import { book } from '#src/features/book/book.ts';
import { BookPage } from '#src/features/book/book-page.tsx';
import { featureTabRoute } from '#src/features/tab-route.tsx';

// The course book tab (src/features/book/book.ts), only for
// a course with chapters to print, when the academy's `book` feature is on
// (`featureTabRoute` sends back to the course otherwise)
export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/book',
)({
  component: featureTabRoute(book, BookPage),
});
