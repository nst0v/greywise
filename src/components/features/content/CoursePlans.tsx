import { PlanCard, SectionShell } from '@/components/brand';
import { getLevel } from '@/modules/entitlements';
import { contentCopy } from '@/modules/public-content/copy';
import { checkoutUrl } from '@/modules/public-content/editorial';
import { contentViewer } from '@/modules/public-content/service';

import { BlogTariffs } from './BlogTariffs';
import { WaitlistForm } from './MutationButton';

import type { Locale } from '@/i18n/config';
import type { PublicContent } from '@/modules/public-content/types';

export async function CoursePlans({ doc, locale }: { doc: PublicContent; locale: Locale }) {
  if (doc.isBlogCourse) return <BlogTariffs doc={doc} />;
  const copy = contentCopy(locale);
  const viewer = await contentViewer();
  const paidLevel = await getLevel(viewer.req);
  const currency = viewer.user?.currency ?? 'EUR';
  const money = (amount: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount / 100);
  const available = doc.status === 'available';
  return (
    <SectionShell title={copy.tariffs} id="course-plans">
      {!available ? (
        <>
          <p>{doc.status === 'soldOut' ? copy.soldOut : copy.comingSoon}</p>
          <WaitlistForm id={doc.id} locale={locale} copy={copy} />
        </>
      ) : null}
      <div className="content-tariffs">
        {doc.tariffs.map((tariff, index) => {
          const price = tariff.prices.find((price) => price.currency === currency);
          const vip = price?.vipAmount;
          const canDiscount =
            paidLevel >= doc.minLevelDiscount && paidLevel > 0 && vip !== undefined;
          const installment = tariff.installment?.prices.find(
            (price) => price.currency === currency,
          );
          const soldOut = !available || tariff.status === 'soldOut' || tariff.seatsLeft === 0;
          const href =
            !soldOut && price
              ? doc.nativeCheckoutEnabled && tariff.id
                ? `/${locale}/checkout?kind=course&productId=${doc.id}&currency=${currency}&tariff=${encodeURIComponent(tariff.id)}`
                : doc.externalCheckoutUrl
                  ? checkoutUrl(doc.externalCheckoutUrl, doc.slug, tariff.name, locale)
                  : undefined
              : undefined;
          return (
            <PlanCard
              key={index}
              title={tariff.name}
              image={tariff.photo}
              features={tariff.features.map((feature) => ({
                label: feature.text,
                included: feature.included,
                hint: feature.tooltip,
              }))}
              variant={tariff.style}
              price={
                price
                  ? money(canDiscount && vip !== undefined ? vip : price.amount)
                  : copy.priceUnavailable
              }
              alternativePrice={vip !== undefined ? `${copy.vipPrice}: ${money(vip)}` : undefined}
              installment={
                installment ? `${copy.installment}: ${money(installment.amount)}` : undefined
              }
              seatsLabel={
                tariff.seatsLeft !== undefined ? `${tariff.seatsLeft} ${copy.seats}` : undefined
              }
              soldOutLabel={soldOut ? copy.soldOut : undefined}
              href={href}
              imageLabel={tariff.name}
              actionLabel={copy.checkout}
            />
          );
        })}
      </div>
    </SectionShell>
  );
}
