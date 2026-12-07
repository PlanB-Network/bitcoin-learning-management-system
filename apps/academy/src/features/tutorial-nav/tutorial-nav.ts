/**
 * The navigation at the top of a tutorial (`features.tutorialNav`), read by
 * the tutorial page
 * (`routes/$lang/tutorials/$category/$subcategory.$tutorialSlug.tsx`).
 *
 * `'back'` is Plan ₿ Academy's: a "‹ Category" back link. `'tabs'`: the
 * category tab bar of the tutorials pages (the tutorial's category active,
 * by its path) and the category page's subcategory bar
 * (`tutorial-subcategory-bar.tsx`), the tutorial's subcategory active; a
 * subcategory leads to `/tutorials/<category>#<subcategory>`, which the
 * category page opens on that subcategory (it reads the hash, and writes it
 * on a switch).
 */

/**
 * The subcategory a tutorial URL names, among the category's: the URL holds
 * it slugged (`operating system` → `operating-system`), the bar the raw name.
 */
export const activeSubcategory = (
  subcategories: readonly string[],
  urlSubcategory: string,
  slug: (name: string) => string,
): string | undefined =>
  subcategories.find(
    (sub) => sub === urlSubcategory || slug(sub) === urlSubcategory,
  );
