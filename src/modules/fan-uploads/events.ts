import { isStaff } from '@/access';
import { onDomainEvent } from '@/lib/events';
import { relationId } from '@/modules/public-content/sanitize';

let registered = false;
export function registerFanUploadListeners() {
  if (registered) return;
  registered = true;
  onDomainEvent(async (event) => {
    if (event.type !== 'record.changed' || event.collection !== 'fanUploads') return;
    const status = event.doc.status;
    if (
      event.req.context.safetyMutation !== true &&
      status === 'rejected' &&
      event.previousDoc?.status !== 'rejected' &&
      !event.doc.deletedAt &&
      isStaff(event.req.user) &&
      event.req.user &&
      typeof event.doc.rejectedReason === 'string' &&
      event.doc.rejectedReason
    ) {
      await event.req.payload.create({
        collection: 'moderationActions',
        req: event.req,
        overrideAccess: false,
        depth: 0,
        data: {
          moderator: event.req.user.id,
          targetUser: relationId(event.doc.author),
          targetCollection: 'fanUploads',
          targetId: Number(event.id),
          action: 'hide',
          reason: event.doc.rejectedReason,
        },
      });
    }

    if (
      status === 'approved' &&
      event.doc.editorPick === true &&
      event.previousDoc?.editorPick !== true &&
      !event.doc.deletedAt &&
      !event.doc.isAdult
    )
      await event.req.payload.jobs.queue({
        task: 'fan-upload-notify',
        input: { uploadId: Number(event.id), kind: 'editorPick' },
        req: event.req,
        overrideAccess: true,
      });
    if (
      (status === 'approved' || status === 'rejected') &&
      status !== event.previousDoc?.status &&
      !event.doc.deletedAt
    )
      await event.req.payload.jobs.queue({
        task: 'fan-upload-notify',
        input: { uploadId: Number(event.id), kind: status },
        req: event.req,
        overrideAccess: true,
      });
  });
}
