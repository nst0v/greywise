import { describe, expect, it } from 'vitest';

import { staffWriteSchema } from '../src/modules/identity/validation';
import { mediaMetadataSchema } from '../src/modules/uploads/metadata';

describe('staff write validation', () => {
  it('accepts staff roles and ignores a blank unchanged password', () => {
    expect(
      staffWriteSchema.safeParse({
        email: 'staff@example.invalid',
        roles: ['artist'],
        password: '',
      }).success,
    ).toBe(true);
  });
  it.each([{ email: 'bad' }, { roles: [] }, { roles: ['fan'] }, { password: 'short' }])(
    'rejects invalid account changes',
    (data) => {
      expect(staffWriteSchema.safeParse(data).success).toBe(false);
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
