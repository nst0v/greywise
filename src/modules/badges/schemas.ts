import { z } from 'zod';

export const badgeEventTypes = [
  'Registered',
  'PostCreated',
  'ReplyCreated',
  'ThreadCreated',
  'ReactionReceived',
  'ReactionGiven',
  'UploadApproved',
  'ContestEntered',
  'ContestWon',
  'SubscriptionActivated',
  'EventAttendanceVerified',
  'DailyVisit',
  'CoursePurchased',
  'CourseCompleted',
  'MerchOrderCompleted',
  'ReleaseDayListened',
  'FanOfMonth',
  'TopCommenter',
  'AvatarAdded',
  'InterestsPicked',
  'FanCamCreated',
  'FanMapPinPlaced',
  'InstagramHandleAdded',
  'TelegramHandleAdded',
  'XpEarned',
] as const;
export const badgeEventTypeSchema = z.enum(badgeEventTypes);
export type BadgeEventType = z.infer<typeof badgeEventTypeSchema>;

export type Criterion =
  | { type: 'counter'; event: BadgeEventType; threshold: number; windowDays?: number }
  | { type: 'streak'; event: BadgeEventType; days: number }
  | { type: 'firstN'; source: 'registration' | 'purchase'; count: number }
  | { type: 'manual' }
  | { type: 'composite'; allOf: Criterion[] };

const rawCriteriaSchema: z.ZodType<Criterion> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z
      .object({
        type: z.literal('counter'),
        event: badgeEventTypeSchema,
        threshold: z.number().int().min(1).max(1_000_000),
        windowDays: z.number().int().min(1).max(3660).optional(),
      })
      .strict(),
    z
      .object({
        type: z.literal('streak'),
        event: badgeEventTypeSchema.default('DailyVisit'),
        days: z.number().int().min(1).max(3660),
      })
      .strict(),
    z
      .object({
        type: z.literal('firstN'),
        source: z.enum(['registration', 'purchase']),
        count: z.number().int().min(1).max(1_000_000),
      })
      .strict(),
    z.object({ type: z.literal('manual') }).strict(),
    z
      .object({ type: z.literal('composite'), allOf: z.array(rawCriteriaSchema).min(1).max(8) })
      .strict(),
  ]),
);
function depth(value: unknown, remaining = 5): number {
  if (remaining === 0) return 5;
  if (!value || typeof value !== 'object') return 0;
  const children: unknown = Reflect.get(value, 'allOf');
  return Array.isArray(children)
    ? 1 + Math.max(0, ...children.map((child) => depth(child, remaining - 1)))
    : 1;
}
export const criteriaSchema = z
  .unknown()
  .refine((value) => depth(value) <= 4)
  .pipe(rawCriteriaSchema);

export const badgeFactSchema = z
  .object({
    key: z.string().min(1).max(240),
    userId: z.number().int().positive(),
    type: badgeEventTypeSchema,
    subjectCollection: z.string().min(1).max(80),
    subjectId: z.string().min(1).max(160),
    occurredAt: z.iso.datetime(),
    actorId: z.number().int().positive().optional(),
    revokedAt: z.iso.datetime().nullish(),
    data: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type BadgeFact = z.infer<typeof badgeFactSchema>;
export const badgeInputSchema = badgeFactSchema.extend({
  operation: z.enum(['grant', 'revoke']).default('grant'),
});
export type BadgeInput = z.input<typeof badgeInputSchema>;
