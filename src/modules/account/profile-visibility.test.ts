import { describe, expect, it } from 'vitest';

import { mergeProfilePrivacy } from './profile-visibility';
import { profileSchema } from './schemas';

const privacy = {
  publicProfile: true,
  showBadges: true,
  showUploads: false,
  showCity: true,
  hideActivity: false,
  leaderboardOptOut: true,
};
const visibility = {
  showInstagram: true,
  showTelegramHandle: true,
  showBirthDate: true,
  showGender: true,
};
const user = {
  instagram: 'test_photo',
  telegramHandle: 'test_chat',
  birthDate: '2000-02-29',
  gender: 'male',
  privacy: { ...privacy, ...visibility },
} as const;

describe('profile sharing preferences', () => {
  it.each([
    { visibility: { showInstagram: 1 } },
    { visibility: { showTelegramHandle: 'true' } },
    { visibility: { showGender: null } },
    { visibility: { showBirthYear: true } },
    { visibility: { publicProfile: true } },
    { privacy: { ...privacy, showGender: true } },
    { userId: 99, visibility },
  ])('rejects invalid values and fields outside their tab %#', (patch) => {
    expect(profileSchema.safeParse(patch).success).toBe(false);
  });

  it.each(Object.keys(visibility))('rejects %s without the corresponding value', (key) => {
    expect(mergeProfilePrivacy({}, { visibility: { [key]: true } })).toBeNull();
  });

  it('can share new values in the same save without changing the general privacy settings', () => {
    const patch = profileSchema.parse({
      instagram: '@Test_Photo',
      telegramHandle: '@Test_Chat',
      birthDate: user.birthDate,
      gender: user.gender,
      visibility,
    });
    expect(mergeProfilePrivacy({ privacy }, patch)).toEqual({ privacy: user.privacy });
  });

  it('merges only the submitted settings into the latest privacy state', () => {
    expect(mergeProfilePrivacy(user, { bio: 'Музика' })).toEqual({});
    expect(mergeProfilePrivacy(user, { visibility: { showBirthDate: false } })).toEqual({
      privacy: { ...user.privacy, showBirthDate: false },
    });
    const closed = { publicProfile: false, showBadges: true, showCity: true, showUploads: false };
    expect(mergeProfilePrivacy(user, { privacy: closed })).toEqual({
      privacy: { ...user.privacy, publicProfile: false },
    });
  });

  it('clears switches on removal and requires fresh permission for a replacement handle', () => {
    const clear = profileSchema.parse({
      instagram: ' ',
      telegramHandle: '',
      gender: 'unspecified',
    });
    expect(mergeProfilePrivacy(user, clear)).toEqual({
      privacy: {
        ...user.privacy,
        showInstagram: false,
        showTelegramHandle: false,
        showGender: false,
      },
    });
    const change = profileSchema.parse({ instagram: '@New_Photo', telegramHandle: '@Test_CHAT' });
    expect(mergeProfilePrivacy(user, change)).toEqual({
      privacy: { ...user.privacy, showInstagram: false },
    });
    expect(mergeProfilePrivacy(user, { ...change, visibility: { showInstagram: true } })).toEqual({
      privacy: user.privacy,
    });
    expect(mergeProfilePrivacy(user, { ...clear, visibility: { showGender: true } })).toBeNull();
  });
});
