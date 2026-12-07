import { z } from 'zod';

// The sources of a course (`courses/<index>/sources/sources.yml` in
// the content repository), as `content.getCourseSources` returns them.

export const courseSourceRefSchema = z.object({
  title: z.string(),
  author: z.string().nullable(),
  date: z.string().nullable(),
  url: z.string().nullable(),
  reference: z.string().nullable(),
  type: z.enum(['primary', 'secondary']).nullable(),
});

export const courseSourceEntrySchema = z.object({
  chapter: z.string(),
  chapterId: z.string().nullable(),
  passage: z.string().nullable(),
  claim: z.string(),
  status: z.enum(['verified', 'corrected', 'attributed', 'disputed']),
  before: z.string().nullable(),
  sources: z.array(courseSourceRefSchema),
  note: z.string().nullable(),
  checked: z.string().nullable(),
});

export const courseSourcesSchema = z.object({
  courseIndex: z.string(),
  entries: z.array(courseSourceEntrySchema),
});
