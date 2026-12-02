import { z } from 'zod';

import type { Access } from 'payload';

const settingsEditor = z.object({ roles: z.array(z.string()) });

export function canEditSiteSettings(user: unknown): boolean {
  const parsed = settingsEditor.safeParse(user);
  return parsed.success && parsed.data.roles.some((role) => role === 'admin' || role === 'artist');
}

export const editSiteSettings: Access = ({ req }) => canEditSiteSettings(req.user);
