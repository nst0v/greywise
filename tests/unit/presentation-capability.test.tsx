import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { FirstPostHint } from '@/components/features/forum/first-post';

import presentation from '../../messages/ru/presentation.json';

const loginUrl = '/ru/auth/login?returnTo=%2Fru%2Fcommunity%3Fcompose%3D1';
function hint(id?: number, canPost = false) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ru" messages={{ presentation }}>
      <FirstPostHint
        viewer={{ id, canPost, isArtist: false, canModerate: false }}
        login={loginUrl}
        compose={() => undefined}
      />
    </NextIntlClientProvider>,
  );
}

describe('first-post presentation capability', () => {
  it('offers an optional, collapsed sign-in link to guests and a composer action to members', () => {
    const guest = hint();
    expect(guest).toContain('<details');
    expect(guest).not.toContain(' open=');
    expect(guest).toContain('href="/ru/auth/login?returnTo=%2Fru%2Fcommunity%3Fcompose%3D1"');
    const member = hint(8, true);
    expect(member).toContain(presentation.firstPostAction);
    expect(member).not.toContain('/auth/login');
  });

  it('does not offer composition to muted accounts', () => {
    expect(hint(8)).toBe('');
  });
});
