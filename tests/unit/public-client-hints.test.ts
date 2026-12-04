import { describe, expect, it } from 'vitest';

import config from '../../next.config';

describe('public theme rendering', () => {
  it('keeps Payload critical theme hints on admin without restarting public navigations', async () => {
    const rules = await config.headers?.();
    const critical = rules?.filter((rule) =>
      rule.headers.some((header) => header.key === 'Critical-CH'),
    );
    expect(critical).toHaveLength(1);
    expect(critical?.[0]?.source).toBe('/admin/:path*');
    expect(
      rules?.some(
        (rule) =>
          rule.source === '/:path*' &&
          rule.headers.some((header) => header.key === 'X-Content-Type-Options'),
      ),
    ).toBe(true);
  });
});
