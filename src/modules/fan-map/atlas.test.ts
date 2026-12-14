import { describe, expect, it } from 'vitest';

import { atlasSize, groupPins, locate, project, stepPin, world, zoomAt } from './atlas';

describe('fan atlas', () => {
  it('matches the printed meridians at the poles and equator', () => {
    expect(project({ lat: 90, lng: 180 })).toEqual({ x: 0.87, y: 0 });
    expect(project({ lat: 0, lng: -180 })).toEqual({ x: 0, y: 0.5 });
    for (const lat of [-90, -47, 0, 25.5, 50, 90]) {
      for (const lng of [-180, -92.5, 0, 30, 180])
        expect(locate(project({ lat, lng }))).toEqual({ lat, lng });
    }
  });
  it('bounds touch, keyboard and zoom changes', () => {
    expect(locate({ x: 2, y: -1 })).toEqual({ lat: 90, lng: 180 });
    expect(stepPin({ lat: -90, lng: 120 }, 'ArrowDown', true).lat).toBe(-90);
    expect(stepPin({ lat: 24, lng: 120 }, 'ArrowRight', false).lng).toBe(120.5);
    expect(zoomAt({ x: 1, y: 0 }, 0.1)).toEqual(world);
    expect(zoomAt({ x: 2, y: 0 }, 100)).toEqual({ x: 1, y: 0, zoom: 24 });
    expect(atlasSize({ width: 320, height: 380 }, 2)).toEqual({ width: 640, height: 320 });
  });
  it('groups marks across neighbouring cells and keeps the anchor on a chosen position', () => {
    const pins = [
      { lat: 0, lng: -1, count: 2 },
      { lat: 0, lng: 1, count: 9 },
    ];
    expect(
      groupPins({ signedIn: false, pins, own: null }, { width: 360, height: 180 }, 20),
    ).toEqual([{ ...project({ lat: 0, lng: -1 }), count: 11 }]);
  });
  it('splits nearby pins on zoom without counting the owner twice', () => {
    const state = {
      signedIn: true,
      own: { lat: 0, lng: 0 },
      pins: [
        { lat: 0, lng: 0, count: 3 },
        { lat: 0, lng: 1, count: 1 },
      ],
    };
    expect(groupPins(state, { width: 360, height: 180 }, 18)).toMatchObject([{ count: 3 }]);
    expect(groupPins(state, { width: 7200, height: 3600 }, 18)).toMatchObject([
      { count: 2 },
      { count: 1 },
    ]);
    expect(groupPins({ ...state, own: null }, { width: 360, height: 180 }, 18)).toMatchObject([
      { count: 4 },
    ]);
  });
});
