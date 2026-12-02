'use client';

import { useEffect, useRef, useState } from 'react';

export function TypedAnswer({ answer }: { answer: string }) {
  const visual = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(answer);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    function reveal() {
      window.cancelAnimationFrame(frame);
      setVisible(answer);
      const node = visual.current;
      if (preference.matches || !node || !answer) return;
      const duration = Number.parseFloat(
        getComputedStyle(node).getPropertyValue('--duration-typing'),
      );
      if (!Number.isFinite(duration) || duration <= 0) return;
      const characters = Array.from(
        new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(answer),
        ({ segment }) => segment,
      );
      const start = performance.now();
      setVisible('');
      function tick(now: number) {
        const count = Math.ceil(((now - start) / duration) * characters.length);
        setVisible(characters.slice(0, count).join(''));
        if (count < characters.length) frame = window.requestAnimationFrame(tick);
      }
      frame = window.requestAnimationFrame(tick);
    }
    reveal();
    preference.addEventListener('change', reveal);
    return () => {
      window.cancelAnimationFrame(frame);
      preference.removeEventListener('change', reveal);
    };
  }, [answer]);

  return (
    <>
      <span className="sr-only" aria-live="polite" aria-atomic="true" data-chat-answer-accessible>
        {answer}
      </span>
      <div className="typed-answer" aria-hidden="true" ref={visual}>
        <p className="typed-answer__measure">{answer}</p>
        <p data-chat-answer-visual>{visible}</p>
      </div>
    </>
  );
}
