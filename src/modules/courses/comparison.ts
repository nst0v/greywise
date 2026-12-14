import 'server-only';

import { env } from '@/lib/env';
import { getLevel, hasCourse } from '@/modules/entitlements';
import { contentViewer } from '@/modules/public-content/service';
import { getSitePolicy } from '@/modules/settings/runtime';

import { blogOffer } from './offers';

import type { PublicContent } from '@/modules/public-content/types';

export async function courseComparison(doc: PublicContent) {
  const [viewer, policy] = await Promise.all([contentViewer(), getSitePolicy()]);
  const [paidLevel, enrolled] = await Promise.all([
    getLevel(viewer.req),
    hasCourse(viewer.req, doc.id),
  ]);
  const checkout =
    env.PAYMENTS_MODE === 'test' &&
    !policy.maintenanceMode &&
    policy.features.account &&
    policy.features.courses;
  const offers = doc.tariffs.map((tariff) => {
    const offer = blogOffer(doc, tariff, {
      signedIn: Boolean(viewer.user),
      paidLevel,
      enrolled,
      checkout,
    });
    return { tariff, ...offer };
  });
  const account =
    enrolled && policy.features.account ? `/${doc.locale}/account/courses` : undefined;
  return { offers, account, waitlist: doc.status !== 'available' && !enrolled };
}
