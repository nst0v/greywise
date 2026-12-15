import { ArrowUpRight, Cake, UserRound } from 'lucide-react';
import Image from 'next/image';

import styles from './public-profile-details.module.css';

import type { Locale } from '@/i18n/config';
import type { NamespacedTranslator } from '@/i18n/messages';
import type { getPublicProfile } from '@/modules/account/profile';

type Profile = NonNullable<Awaited<ReturnType<typeof getPublicProfile>>>;

export function PublicProfileDetails({
  profile,
  locale,
  t,
}: {
  profile: Profile;
  locale: Locale;
  t: NamespacedTranslator<'auth'>;
}) {
  const { instagram, telegramHandle, birthday, gender } = profile;
  if (!instagram && !telegramHandle && !birthday && !gender) return null;
  // The public value omits the year. Use a fixed leap year so 29 February stays valid.
  const formattedBirthday =
    birthday &&
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date('2000-' + birthday + 'T00:00:00Z'));
  const socials = [
    {
      icon: 'instagram',
      label: t('instagram'),
      handle: instagram,
      url: 'https://www.instagram.com/' + (instagram ?? '') + '/',
    },
    {
      icon: 'telegram',
      label: t('providerTelegram'),
      handle: telegramHandle,
      url: 'https://t.me/' + (telegramHandle ?? ''),
    },
  ];
  return (
    <dl className={styles.details}>
      {socials.map(
        ({ icon, label, handle, url }) =>
          handle && (
            <div key={icon}>
              <dt className="sr-only">{label}</dt>
              <dd>
                <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc">
                  <Image
                    src={'/icons/social/' + icon + '.webp'}
                    width={32}
                    height={32}
                    unoptimized
                    alt={label}
                  />
                  <bdi>{'@' + handle}</bdi>
                  <ArrowUpRight size={16} aria-hidden />
                </a>
              </dd>
            </div>
          ),
      )}
      {birthday && (
        <div className={styles.fact}>
          <dt>
            <Cake aria-hidden size={18} />
            {t('birthday')}
          </dt>
          <dd>{formattedBirthday}</dd>
        </div>
      )}
      {gender && (
        <div className={styles.fact}>
          <dt>
            <UserRound aria-hidden size={18} />
            {t('gender')}
          </dt>
          <dd>{gender === 'male' ? t('genderMale') : t('genderFemale')}</dd>
        </div>
      )}
    </dl>
  );
}
