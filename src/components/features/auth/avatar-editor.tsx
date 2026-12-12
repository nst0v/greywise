'use client';

import { useMutation } from '@tanstack/react-query';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Input } from '@/components/ui/overlays';
import { PillButton } from '@/components/ui/primitives';

import { accountRequest, AccountRequestError } from './api';
import styles from './auth.module.css';
import { RequestFeedback } from './feedback';

import type { Locale } from '@/i18n/config';
import type { ChangeEvent } from 'react';

type SelectedImage = { file: File; url: string; width: number; height: number };

export function AvatarEditor({ locale, onSaved }: { locale: Locale; onSaved?: () => void }) {
  const t = useTranslations('auth');
  const [image, setImage] = useState<SelectedImage>();
  const [crop, setCrop] = useState({ x: 0, y: 0, size: 1 });
  const [selectionError, setSelectionError] = useState<Error>();
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );
  const upload = useMutation({
    mutationFn: async () => {
      if (!image) throw new AccountRequestError('invalid_avatar');
      const body = new FormData();
      body.set('file', image.file);
      body.set('locale', locale);
      body.set('cropX', String(crop.x));
      body.set('cropY', String(crop.y));
      body.set('cropSize', String(crop.size));
      return accountRequest('/api/account/avatar', body);
    },
    onSuccess: onSaved,
  });
  async function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setSelectionError(undefined);
    upload.reset();
    if (
      file.size > 2 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    ) {
      setSelectionError(new AccountRequestError('invalid_avatar'));
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const bitmap = await createImageBitmap(file);
      const { width, height } = bitmap;
      bitmap.close();
      const size = Math.min(width, height);
      setCrop({ x: Math.floor((width - size) / 2), y: Math.floor((height - size) / 2), size });
      setImage({ file, url, width, height });
    } catch {
      URL.revokeObjectURL(url);
      setSelectionError(new AccountRequestError('invalid_avatar'));
    }
  }
  return (
    <div className={styles.form}>
      <Input
        label={t('avatar')}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => void select(event)}
        aria-describedby="avatar-hint"
      />
      <p id="avatar-hint" className={styles.hint}>
        {t('avatarHint')}
      </p>
      {image && (
        <>
          <div className={styles.avatar}>
            <Image
              unoptimized
              src={image.url}
              alt={t('avatarPreview')}
              width={image.width}
              height={image.height}
              style={{
                position: 'absolute',
                maxWidth: 'none',
                width: `${(image.width / crop.size) * 100}%`,
                height: `${(image.height / crop.size) * 100}%`,
                left: `${(-crop.x / crop.size) * 100}%`,
                top: `${(-crop.y / crop.size) * 100}%`,
              }}
            />
          </div>
          <Input
            label={t('cropSize')}
            type="range"
            min={Math.min(64, image.width, image.height)}
            max={Math.min(image.width, image.height)}
            value={crop.size}
            onChange={(event) => {
              const size = Number(event.target.value);
              setCrop({
                size,
                x: Math.min(crop.x, image.width - size),
                y: Math.min(crop.y, image.height - size),
              });
            }}
          />
          <Input
            label={t('cropHorizontal')}
            type="range"
            min={0}
            max={image.width - crop.size}
            value={crop.x}
            onChange={(event) => setCrop({ ...crop, x: Number(event.target.value) })}
          />
          <Input
            label={t('cropVertical')}
            type="range"
            min={0}
            max={image.height - crop.size}
            value={crop.y}
            onChange={(event) => setCrop({ ...crop, y: Number(event.target.value) })}
          />
          <PillButton variant="outline" disabled={upload.isPending} onClick={() => upload.mutate()}>
            {upload.isPending ? t('pending') : t('saveAvatar')}
          </PillButton>
        </>
      )}
      <RequestFeedback error={selectionError ?? upload.error} success={upload.isSuccess} />
    </div>
  );
}
