import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { BadgeArt } from '@/components/features/badges/BadgeArt';
import { Input } from '@/components/ui/overlays';
import { instagramSchema, telegramHandleSchema } from '@/modules/account/personal-data';

import ui from './account.module.css';
import styles from './social-badges.module.css';
import { VisibilityCheck, type ChangeVisibility, type Visibility } from './visibility-check';

import type { AccountProps } from './account-settings';

const networks = [
  {
    name: 'instagram',
    visibility: 'showInstagram',
    provider: 'instagram',
    label: 'instagram',
    schema: instagramSchema,
    limit: 31,
  },
  {
    name: 'telegramHandle',
    visibility: 'showTelegramHandle',
    provider: 'telegram',
    label: 'providerTelegram',
    schema: telegramHandleSchema,
    limit: 33,
  },
] as const;

type Network = (typeof networks)[number];
export type SocialName = Network['name'];
type Handles = Record<SocialName, string>;

function SocialIcon({ network, filled }: { network: Network; filled: boolean }) {
  return (
    <Image
      alt=""
      unoptimized
      src={'/icons/social/' + network.provider + '.webp'}
      width={192}
      height={192}
      className={styles.icon}
      data-social={network.name}
      data-filled={filled}
    />
  );
}

export function SocialShortcuts({
  user,
  onEdit,
}: {
  user: Handles;
  onEdit: (name: SocialName) => void;
}) {
  const t = useTranslations('auth');
  return (
    <div className={styles.shortcuts}>
      {networks.map((network) => {
        const filled = Boolean(user[network.name]);
        const provider = { network: t(network.label) };
        const label = filled ? t('editSocial', provider) : t('addSocial', provider);
        return (
          <button
            key={network.name}
            type="button"
            data-social-edit={network.name}
            title={label}
            aria-label={label}
            onClick={() => onEdit(network.name)}
          >
            <SocialIcon network={network} filled={filled} />
          </button>
        );
      })}
    </div>
  );
}

export function SocialFields({
  values,
  saved,
  awards,
  visibility,
  onVisibilityChange,
  onChange,
}: {
  visibility: Visibility;
  onVisibilityChange: ChangeVisibility;
  values: Handles;
  saved: Handles;
  awards: AccountProps['settings']['badges'];
  onChange: (name: SocialName, value: string) => void;
}) {
  const t = useTranslations('auth');
  return (
    <section className={ui.group} aria-labelledby="profile-socials">
      <h2 id="profile-socials">{t('mySocials')}</h2>
      <div className={ui.detailsGrid}>
        {networks.map((network) => {
          const value = values[network.name];
          const parsed = network.schema.safeParse(value);
          const filled = parsed.success && Boolean(parsed.data);
          const code = `linked-${network.provider}`;
          const award =
            filled && saved[network.name] === value && awards.find((item) => item.code === code);
          return (
            <div className={styles.field} key={network.name}>
              <div className={styles.handle}>
                <SocialIcon network={network} filled={filled} />
                <Input
                  name={network.name}
                  label={t(network.label)}
                  value={value}
                  autoCapitalize="none"
                  spellCheck={false}
                  autoComplete="off"
                  maxLength={network.limit}
                  placeholder={t('instagramHint')}
                  onChange={(event) => {
                    onChange(network.name, event.target.value);
                    onVisibilityChange(network.visibility, false);
                  }}
                />
              </div>
              {award && award.title && (
                <span className={styles.award}>
                  <BadgeArt code={code} />
                  {award.title}
                </span>
              )}
              <VisibilityCheck
                field={t(network.label)}
                name={network.visibility}
                enabled={filled}
                visibility={visibility}
                onChange={onVisibilityChange}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
