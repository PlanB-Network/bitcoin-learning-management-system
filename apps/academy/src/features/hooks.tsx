import type { CourseChapterResponse } from '@blms/types';
import {
  type ComponentType,
  type LazyExoticComponent,
  lazy,
  type ReactNode,
  Suspense,
} from 'react';
import { LinkRenderer } from '#src/components/Markdown/Renderers/link-renderer.tsx';
import { FEATURES, findLinkUpgrade, getChapterTools } from './registry.ts';
import type { ChapterToolProps, LinkUpgradeProps } from './types.ts';

/**
 * The React side of the registry: what the upstream hook lines render.
 * Lazy components are built once per feature, at module load.
 */
const linkComponents = new Map<
  string,
  LazyExoticComponent<ComponentType<LinkUpgradeProps>>
>(
  FEATURES.flatMap((feature) =>
    feature.link ? [[feature.id, lazy(feature.link.load)] as const] : [],
  ),
);

const toolComponents = new Map<
  string,
  LazyExoticComponent<ComponentType<ChapterToolProps>>
>(
  FEATURES.flatMap((feature) =>
    feature.tool ? [[feature.id, lazy(feature.tool.load)] as const] : [],
  ),
);

/**
 * A chapter link: the feature component when a feature claims the URL,
 * otherwise upstream's `LinkRenderer`, unchanged.
 */
export const FeatureLink = ({
  href,
  children,
}: {
  href?: string;
  children?: ReactNode;
}) => {
  const plain = <LinkRenderer href={href}>{children}</LinkRenderer>;

  const upgrade = findLinkUpgrade(href);
  const Upgraded = upgrade ? linkComponents.get(upgrade.feature.id) : undefined;
  if (!href || !upgrade || !Upgraded) return plain;

  return (
    <Suspense fallback={plain}>
      <Upgraded href={href} params={upgrade.params}>
        {children}
      </Upgraded>
    </Suspense>
  );
};

/**
 * The right column of the chapter page: the tools that apply to this
 * chapter, or nothing. The column is hidden below 2xl (upstream layout);
 * the tool bar for laptop and phone is designed later.
 */
export const FeatureToolSlot = ({
  chapter,
}: {
  chapter: CourseChapterResponse;
}) => {
  const tools = getChapterTools(chapter);
  if (tools.length === 0) return null;

  return (
    <div className="mt-6 flex flex-col gap-4">
      {tools.map((feature) => {
        const Tool = toolComponents.get(feature.id);
        return Tool ? (
          <Suspense key={feature.id} fallback={null}>
            <Tool chapter={chapter} />
          </Suspense>
        ) : null;
      })}
    </div>
  );
};
