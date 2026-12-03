import type { Payload, PayloadRequest } from 'payload';

export async function auditAuth(
  payload: Payload,
  userId: number,
  action: string,
  details: Record<string, string | number | boolean> = {},
  req?: PayloadRequest,
) {
  await payload.create({
    collection: 'authAuditLogs',
    data: { user: userId, action, details },
    overrideAccess: true,
    req,
    depth: 0,
  });
}
