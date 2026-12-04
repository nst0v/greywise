import { expect, it } from 'vitest';

import { readAuthJson } from '@/modules/auth/http';

it('bounds bilingual announcement JSON without rejecting valid long Cyrillic copy', async () => {
  const data = {
    ru: { title: 'Вечер'.repeat(40), body: 'Песня'.repeat(800) },
    uk: { title: 'Вечір'.repeat(40), body: 'Пісня'.repeat(800) },
  };
  const request = () =>
    new Request('https://portal.invalid', { method: 'POST', body: JSON.stringify(data) });
  await expect(readAuthJson(request())).rejects.toMatchObject({ status: 413 });
  await expect(readAuthJson(request(), 32768)).resolves.toEqual(data);
  await expect(
    readAuthJson(
      new Request('https://portal.invalid', { method: 'POST', body: 'a'.repeat(32769) }),
      32768,
    ),
  ).rejects.toMatchObject({ status: 413 });
});
