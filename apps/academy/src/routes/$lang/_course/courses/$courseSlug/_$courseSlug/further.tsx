import { createFileRoute } from '@tanstack/react-router';
import { further } from '#src/features/further/further.ts';
import { FurtherPage } from '#src/features/further/further-page.tsx';
import { featureTabRoute } from '#src/features/tab-route.tsx';

// The further reading tab (src/features/further/further.ts),
// only when the academy's `furtherReading` feature is on and the course links to the
// academy's own pages
export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/further',
)({
  component: featureTabRoute(further, FurtherPage),
});
