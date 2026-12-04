// A fixed city centroid prevents a free-text address from becoming a map location.
export const fanCities = [
  { id: 'kyiv', ru: 'Киев', uk: 'Київ', lat: 50.45, lng: 30.52 },
  { id: 'lviv', ru: 'Львов', uk: 'Львів', lat: 49.84, lng: 24.03 },
  { id: 'odesa', ru: 'Одесса', uk: 'Одеса', lat: 46.48, lng: 30.73 },
  { id: 'kharkiv', ru: 'Харьков', uk: 'Харків', lat: 49.99, lng: 36.23 },
  { id: 'dnipro', ru: 'Днепр', uk: 'Дніпро', lat: 48.47, lng: 35.05 },
  { id: 'moscow', ru: 'Москва', uk: 'Москва', lat: 55.75, lng: 37.62 },
  { id: 'saint-petersburg', ru: 'Санкт-Петербург', uk: 'Санкт-Петербург', lat: 59.93, lng: 30.32 },
  { id: 'minsk', ru: 'Минск', uk: 'Мінськ', lat: 53.9, lng: 27.56 },
  { id: 'warsaw', ru: 'Варшава', uk: 'Варшава', lat: 52.23, lng: 21.01 },
  { id: 'berlin', ru: 'Берлин', uk: 'Берлін', lat: 52.52, lng: 13.41 },
  { id: 'prague', ru: 'Прага', uk: 'Прага', lat: 50.08, lng: 14.44 },
  { id: 'vilnius', ru: 'Вильнюс', uk: 'Вільнюс', lat: 54.69, lng: 25.28 },
  { id: 'riga', ru: 'Рига', uk: 'Рига', lat: 56.95, lng: 24.11 },
  { id: 'tallinn', ru: 'Таллин', uk: 'Таллінн', lat: 59.44, lng: 24.75 },
  { id: 'tbilisi', ru: 'Тбилиси', uk: 'Тбілісі', lat: 41.72, lng: 44.79 },
  { id: 'yerevan', ru: 'Ереван', uk: 'Єреван', lat: 40.18, lng: 44.51 },
  { id: 'almaty', ru: 'Алматы', uk: 'Алмати', lat: 43.24, lng: 76.89 },
  { id: 'london', ru: 'Лондон', uk: 'Лондон', lat: 51.51, lng: -0.13 },
  { id: 'paris', ru: 'Париж', uk: 'Париж', lat: 48.86, lng: 2.35 },
  { id: 'vinnytsia', ru: 'Винница', uk: 'Вінниця', lat: 49.23, lng: 28.47 },
  { id: 'chernivtsi', ru: 'Черновцы', uk: 'Чернівці', lat: 48.29, lng: 25.94 },
  { id: 'lutsk', ru: 'Луцк', uk: 'Луцьк', lat: 50.75, lng: 25.34 },
  { id: 'uzhhorod', ru: 'Ужгород', uk: 'Ужгород', lat: 48.62, lng: 22.3 },
  { id: 'poltava', ru: 'Полтава', uk: 'Полтава', lat: 49.59, lng: 34.55 },
  { id: 'ivano-frankivsk', ru: 'Ивано-Франковск', uk: 'Івано-Франківськ', lat: 48.92, lng: 24.71 },
  { id: 'krakow', ru: 'Краков', uk: 'Краків', lat: 50.06, lng: 19.94 },
  { id: 'wroclaw', ru: 'Вроцлав', uk: 'Вроцлав', lat: 51.11, lng: 17.04 },
  { id: 'vienna', ru: 'Вена', uk: 'Відень', lat: 48.21, lng: 16.37 },
  { id: 'bratislava', ru: 'Братислава', uk: 'Братислава', lat: 48.15, lng: 17.11 },
  { id: 'lisbon', ru: 'Лиссабон', uk: 'Лісабон', lat: 38.72, lng: -9.14 },
] as const;

export const findFanCity = (id: string) => fanCities.find((city) => city.id === id);

type CityTotals = { city: string; fansCount: number; uploadsCount: number };
export function publicFanCities(rows: CityTotals[], locale: 'ru' | 'uk') {
  return rows.flatMap((row) => {
    const city = findFanCity(row.city);
    return city && row.fansCount >= 3
      ? [
          {
            id: city.id,
            name: city[locale],
            lat: city.lat,
            lng: city.lng,
            fansCount: row.fansCount,
            uploadsCount: row.uploadsCount,
          },
        ]
      : [];
  });
}
