import 'server-only';

import {
  birthDateSchema,
  storedInstagramSchema,
  storedTelegramHandleSchema,
} from './personal-data';

import type { ProfileInput } from './service';
import type { User } from '@/payload-types';
import type { Payload, Where } from 'payload';

type Details = Pick<User, 'privacy' | 'instagram' | 'telegramHandle' | 'birthDate' | 'gender'>;
type PublicDetails = {
  instagram?: string;
  telegramHandle?: string;
  birthday?: string;
  gender?: 'male' | 'female';
};

export function profileVisibility({
  privacy,
  instagram,
  telegramHandle,
  birthDate,
  gender,
}: Details) {
  return {
    showInstagram:
      privacy?.showInstagram === true && storedInstagramSchema.safeParse(instagram).success,
    showTelegramHandle:
      privacy?.showTelegramHandle === true &&
      storedTelegramHandleSchema.safeParse(telegramHandle).success,
    showBirthDate: privacy?.showBirthDate === true && birthDateSchema.safeParse(birthDate).success,
    showGender: privacy?.showGender === true && (gender === 'male' || gender === 'female'),
  };
}

export function mergeProfilePrivacy(
  user: Details,
  patch: ProfileInput,
): Pick<User, 'privacy'> | null {
  const { instagram, telegramHandle, gender, visibility } = patch;
  // Changing a handle requires a new opt-in, even for an already public account.
  const changes = {
    ...patch.privacy,
    ...(instagram !== undefined && instagram !== user.instagram ? { showInstagram: false } : {}),
    ...(telegramHandle !== undefined && telegramHandle !== user.telegramHandle
      ? { showTelegramHandle: false }
      : {}),
    ...(gender === 'unspecified' ? { showGender: false } : {}),
    ...visibility,
  };
  if (!Object.keys(changes).length) return {};
  const privacy = { ...user.privacy, ...changes };
  const valid = profileVisibility({ ...user, ...patch, privacy });
  if (
    (visibility?.showInstagram && !valid.showInstagram) ||
    (visibility?.showTelegramHandle && !valid.showTelegramHandle) ||
    (visibility?.showBirthDate && !valid.showBirthDate) ||
    (visibility?.showGender && !valid.showGender)
  )
    return null;
  return { privacy: { ...privacy, ...valid } };
}

export async function readPublicDetails(
  payload: Payload,
  user: Pick<User, 'id' | 'privacy'>,
  publicProfile: Where,
): Promise<PublicDetails | null> {
  const select: Partial<Record<keyof Details, true>> = {};
  if (user.privacy?.showInstagram === true) select.instagram = true;
  if (user.privacy?.showTelegramHandle === true) select.telegramHandle = true;
  if (user.privacy?.showBirthDate === true) select.birthDate = true;
  if (user.privacy?.showGender === true) select.gender = true;
  if (!Object.keys(select).length) return {};

  // Recheck the public account and its permissions in the same read as the opted-in fields.
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    select: { privacy: true, ...select },
    where: { and: [{ id: { equals: user.id } }, publicProfile] },
  });
  const current: (Details & Pick<User, 'id'>) | undefined = result.docs[0];
  if (!current || current.id !== user.id || current.privacy?.publicProfile !== true) return null;
  const visible = profileVisibility(current);
  const fields: PublicDetails = {};
  if (select.instagram && visible.showInstagram && current.instagram)
    fields.instagram = current.instagram;
  if (select.telegramHandle && visible.showTelegramHandle && current.telegramHandle)
    fields.telegramHandle = current.telegramHandle;
  if (select.birthDate && visible.showBirthDate && current.birthDate)
    fields.birthday = current.birthDate.slice(5);
  if (select.gender && visible.showGender && current.gender && current.gender !== 'unspecified')
    fields.gender = current.gender;
  return fields;
}
