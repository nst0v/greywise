import { Map as TileMap } from 'maplibre-gl';
import { useLayoutEffect, useRef, useState } from 'react';

import { unproject } from '@/modules/fan-map/atlas';
import { vectorStyle } from '@/modules/fan-map/vector-style';

import styles from './atlas.module.css';

import type { Locale } from '@/i18n/config';
import type { View } from '@/modules/fan-map/atlas';

export function VectorLayer({
  view,
  width,
  locale,
}: {
  view: View;
  width: number;
  locale: Locale;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<TileMap | null>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const node = host.current;
    if (!node) return;
    const tokens = getComputedStyle(node);
    let tiles: TileMap;
    try {
      tiles = new TileMap({
        container: node,
        interactive: false,
        attributionControl: false,
        renderWorldCopies: false,
        minZoom: -2,
        pixelRatio: Math.min(window.devicePixelRatio, 2),
        style: vectorStyle(locale, (name) => tokens.getPropertyValue('--color-' + name).trim()),
        transformRequest: (url) => ({
          url,
          credentials: 'same-origin',
          referrerPolicy: 'no-referrer',
        }),
        fadeDuration: 0,
      });
    } catch {
      // The local map remains interactive on devices without WebGL.
      return;
    }
    map.current = tiles;
    let failed = false;
    const show = () => setReady(!failed);
    const hide = () => setReady(false);
    tiles.on('load', show);
    tiles.on('error', () => {
      failed = true;
      hide();
    });
    tiles.on('webglcontextlost', hide);
    tiles.on('webglcontextrestored', show);
    return () => {
      map.current = null;
      tiles.remove();
    };
  }, [locale]);

  const { x, y } = view;
  useLayoutEffect(() => {
    const { lat, lng } = unproject({ x, y });
    map.current?.jumpTo({ center: [lng, lat], zoom: Math.log2(width / 512) });
  }, [x, y, width, locale]);

  return (
    <div
      ref={host}
      inert
      aria-hidden
      className={styles.vector}
      data-vector-map=""
      data-ready={ready}
    />
  );
}
