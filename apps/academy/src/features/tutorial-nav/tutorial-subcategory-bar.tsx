/**
 * The second bar of a tutorial (`features.tutorialNav: 'tabs'`): the
 * subcategories as tabs in
 * the look of the category bar above (underlined, orange when active),
 * drawn in PageLayout's `subNav` slot, the tutorial's subcategory active. A subcategory leads to `/tutorials/<category>#<subcategory>`, the
 * category page opens on it (`/fr/tutorials/wallet#desktop`). Nothing for a category without subcategories:
 * the active category tab above already leads back.
 */
import { formatNameForURL } from '@blms/shared';
import { cn } from '@blms/ui';
import { Link } from '@tanstack/react-router';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { activeSubcategory } from '#src/features/tutorial-nav/tutorial-nav.ts';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import { AppContext } from '#src/providers/context.tsx';
import {
  extractSubCategories,
  TUTORIALS_CATEGORIES,
} from '#src/services/utils.tsx';

export const TutorialSubcategoryBar = ({
  lang,
  category,
  subcategory,
}: {
  /** The interface language, as in the URL. */
  lang: string;
  /** The category of the tutorial, as in its URL. */
  category: string;
  /** The subcategory of the tutorial, as in its URL (slugged). */
  subcategory: string;
}) => {
  const { t } = useTranslation();
  const { tutorials } = useContext(AppContext);
  // the type and spacing of the category bar above, phone and desktop
  const isMobile = useSmaller('lg') || window.innerWidth < 1024;

  const tutorialCategory = TUTORIALS_CATEGORIES.find(
    (c) => c.name === category,
  );
  if (!tutorialCategory) return null;

  // As the category page: the subcategories that hold a tutorial, in order;
  // the category's whole list while the tutorials load.
  const subCategories: readonly string[] =
    tutorials && tutorials.length > 0
      ? extractSubCategories(
          tutorials.filter((tuto) => tuto.category === tutorialCategory.name),
          tutorialCategory.name,
        )
      : tutorialCategory.subcategories;
  if (subCategories.length === 0) return null;

  const current = activeSubcategory(
    subCategories,
    subcategory,
    formatNameForURL,
  );

  const label = (sub: string) => t([`tutorials.subCategories.${sub}`, sub]);

  return (
    <nav
      className={cn(
        'w-full h-full flex items-end overflow-x-auto overflow-y-hidden border-b border-neutral-100 bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        isMobile ? 'px-3 gap-4.5' : 'px-6 gap-6',
      )}
      aria-label={t(`tutorials.${tutorialCategory.name}.title`)}
    >
      {subCategories.map((sub) => {
        const isActive = sub === current;
        return (
          // With the language in the path: no redirect by the root route, the hash kept.
          <Link
            key={sub}
            to="/$lang/tutorials/$category"
            params={{ lang, category: tutorialCategory.name }}
            hash={sub}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex items-center relative pb-2 group text-nowrap shrink-0',
              isActive
                ? cn(
                    'text-neutral-1000',
                    isMobile ? 'body-base-bold' : 'label-strong',
                  )
                : cn(
                    'text-neutral-800 hover:text-neutral-1000',
                    isMobile ? 'body-base' : 'label',
                  ),
            )}
          >
            {label(sub)}
            <div
              className={cn(
                'absolute bottom-0 left-0 h-1 w-full rounded-full bg-orange-100 scale-x-0 group-hover:scale-x-100 transition-transform origin-center duration-75',
                isActive && 'scale-x-100 bg-orange-500',
              )}
            />
          </Link>
        );
      })}
    </nav>
  );
};
