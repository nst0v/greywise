import { describe, expect, it } from 'vitest';

import { userWriteSchema } from '../src/modules/identity/model';
import { mediaMetadataSchema } from '../src/modules/uploads/metadata';

describe('identity write validation', () => {
  it('accepts portal roles and ignores a blank unchanged password', () => {
    expect(
      userWriteSchema.safeParse({
        email: 'staff@example.invalid',
        roles: ['fan', 'artist'],
        password: '',
      }).success,
    ).toBe(true);
  });
  it.each([{ email: 'bad' }, { roles: [] }, { roles: ['owner'] }, { password: 'short' }])(
    'rejects invalid account changes',
    (data) => {
      expect(userWriteSchema.safeParse(data).success).toBe(false);
    },
  );
});

describe('localized media metadata', () => {
  it('accepts active-locale and all-locale descriptions', () => {
    expect(mediaMetadataSchema.safeParse({ alt: 'Image description' }).success).toBe(true);
    expect(mediaMetadataSchema.safeParse({ alt: { ru: 'Описание', uk: 'Опис' } }).success).toBe(
      true,
    );
  });
  it.each([{ alt: '' }, { alt: '   ' }, { alt: null }, { alt: { uk: '' } }])(
    'rejects unusable descriptions',
    (data) => {
      expect(mediaMetadataSchema.safeParse(data).success).toBe(false);
    },
  );
});
