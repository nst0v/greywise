'use client';

import { useMutation } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Bell,
  Bookmark,
  Camera,
  ChevronRight,
  CreditCard,
  Database,
  GraduationCap,
  Languages,
  LockKeyhole,
  LogOut,
  MonitorSmartphone,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import NextLink from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { Dialog } from '@/components/ui/overlays';
import { Avatar } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';

import { AccountAccess } from './account-access';
import { ProfileForms } from './account-forms';
import ui from './account.module.css';
import { accountRequest } from './api';
import { AvatarEditor } from './avatar-editor';
import { RequestFeedback } from './feedback';

import type { Locale } from '@/i18n/config';
import type { getAccountSettings } from '@/modules/account/profile';

export type AccountProps = {
  locale: Locale;
  settings: Awaited<ReturnType<typeof getAccountSettings>>;
  challenge?: string;
};

function AccountHeader({ locale, settings }: AccountProps) {
  const { user } = settings;
  const t = useTranslations('auth');
  const router = useRouter();
  const fans = isEnabled('fans');
  const logout = useMutation({
    mutationFn: () => accountRequest('/api/auth/logout', { locale }),
    onSuccess: () => window.location.assign(`/${locale}`),
  });
  const quick = [
    [isEnabled('blog'), '/journal?saved=1', Bookmark, t('savedPosts')],
    [isEnabled('courses'), '/account/courses', GraduationCap, t('shortCourses')],
    [true, '/account/billing', CreditCard, t('shortBilling')],
  ] as const;
  return (
    <>
      <header className={ui.header}>
        <Dialog
          trigger={
            <button
              type="button"
              className={ui.photo}
              aria-label={t('editAvatar')}
              title={t('editAvatar')}
            >
              <Avatar name={user.nickname} src={user.avatarUrl ?? undefined} />
              <span>
                <Camera size={16} aria-hidden />
              </span>
            </button>
          }
          title={t('editAvatar')}
          closeLabel={t('close')}
        >
          <div className={ui.editor}>
            <AvatarEditor locale={locale} onSaved={() => router.refresh()} />
          </div>
        </Dialog>
        <div className={ui.identity}>
          <p className={ui.handle}>
            <bdi>{'@' + user.nickname}</bdi>
          </p>
          {user.privacy.publicProfile && fans ? (
            <NextLink
              className={ui.link}
              href={`/${locale}/fans/${encodeURIComponent(user.nickname)}`}
            >
              <span className="hover-underline">{t('viewProfile')}</span>
              <ArrowUpRight size={16} aria-hidden />
            </NextLink>
          ) : (
            !user.privacy.publicProfile && (
              <p className={ui.hint}>
                <LockKeyhole size={14} aria-hidden />
                {t('privateProfile')}
              </p>
            )
          )}
        </div>
        <button
          className={ui.logout}
          type="button"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          <LogOut aria-hidden size={18} />
          <span className="hover-underline">{t('logout')}</span>
        </button>
      </header>
      <RequestFeedback error={logout.error} />
      <nav className={ui.quick} aria-label={t('quickLinks')}>
        {quick.map(
          ([enabled, path, Icon, label]) =>
            enabled && (
              <NextLink key={path} href={'/' + locale + path} prefetch={false}>
                <Icon size={21} aria-hidden />
                <span className="hover-underline">{label}</span>
              </NextLink>
            ),
        )}
      </nav>
    </>
  );
}

export function AccountSettings(props: AccountProps) {
  const { locale } = props;
  const t = useTranslations('auth');
  const safety = useTranslations('safety');
  const safetyLabel = safety('center');
  const search = useSearchParams();
  const menu = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const panels = [
    ['profile', UserRound, t('profileTitle')],
    ['preferences', Languages, t('preferences')],
    ['badges', Award, t('pinnedBadges')],
    ['privacy', LockKeyhole, t('privacyTitle')],
    ['access', MonitorSmartphone, t('access')],
    ['data', Database, t('dataTitle')],
  ] as const;
  const requested = search.has('telegramChallenge') ? 'access' : search.get('tab');
  const selected = panels.find(([key]) => key === requested);
  const [active, , label] = selected ?? panels[0];
  const base = '/' + locale + '/account';
  function show(key?: string) {
    const target = base + (key ? '?tab=' + key : '');
    if (key) window.history.pushState(null, '', target);
    else window.history.replaceState(null, '', target);
    requestAnimationFrame(() => {
      if (key) title.current?.focus({ preventScroll: true });
      else
        menu.current
          ?.querySelector<HTMLButtonElement>('[data-tab="' + active + '"]')
          ?.focus({ preventScroll: true });
      if (window.matchMedia('(max-width: 53.99rem)').matches)
        window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }
  return (
    <div className={ui.layout} data-open={Boolean(selected)}>
      <h1 className="sr-only">{t('accountTitle')}</h1>
      <div className={ui.overview}>
        <AccountHeader {...props} />
      </div>
      <nav className={ui.menu} ref={menu} aria-label={t('settings')}>
        <h2>{t('settings')}</h2>
        {panels.map(([key, Icon, name]) => (
          <button
            key={key}
            type="button"
            data-tab={key}
            onClick={() => show(key)}
            aria-current={active === key ? 'page' : undefined}
          >
            <Icon size={20} aria-hidden />
            <span className="hover-underline">{name}</span>
            <ChevronRight size={18} aria-hidden />
          </button>
        ))}
        <NextLink href={base + '/notifications'} prefetch={false}>
          <Bell size={20} aria-hidden />
          <span className="hover-underline">{t('notificationLink')}</span>
          <ArrowUpRight size={18} aria-hidden />
        </NextLink>
        <NextLink href={base + '/safety'} prefetch={false}>
          <ShieldCheck size={20} aria-hidden />
          <span className="hover-underline">{safetyLabel}</span>
          <ArrowUpRight size={18} aria-hidden />
        </NextLink>
      </nav>
      <div className={ui.detail}>
        <button className={ui.back} type="button" onClick={() => show()}>
          <ArrowLeft size={18} aria-hidden />
          <span>{t('backSettings')}</span>
        </button>
        <h2 ref={title} tabIndex={-1}>
          {label}
        </h2>
        <ProfileForms {...props} active={active} />
        {(active === 'data' || active === 'access') && (
          <AccountAccess {...props} key={active} dataOnly={active === 'data'} />
        )}
      </div>
    </div>
  );
}
