import { DefaultTemplate } from '@payloadcms/next/templates';
import { notFound } from 'next/navigation';

import { isEditor } from '@/access';
import { defaultLocale, isLocale } from '@/i18n/config';
import { getShopAdminData } from '@/modules/shop/admin';

import { ShopConsole } from './ShopConsole';

import type { AdminViewServerProps } from 'payload';

export async function ShopView(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  if (!req.user || !isEditor(req.user)) notFound();
  const locale = isLocale(req.i18n.language) ? req.i18n.language : defaultLocale;
  const rawPage = Number(props.searchParams?.page ?? 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const data = await getShopAdminData(req.payload, req.user, locale, page);
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <ShopConsole data={data} locale={locale} />
    </DefaultTemplate>
  );
}
