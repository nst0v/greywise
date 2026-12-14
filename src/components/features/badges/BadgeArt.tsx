import Image from 'next/image';

import { awardImage } from '@/modules/badges/presentation';

import styles from './badges.module.css';

export function BadgeArt({ code, large = false }: { code: string; large?: boolean }) {
  const loading = large ? 'eager' : 'lazy';
  const size = large ? 480 : 192;
  return (
    <Image
      alt=""
      loading={loading}
      unoptimized
      src={awardImage(code, large)}
      className={styles.art}
      width={size}
      height={size}
    />
  );
}
