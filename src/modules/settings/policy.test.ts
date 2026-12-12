import { describe, expect, it } from 'vitest';

import { disabledPath, policyRouteEnabled, resolveSitePolicy } from './policy';
import { siteSettingsWriteSchema } from './validation';

describe('editable runtime policy', () => {
  it('hides questions and polls with all their details in both languages', () => {
    const policy = resolveSitePolicy({
      featureOverrides: [
        { feature: 'questions', enabled: false },
        { feature: 'polls', enabled: false },
      ],
    });
    expect(disabledPath('/ru/polls/12', policy)).toBe(true);
    expect(disabledPath('/uk/questions/42', policy)).toBe(true);
    expect(disabledPath('/uk/faq', policy)).toBe(false);
  });
  it('disables sections and descendants without enabling deployment-disabled features', () => {
    const policy = resolveSitePolicy({
      featureOverrides: [
        { feature: 'fans', enabled: false },
        { feature: 'adsPage', enabled: false },
        { feature: 'authVk', enabled: true },
      ],
    });
    expect(policyRouteEnabled('fanVideos', policy)).toBe(false);
    expect(policyRouteEnabled('press', policy)).toBe(false);
    expect(policy.features.authVk).toBe(false);
    expect(disabledPath('/ru/fans/contests/a', policy)).toBe(true);
    expect(disabledPath('/uk/press', policy)).toBe(true);
    expect(disabledPath('/uk/music', policy)).toBe(false);
    expect(disabledPath('/admin', policy)).toBe(false);
  });
  it('keeps content and purchased access when putting the site on pause', () => {
    expect(resolveSitePolicy({ maintenanceMode: true })).toMatchObject({
      maintenanceMode: true,
      features: { courses: true, vip: true },
    });
  });
  it('accepts localized media kit and rejects fractional money or unsafe links', () => {
    const valid = {
      adFormats: [{ title: { ru: 'Видео', uk: 'Відео' }, currency: 'EUR', amount: 10000 }],
      maintenanceMessage: { ru: 'До скорого', uk: 'До зустрічі' },
    };
    expect(siteSettingsWriteSchema.safeParse(valid).success).toBe(true);
    expect(
      siteSettingsWriteSchema.safeParse({
        adFormats: [{ title: 'Video', currency: 'EUR', amount: 1.5 }],
      }).success,
    ).toBe(false);
    expect(
      siteSettingsWriteSchema.safeParse({
        socialLinks: [{ label: 'x', url: 'javascript:alert(1)' }],
      }).success,
    ).toBe(false);
  });
});
