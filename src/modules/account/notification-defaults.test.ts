import { describe, expect, it } from 'vitest';

import { accountNotificationEnabled } from './notification-defaults';

describe('onboarding notification defaults', () => {
  it('keeps important email enabled while selected music stays in-app', () => {
    expect(accountNotificationEnabled('order', 'email', [], false)).toBe(true);
    expect(accountNotificationEnabled('dunning', 'email', [], false)).toBe(true);
    expect(accountNotificationEnabled('release', 'email', ['music'], false)).toBe(false);
    expect(accountNotificationEnabled('release', 'inApp', ['music'], false)).toBe(true);
    expect(accountNotificationEnabled('event', 'inApp', ['music'], false)).toBe(false);
  });
  it('requires an enabled bot link and honors an explicit legacy opt-out', () => {
    expect(
      accountNotificationEnabled('release', 'telegram', ['music'], false, {
        email: true,
        telegram: true,
      }),
    ).toBe(false);
    expect(accountNotificationEnabled('release', 'telegram', ['music'], true)).toBe(true);
    expect(
      accountNotificationEnabled('order', 'email', [], true, { email: false, telegram: false }),
    ).toBe(false);
    expect(
      accountNotificationEnabled('order', 'telegram', [], true, { email: false, telegram: false }),
    ).toBe(false);
  });
});
