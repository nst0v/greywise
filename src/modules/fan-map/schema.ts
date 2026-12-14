import { z } from 'zod';

export const pinDescriptionLimit = 140;
export const pinColors = ['red', 'pink', 'gold', 'teal', 'blue', 'violet'] as const;
export type PinColor = (typeof pinColors)[number];

const point = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
const coloredPoint = point.extend({ color: z.enum(pinColors) });

export type Pin = z.infer<typeof point>;
export type ColoredPin = Pin & { color: PinColor };
export type FanMapState = {
  pins: (ColoredPin & { count: number })[];
  own: ColoredPin | null;
  signedIn: boolean;
  rewardEarned?: true;
  rewardUnavailable?: true;
  profile?: { nickname: string; showAuthor: boolean; description: string };
};

// Use the same half-degree grid for the preview, the outgoing request and storage.
export function roundPin({ lat, lng }: Pin): Pin {
  return { lat: Math.round(lat * 2) / 2 || 0, lng: Math.round(lng * 2) / 2 || 0 };
}

export const roundedPin = point.transform(roundPin);
export const coloredPin = coloredPoint.transform((pin) => ({ ...roundPin(pin), color: pin.color }));
const description = z.string().max(pinDescriptionLimit);
const submittedDescription = description
  .trim()
  .refine(
    (value) =>
      !value ||
      (/[^\p{C}\p{Z}]/u.test(value) &&
        !/[\p{Bidi_Control}\p{Cs}]/u.test(value) &&
        !value.includes(String.fromCharCode(0))),
  );

export const pinChange = z.union([
  z.strictObject({ pin: coloredPin, description: submittedDescription, showAuthor: z.boolean() }),
  z.strictObject({ pin: z.union([coloredPin, roundedPin]).nullable() }),
]);

export const pinGroups = z.array(
  coloredPoint.extend({
    count: z.number().int().positive(),
    ownDescription: description.nullable(),
    ownShowAuthor: z.boolean().nullable(),
  }),
);

// One integer per half-degree cell keeps the URL short even for a cluster on a phone.
export const pinCellLimit = 128;
const columns = 360 * 2 + 1;
const lastCell = (180 * 2 + 1) * columns - 1;

export function encodeCells(cells: readonly Pin[]): string {
  const ids = cells.map(({ lat, lng }) => (lat + 90) * 2 * columns + (lng + 180) * 2);
  return [...new Set(ids)].join(',');
}

const cellId = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,5})$/u)
  .transform(Number)
  .pipe(z.number().max(lastCell));
const cellList = z
  .string()
  .max(pinCellLimit * 7 - 1)
  .transform((encoded) => encoded.split(','))
  .pipe(z.array(cellId).max(pinCellLimit))
  .transform((ids) =>
    [...new Set(ids)].map((id) => ({
      lat: Math.floor(id / columns) / 2 - 90,
      lng: (id % columns) / 2 - 180,
    })),
  );

// Preserve single-cell links. Never round a precise query into a match.
const cellCoordinate = z
  .string()
  .regex(/^-?\d{1,3}(?:\.[05])?$/u)
  .transform(Number);
const page = z
  .string()
  .regex(/^[1-9]\d{0,7}$/u)
  .transform(Number)
  .default(1);
export const pinLookup = z.union([
  z.strictObject({
    lat: cellCoordinate.pipe(point.shape.lat),
    lng: cellCoordinate.pipe(point.shape.lng),
    page,
  }),
  z.strictObject({ cells: z.union([z.literal('all'), cellList]), page }),
]);

const pinNote = z.strictObject({
  nickname: z.string().nullable(),
  description,
  color: z.enum(pinColors),
});
export const pinPage = z.strictObject({
  items: z.array(pinNote),
  hasMore: z.boolean(),
});
export const pinDirectoryPage = pinPage.extend({
  items: z.array(
    pinNote.extend({
      lat: point.shape.lat.multipleOf(0.5),
      lng: point.shape.lng.multipleOf(0.5),
    }),
  ),
});
export type PinPage = z.infer<typeof pinPage>;
export type PinDirectoryPage = z.infer<typeof pinDirectoryPage>;
