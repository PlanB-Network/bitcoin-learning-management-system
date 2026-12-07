import { cn, Image } from '@blms/ui';
import { TbChevronRight } from 'react-icons/tb';

/**
 * A book or film cover as on a shelf (feature `coverStyle: 'book'`):
 * the image in its own shape, a light shadow, no frame; title
 * and author · year always under it. Same props as Plan ₿'s `ResourceCard`,
 * which hands over to this card (`brand/cover-style.ts`).
 */
export interface BookCoverCardProps {
  imageSrc?: string | null;
  name: string;
  author?: string;
  year?: number | null;
  language?: string;
  className?: string;
}

export const BookCoverCard = (props: BookCoverCardProps) => (
  <div
    className={cn(
      'group w-full sm:w-[168px] flex sm:flex-col items-center sm:items-stretch gap-3 p-2 sm:p-0 rounded-xl max-sm:hover:bg-neutral-50',
      props.className,
    )}
  >
    <div className="shrink-0 w-14 sm:w-full sm:h-[240px] flex items-end justify-center">
      {props.imageSrc ? (
        <Image
          breakpoints={{ default: 200, sm: 400 }}
          className="max-h-full w-full sm:w-auto object-contain rounded-[3px] shadow-[0_6px_16px_rgba(0,0,0,0.22)] transition-transform duration-200 sm:group-hover:-translate-y-1"
          src={props.imageSrc}
          alt={props.name}
          loading="lazy"
        />
      ) : (
        <div className="w-full aspect-[2/3] rounded-[3px] bg-neutral-100" />
      )}
    </div>
    <div className="min-w-0 flex-1 flex flex-col gap-0.5 text-black sm:text-left">
      <span className="body-base-bold line-clamp-2 sm:group-hover:text-orange-500">
        {props.name}
      </span>
      {(props.author || props.year) && (
        <span className="body-small text-neutral-600 line-clamp-1">
          {props.author}
          {props.author && props.year ? ' · ' : ''}
          {props.year}
        </span>
      )}
    </div>
    <TbChevronRight className="text-neutral-300 sm:hidden shrink-0" size={20} />
  </div>
);
