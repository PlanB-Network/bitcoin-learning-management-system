import { cn } from '@blms/ui';
import { cva } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { ImQuotesLeft, ImQuotesRight } from 'react-icons/im';
import { academy } from '#src/brands/academy.ts';
import { bookQuoteStyle } from '#src/features/quotes/quote-style.ts';

const blockquoteRendererVariants = cva(
  'text-center subtitle-small-med-14px md:subtitle-medium-med-16px py-2.5 mx-4 md:mx-8 whitespace-pre-line break-words max-w-[736px]',
  {
    variants: {
      mode: {
        dark: '!text-white',
        light: '!text-black',
      },
    },
  },
);

const quoteVariants = cva('', {
  variants: {
    mode: {
      dark: '!text-white',
      light: '!text-black',
    },
  },
});

export const BlockquoteRenderer = ({
  children,
  mode,
}: {
  children: ReactNode | Iterable<ReactNode>;
  mode: 'light' | 'dark';
}) => {
  // The academy chooses the quote (`quoteStyle`); Plan ₿'s below.
  if (academy.features.quoteStyle === 'book') {
    return (
      <blockquote
        className="break-words [&>p]:my-0 [&>p+p]:mt-2"
        style={bookQuoteStyle(mode)}
      >
        {children}
      </blockquote>
    );
  }

  const filteredChildren = Array.isArray(children)
    ? children.slice(1, -1).map((child) => {
        if (child?.props?.node && child.props.node.tagName === 'p') {
          return child.props.children;
        }
        return child === '\n' ? '\n\n' : child;
      })
    : children;

  return (
    <section className="max-w-[calc(736px+80px)]">
      <ImQuotesLeft size={35} className={quoteVariants({ mode })} />
      <div>
        <blockquote className={blockquoteRendererVariants({ mode })}>
          {filteredChildren}
        </blockquote>
      </div>
      <ImQuotesRight
        size={35}
        className={cn('ml-auto', quoteVariants({ mode }))}
      />
    </section>
  );
};
