'use client';

import { useListDrawer } from '@payloadcms/ui';
import { ImagePlus } from 'lucide-react';
import Image from 'next/image';
import { useMemo, useState } from 'react';

import { adminCenterCopy } from '@/modules/admin-center/copy';
import { coverPreviewSchema } from '@/modules/admin-center/schema';

import styles from './EditorialDesk.module.css';

import type { Locale } from '@/i18n/config';
import type { Where } from 'payload';
import type { z } from 'zod';

export function PostCover({ locale, options }: { locale: Locale; options: Where }) {
  const copy = adminCenterCopy[locale];
  const [cover, setCover] = useState<z.infer<typeof coverPreviewSchema>>();
  const [invalid, setInvalid] = useState(false);
  const filterOptions = useMemo(() => ({ media: options }), [options]);
  const [Drawer, Toggle, { closeDrawer }] = useListDrawer({
    collectionSlugs: ['media'],
    selectedCollection: 'media',
    filterOptions,
  });
  return (
    <div className={styles.cover}>
      {cover && (
        <>
          <input type="hidden" name="cover" value={cover.id} />
          <Image
            src={'/api/media/file/' + encodeURIComponent(cover.filename)}
            alt={cover.alt || copy.cover}
            width={96}
            height={96}
          />
        </>
      )}
      <Toggle className={styles.chooseCover}>
        <ImagePlus size={18} aria-hidden="true" />
        {cover ? copy.replaceCover : copy.addCover}
      </Toggle>
      {cover && (
        <button
          type="button"
          onClick={() => {
            setCover(undefined);
            setInvalid(false);
          }}
        >
          {copy.removeCover}
        </button>
      )}
      <small>{copy.coverHint}</small>
      {invalid && <span role="alert">{copy.invalidCover}</span>}
      <Drawer
        allowCreate
        onSelect={({ doc }) => {
          const parsed = coverPreviewSchema.safeParse(doc);
          setInvalid(!parsed.success);
          if (parsed.success) setCover(parsed.data);
          closeDrawer();
        }}
      />
    </div>
  );
}
