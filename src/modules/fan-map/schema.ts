import { z } from 'zod';

const point = z.strictObject({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export type Pin = z.infer<typeof point>;
export type FanMapState = {
  pins: (Pin & { count: number })[];
  own: Pin | null;
  signedIn: boolean;
};

// Use the same half-degree grid for the preview, the outgoing request and storage.
export function roundPin({ lat, lng }: Pin): Pin {
  return { lat: Math.round(lat * 2) / 2 || 0, lng: Math.round(lng * 2) / 2 || 0 };
}

export const roundedPin = point.transform(roundPin);
export const pinChange = z.strictObject({ pin: roundedPin.nullable() });
export const pinGroups = z.array(
  point.extend({ count: z.number().int().positive(), mine: z.boolean() }),
);
