import { describe, expect, it } from 'vitest';

import {
  atlasSize,
  camera,
  galleryPoint,
  groupPins,
  locate,
  project,
  stepPin,
  unproject,
  world,
  zoomAround,
  zoomAt,
} from './atlas';

import type { FanMapState } from './schema';

describe('fan atlas', () => {
  it('aligns the local image and vector tiles with Web Mercator coordinates', () => {
    expect(project({ lat: 90, lng: 180 })).toEqual({ x: 1, y: 0 });
    expect(project({ lat: 0, lng: -180 })).toEqual({ x: 0, y: 0.5 });
    expect(project({ lat: 66.51326044, lng: -90 }).y).toBeCloseTo(0.25, 7);
    expect(galleryPoint({ lat: 90, lng: 180 })).toEqual({ x: 0.87, y: 0 });
    for (const lat of [-85, -47, 0, 25.5, 50, 85]) {
      for (const lng of [-180, -92.5, 0, 30, 180])
        expect(locate(project({ lat, lng }))).toEqual({ lat, lng });
    }
  });
  it('keeps focus under the cursor and avoids repeating the world at the edges', () => {
    const bounds = { width: 390, height: 270 };
    const next = zoomAround(world, bounds, { x: 95, y: 57 }, 4);
    expect(unproject({ x: next.x + 95 / 1560, y: next.y + 57 / 1560 }).lat).toBeCloseTo(
      unproject({ x: world.x, y: world.y + 57 / 390 }).lat,
    );
    expect(next.x + 95 / 1560).toBeCloseTo(world.x + 95 / 390);
    const edge = camera({ x: 1, y: 0, zoom: 1000 }, bounds);
    expect(edge.view.x + 195 / edge.size.width).toBeCloseTo(1);
    expect(edge.view.y * edge.size.height).toBeCloseTo(135);
    expect(edge.size.width).toBe(65536);
  });
  it('bounds touch, keyboard and zoom changes', () => {
    expect(locate({ x: 2, y: -1 })).toEqual({ lat: 85, lng: 180 });
    expect(stepPin({ lat: -90, lng: 120 }, 'ArrowDown', true).lat).toBe(-90);
    expect(stepPin({ lat: 24, lng: 120 }, 'ArrowRight', false).lng).toBe(120.5);
    expect(zoomAt({ x: 1, y: 0 }, 0.1)).toEqual(world);
    expect(zoomAt({ x: 2, y: 0 }, 100)).toEqual({ x: 1, y: 0, zoom: 100 });
    expect(atlasSize({ width: 320, height: 380 }, 2)).toEqual({ width: 760, height: 760 });
  });
  it('groups marks across neighbouring cells and keeps the anchor on a chosen position', () => {
    const pins: FanMapState['pins'] = [
      { lat: 0, lng: -1, color: 'red', count: 2 },
      { lat: 0, lng: 1, color: 'pink', count: 9 },
    ];
    expect(
      groupPins({ signedIn: false, pins, own: null }, { width: 360, height: 180 }, 20),
    ).toEqual([{ ...project({ lat: 0, lng: -1 }), count: 11, colors: ['red', 'pink'] }]);
  });
  it('anchors a shared place at the signed-in heart and keeps each color once', () => {
    const place = { lat: 43.5, lng: 4 };
    const state: FanMapState = {
      signedIn: true,
      own: { ...place, color: 'gold' },
      pins: [
        { ...place, color: 'gold', count: 1 },
        { ...place, color: 'pink', count: 3 },
        { ...place, color: 'violet', count: 1 },
      ],
    };
    expect(groupPins(state, { width: 360, height: 360 }, 20)).toEqual([
      { ...project(place), own: true, count: 5, colors: ['gold', 'pink', 'violet'] },
    ]);
  });
  it('splits nearby pins on zoom without counting the owner twice', () => {
    const state: FanMapState = {
      signedIn: true,
      own: { lat: 0, lng: 0, color: 'blue' },
      pins: [
        { lat: 0, lng: 0, color: 'blue', count: 3 },
        { lat: 0, lng: 1, color: 'red', count: 1 },
      ],
    };
    expect(groupPins(state, { width: 360, height: 180 }, 18)).toMatchObject([
      { own: true, count: 4, colors: ['blue', 'red'] },
    ]);
    expect(groupPins(state, { width: 7200, height: 3600 }, 18)).toMatchObject([
      { own: true, count: 3, colors: ['blue'] },
      { count: 1, colors: ['red'] },
    ]);
    expect(groupPins({ ...state, own: null }, { width: 360, height: 180 }, 18)).toMatchObject([
      { count: 4 },
    ]);
  });
});
