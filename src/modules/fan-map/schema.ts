import { z } from 'zod';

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
};

// Use the same half-degree grid for the preview, the outgoing request and storage.
export function roundPin({ lat, lng }: Pin): Pin {
  return { lat: Math.round(lat * 2) / 2 || 0, lng: Math.round(lng * 2) / 2 || 0 };
}

export const roundedPin = point.transform(roundPin);
export const coloredPin = coloredPoint.transform((pin) => ({ ...roundPin(pin), color: pin.color }));
export const pinChange = z.strictObject({ pin: z.union([coloredPin, roundedPin]).nullable() });
export const pinGroups = z.array(
  coloredPoint.extend({ count: z.number().int().positive(), mine: z.boolean() }),
);
