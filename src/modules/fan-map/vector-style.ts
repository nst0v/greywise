import type { Locale } from '@/i18n/config';
import type { StyleSpecification } from 'maplibre-gl';

const tiles = 'https://tiles.openfreemap.org';

export function vectorStyle(locale: Locale, color: (name: string) => string): StyleSpecification {
  const water = color('map-water');
  const label = color('map-type');
  const boundary = color('map-line');
  const source = 'world';
  return {
    version: 8,
    sources: { world: { type: 'vector', url: tiles + '/planet' } },
    glyphs: tiles + '/fonts/{fontstack}/{range}.pbf',
    layers: [
      {
        id: 'ground',
        type: 'background',
        paint: {
          'background-color': color('map-land'),
          'background-opacity': ['interpolate', ['linear'], ['zoom'], 1, 0, 3, 0.42, 5, 0.95, 6, 1],
        },
      },
      {
        id: 'vegetation',
        type: 'fill',
        source,
        'source-layer': 'landcover',
        paint: {
          'fill-color': [
            'match',
            ['get', 'class'],
            'wood',
            color('map-forest'),
            'sand',
            color('map-sand'),
            'ice',
            color('white'),
            color('map-land'),
          ],
          'fill-opacity': 0.72,
        },
      },
      {
        id: 'parks',
        type: 'fill',
        source,
        'source-layer': 'park',
        minzoom: 5,
        paint: { 'fill-color': color('map-forest'), 'fill-opacity': 0.5 },
      },
      {
        id: 'urban',
        type: 'fill',
        source,
        'source-layer': 'landuse',
        filter: ['==', ['get', 'class'], 'residential'],
        paint: { 'fill-color': color('map-urban') },
      },
      {
        id: 'water',
        type: 'fill',
        source,
        'source-layer': 'water',
        filter: ['!=', ['get', 'brunnel'], 'tunnel'],
        paint: { 'fill-color': water },
      },
      {
        id: 'rivers',
        type: 'line',
        source,
        'source-layer': 'waterway',
        filter: ['==', ['get', 'class'], 'river'],
        paint: { 'line-color': water, 'line-width': 1.4 },
      },
      {
        id: 'roads',
        type: 'line',
        source,
        'source-layer': 'transportation',
        minzoom: 5,
        filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false],
        paint: {
          'line-color': color('map-road'),
          'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.2, 7, 2.4],
        },
      },
      {
        id: 'highways',
        type: 'line',
        source,
        'source-layer': 'transportation',
        minzoom: 5,
        filter: ['==', ['get', 'class'], 'motorway'],
        paint: { 'line-color': color('white'), 'line-width': 0.7 },
      },
      {
        id: 'regions',
        type: 'line',
        source,
        'source-layer': 'boundary',
        minzoom: 4,
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: {
          'line-color': boundary,
          'line-opacity': 0.58,
          'line-dasharray': [4, 3],
          'line-width': 0.75,
        },
      },
      {
        id: 'borders',
        type: 'line',
        source,
        'source-layer': 'boundary',
        filter: [
          'all',
          ['==', ['get', 'admin_level'], 2],
          ['!=', ['get', 'maritime'], 1],
          ['!', ['has', 'claimed_by']],
        ],
        paint: {
          'line-color': boundary,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.75, 7, 1.5],
        },
      },
      {
        id: 'places',
        type: 'symbol',
        source,
        'source-layer': 'place',
        filter: [
          'step',
          ['zoom'],
          ['==', ['get', 'class'], 'country'],
          3,
          ['match', ['get', 'class'], ['country', 'city'], true, false],
          6,
          ['match', ['get', 'class'], ['country', 'city', 'town'], true, false],
        ],
        layout: {
          'text-field': [
            'coalesce',
            ['get', 'name:' + locale],
            ['get', 'name:latin'],
            ['get', 'name'],
          ],
          'text-font': ['Noto Sans Regular'],
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1,
            11,
            4,
            ['match', ['get', 'class'], 'country', 15, 12],
            7,
            ['match', ['get', 'class'], 'country', 19, 'city', 14, 12],
          ],
          'text-max-width': 10,
          'text-anchor': 'top',
          'text-offset': [0, 1.3],
          'text-padding': 9,
          'symbol-sort-key': [
            '+',
            ['match', ['get', 'class'], 'country', 0, 'city', 100, 200],
            ['coalesce', ['get', 'rank'], 9],
          ],
        },
        paint: { 'text-color': label, 'text-halo-color': color('white'), 'text-halo-width': 1.5 },
      },
    ],
  };
}
