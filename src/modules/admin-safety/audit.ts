import { extractJWT } from 'payload';

import { auditAuth } from '@/modules/auth/audit';
import { readSessionClaims } from '@/modules/auth/claims';

import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload';

async function record(req: PayloadRequest, slug: string, id: string | number, operation: string) {
  if (slug === 'authAuditLogs' || !req.user) return;
  const claims = readSessionClaims(extractJWT({ headers: req.headers, payload: req.payload }));
  if (!claims?.impersonatedBy || claims.id !== req.user.id) return;
  await auditAuth(
    req.payload,
    claims.impersonatedBy,
    'impersonationAction',
    { targetId: req.user.id, collection: slug, documentId: id, operation },
    req,
  );
}
export const auditImpersonatedChange: CollectionAfterChangeHook = async ({
  req,
  collection,
  doc,
  operation,
}) => {
  await record(req, collection.slug, String(doc.id), operation);
  return doc;
};
export const auditImpersonatedDelete: CollectionAfterDeleteHook = async ({
  req,
  collection,
  doc,
}) => {
  await record(req, collection.slug, String(doc.id), 'delete');
  return doc;
};
