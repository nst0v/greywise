export function swipedVideo(index: number, count: number, deltaX: number, deltaY: number) {
  const delta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
  if (Math.abs(delta) < 70) return index;
  return Math.max(0, Math.min(count - 1, index + (delta < 0 ? 1 : -1)));
}
