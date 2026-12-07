/**
 * The top of the page, at once: the course page's bars are fixed, so
 * scrolling a tab's content into view would leave its top under them. Used
 * by every added course tab when it opens, and by the exam on each step.
 */
export const scrollPageToTop = (): void => {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  } catch {
    window.scrollTo(0, 0);
  }
};
