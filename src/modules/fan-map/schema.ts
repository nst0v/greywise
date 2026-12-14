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

// A read addresses one existing half-degree cell. Never round a precise query into a match.
const cellCoordinate = z
  .string()
  .regex(/^-?\d{1,3}(?:\.[05])?$/u)
  .transform(Number);
export const pinLookup = z.strictObject({
  lat: cellCoordinate.pipe(point.shape.lat),
  lng: cellCoordinate.pipe(point.shape.lng),
  page: z
    .string()
    .regex(/^[1-9]\d{0,7}$/u)
    .transform(Number)
    .default(1),
});
export const pinPage = z.strictObject({
  items: z.array(
    z.strictObject({
      nickname: z.string().nullable(),
      description,
      color: z.enum(pinColors),
    }),
  ),
  hasMore: z.boolean(),
});
export type PinPage = z.infer<typeof pinPage>;
