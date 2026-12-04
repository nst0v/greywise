import { z } from 'zod';

export const copyrightInput = z
  .object({
    kind: z.enum(['notice', 'counter']),
    originalReference: z.uuid().optional(),
    claimant: z.string().trim().min(2).max(160),
    email: z.email().max(254),
    contentUrl: z.url().max(2000),
    work: z.string().trim().min(10).max(4000),
    explanation: z.string().trim().min(10).max(4000),
    signature: z.string().trim().min(2).max(160),
    truthful: z.literal(true),
    locale: z.enum(['ru', 'uk']),
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'counter' && !data.originalReference)
      ctx.addIssue({ code: 'custom', path: ['originalReference'], message: 'reference_required' });
    const url = new URL(data.contentUrl);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password)
      ctx.addIssue({ code: 'custom', path: ['contentUrl'], message: 'invalid_url' });
  });
