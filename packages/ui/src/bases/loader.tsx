import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

import { brand } from '../brand/brand.ts';
import { cn } from '../lib/utils.js';

const { loadingMark } = brand;

const loaderVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 mx-auto',
  {
    defaultVariants: {
      size: 'm',
    },
    variants: {
      size: {
        m: 'size-32 md:size-64',
        s: 'size-24 md:size-32',
        xl: 'size-48 md:size-64',
      },
    },
  },
);

interface LoaderProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof loaderVariants> {
  variant?: 'black' | 'orange';
}

const Loader = ({
  variant = 'orange',
  size,
  className,
  ...props
}: LoaderProps) => (
  <div className="text-center">
    <img
      src={variant === 'black' ? loadingMark.black : loadingMark.orange}
      alt="spinner"
      className={cn(loaderVariants({ size }), className)}
      {...props}
    />
  </div>
);

/** The loading mark at text size, inside a button or a line of text. */
const InlineLoader = ({
  variant = 'black',
  className,
}: {
  variant?: 'black' | 'orange';
  className?: string;
}) => (
  <img
    src={variant === 'black' ? loadingMark.black : loadingMark.orange}
    alt="spinner"
    className={cn('inline-block size-[1.25em] align-middle', className)}
  />
);

/** The full-screen mark while the app boots (same file as its boot screen). */
const BootLoader = () => (
  <img
    src={loadingMark.boot}
    className="w-[100px] absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
    alt="Loading"
  />
);

export { BootLoader, InlineLoader, Loader, loaderVariants };
