import { cn, ProgressMarker } from '@blms/ui';

export interface ProgressBarProps {
  courseCompletedChapters: number;
  courseTotalChapters: number;
}

export const ProgressBar = ({
  courseCompletedChapters,
  courseTotalChapters,
}: ProgressBarProps) => {
  const filledRectangles = courseCompletedChapters;

  return (
    <>
      <div className="flex gap-0.5 max-md:hidden w-full max-w-[590px]">
        {Array.from({ length: courseTotalChapters }).map((_, index) => {
          const isFilled = index < filledRectangles;
          const isFirstRectangle = index === 0;
          const isLastRectangle = index === courseTotalChapters - 1;

          return (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: explanation
              key={index}
              className={cn(
                'relative h-2 flex justify-end items-center',
                isFilled ? 'bg-orange-500' : 'bg-orange-100',
                isFirstRectangle && 'rounded-l',
                isLastRectangle && 'rounded-r',
              )}
              style={{ width: `${100 / courseTotalChapters}%` }}
            >
              {index === filledRectangles - 1 && (
                <ProgressMarker
                  className={cn('absolute min-w-3 w-3 -right-1 z-10')}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="w-full md:hidden relative h-2 bg-orange-100 rounded flex items-center mb-7">
        <div
          className="bg-orange-500 h-full rounded"
          style={{
            width: `${(courseCompletedChapters / courseTotalChapters) * 100}%`,
          }}
        />
        <ProgressMarker
          className={cn(
            'absolute z-10 aspect-auto min-w-3 w-3',
            courseCompletedChapters / courseTotalChapters > 1 && 'hidden',
          )}
          style={{
            left: `${(courseCompletedChapters / courseTotalChapters) * 100 - 2}%`,
          }}
        />
      </div>
    </>
  );
};
