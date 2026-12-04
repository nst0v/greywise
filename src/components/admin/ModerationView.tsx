import { DefaultTemplate } from '@payloadcms/next/templates';
import { notFound } from 'next/navigation';

import { isStaff } from '@/access';
import { defaultLocale, isLocale } from '@/i18n/config';
import { safetyQueue, safetyTemplates } from '@/modules/safety/read';

import { ModerationConsole } from './ModerationConsole';

import type { AdminViewServerProps } from 'payload';

export async function ModerationView(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  if (!isStaff(req.user)) notFound();
  const locale = isLocale(req.i18n.language) ? req.i18n.language : defaultLocale;
  const [queue, templates] = await Promise.all([
    safetyQueue(req.headers, { locale }),
    safetyTemplates(req.headers, locale),
  ]);
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <ModerationConsole initialQueue={queue} templates={templates.docs} locale={locale} />
    </DefaultTemplate>
  );
}
