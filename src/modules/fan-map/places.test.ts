import { describe, expect, it } from 'vitest';

import { fanCities } from '@/modules/fan-creations/cities';

import { project } from './atlas';
import { otherPlaces } from './place-data';
import { cityLabel, mapLabels, searchPlaces } from './places';
import { roundPin } from './schema';

describe('fan map place search', () => {
  it('labels only unambiguous half-degree cells in the requested language', () => {
    const kyiv = roundPin(fanCities[0]);
    expect(cityLabel(kyiv, 'ru')).toBe('Киев');
    expect(cityLabel(kyiv, 'uk')).toBe('Київ');
    expect(cityLabel({ lat: 0, lng: 0 }, 'ru')).toBeUndefined();
    expect(cityLabel({ lat: 50.501, lng: 30.5 }, 'uk')).toBeUndefined();
    // Odesa and Chornomorsk round to the same point.
    expect(cityLabel({ lat: 46.5, lng: 30.5 }, 'uk')).toBeUndefined();
  });

  it('reuses the existing city centres without exposing identifiers to the editor', () => {
    for (const { ru, uk, lat, lng } of fanCities) {
      expect(searchPlaces(ru, 'uk')[0]).toEqual({ name: uk, lat, lng });
      expect(searchPlaces(uk, 'ru')[0]).toEqual({ name: ru, lat, lng });
    }
  });

  it.each([
    ['  МОСКВА ', 'uk', 'Москва'],
    ['київ', 'ru', 'Киев'],
    ['Одеса', 'ru', 'Одесса'],
    ['Берлин', 'uk', 'Берлін'],
    ['Алматы', 'uk', 'Алмати'],
    ['Астана', 'uk', 'Астана'],
    ['Токіо', 'ru', 'Токио'],
    ['Екатеринбург', 'uk', 'Єкатеринбург'],
    ['New York', 'ru', 'Нью-Йорк'],
    ['нью йорк', 'uk', 'Нью-Йорк'],
    ['Петербург', 'ru', 'Санкт-Петербург'],
    ["кам'янець", 'uk', 'Кам’янець-Подільський'],
    ['Кишинев', 'ru', 'Кишинёв'],
    ['chisinau', 'uk', 'Кишинів'],
    ['лондон', 'uk', 'Лондон'],
    ['ош', 'ru', 'Ош'],
  ] as const)('finds %s and returns the %s label', (input, locale, expected) => {
    expect(searchPlaces(input, locale)[0]?.name).toBe(expected);
  });

  it('places local reference labels near the selected map area', () => {
    const view = { ...project({ lat: 50.5, lng: 30.5 }), zoom: 6 };
    const labels = mapLabels(view, { width: 2400, height: 1200 }, 'uk', {
      pin: { lat: 50.5, lng: 30.5 },
      bounds: { width: 400, height: 240 },
    });
    expect(labels.map((label) => label.name)).toContain('Київ');
    expect(labels.map((label) => label.name)).not.toContain('Санкт-Петербург');
    expect(labels.map((label) => label.name)).not.toContain('Токіо');
    for (const label of labels) expect(Math.abs(label.x - view.x)).toBeLessThanOrEqual(0.1);
  });

  it('distinguishes cities with the same name and limits broad searches', () => {
    expect(searchPlaces('Валенсия', 'uk').map((p) => p.name)).toEqual(
      expect.arrayContaining(['Валенсія, Іспанія', 'Валенсія, Венесуела']),
    );
    expect(searchPlaces('к', 'ru')).toHaveLength(6);
    expect(searchPlaces(' @— ', 'ru')).toEqual([]);
    expect(searchPlaces('місто поза довідником', 'uk')).toEqual([]);
  });

  it('keeps unique translated names and valid coordinates across the whole index', () => {
    const ruNames = new Set<string>(fanCities.map((city) => city.ru));
    const ukNames = new Set<string>(fanCities.map((city) => city.uk));
    for (const [ru, uk, , lat, lng] of otherPlaces) {
      expect(uk).not.toMatch(/[ыэъё]/iu);
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lng)).toBeLessThanOrEqual(180);
      ruNames.add(ru);
      ukNames.add(uk);
    }
    const size = fanCities.length + otherPlaces.length;
    expect(ruNames.size).toBe(size);
    expect(ukNames.size).toBe(size);
  });
});
