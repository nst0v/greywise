import { expect, it } from 'vitest';

import { swipedVideo } from './swipe';

it('requires a deliberate swipe and respects the first and last video', () => {
  expect(swipedVideo(2, 5, 0, -80)).toBe(3);
  expect(swipedVideo(2, 5, 80, 0)).toBe(1);
  expect(swipedVideo(2, 5, 10, 10)).toBe(2);
  expect(swipedVideo(0, 5, 0, 80)).toBe(0);
  expect(swipedVideo(4, 5, 0, -80)).toBe(4);
});
