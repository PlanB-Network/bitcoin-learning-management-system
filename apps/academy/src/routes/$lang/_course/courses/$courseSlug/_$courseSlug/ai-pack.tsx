import { createFileRoute } from '@tanstack/react-router';
import { aiPack } from '#src/features/ai-pack/ai-pack.ts';
import { AiPackPage } from '#src/features/ai-pack/ai-pack-page.tsx';
import { featureTabRoute } from '#src/features/tab-route.tsx';

// The AI pack tab (src/features/ai-pack/ai-pack.ts), only
// when the academy's `aiPack` feature is on and the course has chapters
export const Route = createFileRoute(
  '/$lang/_course/courses/$courseSlug/_$courseSlug/ai-pack',
)({
  component: featureTabRoute(aiPack, AiPackPage),
});
