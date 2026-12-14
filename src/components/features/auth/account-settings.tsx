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
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, type ReactNode } from 'react';

import { Dialog } from '@/components/ui/overlays';
import { PageLink as NextLink } from '@/components/ui/page-link';
import { Avatar } from '@/components/ui/primitives';
import { isEnabled } from '@/config/features';

import { AccountAccess } from './account-access';
import { ProfileForms } from './account-forms';
import ui from './account.module.css';
import { accountRequest, AccountRequestError } from './api';
import { AvatarEditor } from './avatar-editor';
import { RequestFeedback } from './feedback';
import { SocialShortcuts, type SocialName } from './social-badges';

import type { Locale } from '@/i18n/config';
import type { getAccountSettings } from '@/modules/account/profile';

export type AccountProps = {
  locale: Locale;
  settings: Awaited<ReturnType<typeof getAccountSettings>>;
  challenge?: string;
};

function AccountHeader({
  locale,
  settings,
  onEdit,
}: AccountProps & { onEdit: (name: SocialName) => void }) {
  const { user } = settings;
  const t = useTranslations('auth');
  const router = useRouter();
  const pathname = usePathname();
  const fans = isEnabled('fans');
  const logout = useMutation({
    mutationFn: () => accountRequest('/api/auth/logout', { locale }),
    retry: (count, error) => count < 2 && !(error instanceof AccountRequestError),
    onSuccess: () => window.location.replace(`/${locale}`),
    onError: (error) => {
      if (error instanceof AccountRequestError && error.code === 'credentials')
        window.location.replace(`/${locale}`);
    },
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
          <SocialShortcuts user={user} onEdit={onEdit} />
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
              <NextLink
                key={path}
                href={'/' + locale + path}
                aria-current={pathname === '/' + locale + path ? 'page' : undefined}
                scroll={path.startsWith('/account/') ? false : undefined}
                data-tab={path.split('/').at(-1)}
              >
                <Icon size={21} aria-hidden />
                <span className="hover-underline">{label}</span>
              </NextLink>
            ),
        )}
      </nav>
    </>
  );
}

export function AccountSettings({ children, ...props }: AccountProps & { children: ReactNode }) {
  const { locale } = props;
  const t = useTranslations('auth');
  const safety = useTranslations('safety');
  const payments = useTranslations('payments');
  const search = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const base = '/' + locale + '/account';
  const layout = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const socialFocus = useRef<SocialName | null>(null);
  const panels = [
    ['profile', UserRound, t('profileTitle')],
    ['preferences', Languages, t('preferences')],
    ['badges', Award, t('pinnedBadges')],
    ['privacy', LockKeyhole, t('privacyTitle')],
    ['access', MonitorSmartphone, t('access')],
    ['data', Database, t('dataTitle')],
  ] as const;
  const sections = [
    ['notifications', Bell, t('notificationLink')],
    ['safety', ShieldCheck, safety('center')],
  ] as const;
  const challenge = search.get('telegramChallenge') ?? undefined;
  const requested = challenge !== undefined ? 'access' : search.get('tab');
  const available = panels.filter(([key]) => key !== 'badges' || isEnabled('fans'));
  const selected = available.find(([key]) => key === requested);
  const [tab, , caption] = selected ?? panels[0];
  const routes = {
    notifications: t('notificationLink'),
    safety: safety('title'),
    billing: payments('billingTitle'),
    courses: payments('coursesTitle'),
  };
  const route = Object.entries(routes).find(([key]) => pathname === base + '/' + key);
  const [active, label] = route ?? [tab, caption];
  const open = Boolean(route || selected);
  const previous = useRef(open ? active : null);
  function focusSocial(name: SocialName) {
    const field = layout.current?.querySelector<HTMLInputElement>('input[name="' + name + '"]');
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  useLayoutEffect(() => {
    const current = open ? active : null;
    const last = previous.current;
    if (current === last) return;
    previous.current = current;
    if (current === 'profile' && socialFocus.current) {
      focusSocial(socialFocus.current);
      socialFocus.current = null;
      return;
    }
    const compact = window.matchMedia('(max-width: 53.99rem)').matches;
    if (compact) window.scrollTo({ top: 0, behavior: 'instant' });
    if (open || !compact) {
      title.current?.focus({ preventScroll: true });
      if (!compact && title.current && title.current.getBoundingClientRect().top < 80)
        title.current.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else {
      layout.current?.querySelector<HTMLElement>('[data-tab="' + last + '"]')?.focus();
    }
  }, [active, open]);

  function show(key?: string) {
    const target = base + (key ? '?tab=' + key : '');
    if (route) {
      if (key) router.push(target, { scroll: false });
      else router.replace(target, { scroll: false });
    } else if (key) window.history.pushState(null, '', target);
    else window.history.replaceState(null, '', target);
  }
  function editSocial(name: SocialName) {
    if (open && active === 'profile') return focusSocial(name);
    socialFocus.current = name;
    show('profile');
  }
  return (
    <div className={ui.layout} ref={layout} data-open={open}>
      <div className={ui.overview}>
        <h1 className={`sr-only ${ui.mobileTitle}`}>{t('accountTitle')}</h1>
        <AccountHeader {...props} onEdit={editSocial} />
      </div>
      <nav className={ui.menu} aria-label={t('settings')}>
        <h2>{t('settings')}</h2>
        {available.map(([key, Icon, name]) => (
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
        {sections.map(([key, Icon, name]) => (
          <NextLink
            key={key}
            href={base + '/' + key}
            scroll={false}
            data-tab={key}
            aria-current={active === key ? 'page' : undefined}
          >
            <Icon size={20} aria-hidden />
            <span className="hover-underline">{name}</span>
            <ChevronRight size={18} aria-hidden />
          </NextLink>
        ))}
      </nav>
      <div className={ui.detail}>
        <button className={ui.back} type="button" onClick={() => show()}>
          <ArrowLeft size={18} aria-hidden />
          <span>{t('backSettings')}</span>
        </button>
        <h1 ref={title} tabIndex={-1}>
          {label}
        </h1>
        <ProfileForms {...props} active={active} />
        {(active === 'data' || active === 'access') && (
          <AccountAccess
            {...props}
            challenge={challenge}
            key={active}
            dataOnly={active === 'data'}
          />
        )}
        {children}
      </div>
    </div>
  );
}
