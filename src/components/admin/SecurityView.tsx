import { DefaultTemplate } from '@payloadcms/next/templates';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { isAdmin } from '@/access';
import { isLocale } from '@/i18n/config';
import { adminSafetyCopy } from '@/modules/admin-safety/copy';

import styles from './admin-safety.module.css';
import { SupportControls } from './SupportControls';

import type { AdminViewServerProps } from 'payload';

export function SecurityView(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  if (!isAdmin(req.user)) notFound();
  const locale = isLocale(req.i18n.language) ? req.i18n.language : 'ru';
  const copy = adminSafetyCopy[locale];
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <div className={styles.panel}>
        <h1>{copy.security}</h1>
        <Link className={styles.button} href="/admin/collections/authAuditLogs">
          {copy.activity}
        </Link>
      </div>
      <SupportControls locale={locale} />
    </DefaultTemplate>
  );
}
