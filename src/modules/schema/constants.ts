export const roles = ['fan', 'vip', 'moderator', 'artist', 'admin'] as const;
export type Role = (typeof roles)[number];
export type Label = readonly [ru: string, uk: string];
export const label = ([ru, uk]: Label) => ({ ru, uk });
