'use client';

import { useEffect, useState } from 'react';

export const reducedTyping = '(prefers-reduced-motion: reduce)';

export function TypedAnswer({
  text,
  onFinish,
}: {
  text: string;
  onFinish: (skip: boolean) => void;
}) {
  const [length, setLength] = useState(0);

  useEffect(() => {
    const preference = window.matchMedia(reducedTyping);
    if (preference.matches || !Intl.Segmenter) {
      onFinish(true);
      return;
    }
    const ends = Array.from(
      new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text),
      ({ index, segment }) => index + segment.length,
    );
    const duration = Math.min(1900, Math.max(450, ends.length * 22));
    const pause = Math.min(950, 570 + ends.length * 3);
    const start = performance.now() + pause;
    let frame = 0;
    function tick(now: number) {
      const elapsed = Math.max(0, now - start);
      if (elapsed >= duration) {
        onFinish(false);
        return;
      }
      setLength(ends[Math.floor((elapsed / duration) * ends.length)] ?? text.length);
      frame = requestAnimationFrame(tick);
    }
    const timer = window.setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, pause);
    function stop() {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    }
    function skip() {
      stop();
      onFinish(true);
    }
    preference.addEventListener('change', skip);
    return () => {
      stop();
      preference.removeEventListener('change', skip);
    };
  }, [text, onFinish]);

  return length ? (
    <>
      <span data-chat-answer-visual>{text.slice(0, length)}</span>
      <span className="typed-answer__measure">{text.slice(length)}</span>
    </>
  ) : (
    <span className="chat-typing">
      <i />
      <i />
      <i />
    </span>
  );
}
