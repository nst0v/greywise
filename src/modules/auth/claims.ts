import { z } from 'zod';

const sessionClaimsSchema = z.object({
  id: z.number().int().positive(),
  collection: z.literal('users'),
  sid: z.string().min(1),
  sessionVersion: z.number().int().nonnegative(),
  exp: z.number().int(),
  remember: z.boolean().optional(),
  secondFactor: z.boolean().optional(),
  impersonatedBy: z.number().int().positive().optional(),
  actorSid: z.string().optional(),
  actorVersion: z.number().int().nonnegative().optional(),
});

// Read claims only after Payload has authenticated the signature and expiry.
export function readSessionClaims(token: string | null | undefined) {
  try {
    const body = token?.split('.')[1];
    if (!body) return null;
    return sessionClaimsSchema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
  } catch {
    return null;
  }
}
