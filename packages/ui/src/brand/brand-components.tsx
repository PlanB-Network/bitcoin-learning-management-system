import type { CSSProperties } from 'react';

import { cn } from '../lib/utils.ts';
import { brand } from './brand.ts';

/** The brand logo (replaces every inline Plan ₿ Academy logo). */
const BrandLogo = ({
  variant = 'black',
  className,
  alt = brand.siteName,
}: {
  variant?: 'black' | 'white';
  className?: string;
  alt?: string;
}) => <img src={brand.logo[variant]} alt={alt} className={className} />;

/**
 * Where a learner is on a progress bar. The caller places and sizes it; the
 * brand decides what it is (Plan ₿ Academy: the orange pill).
 */
const ProgressMarker = ({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) => {
  const marker = brand.progressMarker;
  if (marker.kind === 'none') return null;
  if (marker.kind === 'image') {
    return <img src={marker.src} alt="" className={className} style={style} />;
  }
  return (
    <span
      aria-hidden
      className={cn('flex justify-center items-center', className)}
      style={style}
    >
      <span
        className="block h-full min-h-4"
        style={{ width: 4, borderRadius: 9999, background: marker.color }}
      />
    </span>
  );
};

export { BrandLogo, ProgressMarker };
