import { AuthAuditLogs } from './AuthAuditLogs';
import { BadgeEvents } from './BadgeEvents';
import { commerceCollections } from './commerce';
import { communityCollections } from './community';
import { contentCollections } from './content';
import { Media } from './Media';
import { PrivateMedia } from './PrivateMedia';
import { SocialAccounts } from './SocialAccounts';
import { Users } from './Users';

export const portalCollections = [
  Users,
  BadgeEvents,
  SocialAccounts,
  AuthAuditLogs,
  Media,
  PrivateMedia,
  ...contentCollections,
  ...commerceCollections,
  ...communityCollections,
];
