import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PlanCard, VipLock } from '@/components/brand/cards';
import { ChatFAQ } from '@/components/brand/chat-faq';
import { SectionShell } from '@/components/brand/compositions';
import { ViewfinderCTA } from '@/components/brand/interactions';
import { FloatingReelCard } from '@/components/brand/reels';
import { contentCopy } from '@/modules/public-content/copy';

const cameraLabels = {
  title: 'Кадр для себе',
  intro: 'Спершу подивись на кадр.',
  cameraLabel: 'Відкрити камеру',
  recordLabel: 'Долучитися до клубу',
  closeLabel: 'Вимкнути камеру',
  errorLabel: 'Камера недоступна.',
  previewLabel: 'Лише попередній перегляд. Нічого не надсилається.',
  recLabel: 'КАМЕРА',
};

const planProps = {
  title: 'Поруч',
  features: [
    { label: 'Записи', included: true },
    { label: 'Зустрічі', included: false },
  ],
  price: '100 ₴',
  actionLabel: 'Обрати',
  installmentLabel: 'Частинами',
  soldOutLabel: 'Місць немає',
  imageLabel: 'Місце для фото',
  href: '/uk/checkout',
};
const chatProps = {
  title: 'Поговорімо',
  questions: [{ question: 'Як почати?', answer: 'З першого кадру.' }],
  artistName: 'greywiese',
  copy: contentCopy('uk'),
  unavailableLabel: 'Підтримка ще не підключена.',
};
const lockProps = {
  title: 'Для учасників',
  description: 'Тут з’явиться запис.',
  actionLabel: 'Долучитися',
};
const reelProps = {
  title: '<script>alert(1)</script>',
  platform: 'Відео',
  placeholder: 'Місце для відео',
};
const sectionProps = { title: 'Епізоди', ghost: 'ЕПІЗОДИ', surface: 'olive' as const };

describe('visual-only brand components', () => {
  it('keeps unavailable plans and installment actions disabled even if passed a destination', () => {
    const markup = renderToStaticMarkup(<PlanCard {...planProps} />);
    expect(markup).not.toContain('href="/uk/checkout"');
    expect(markup.match(/disabled=""/gu)).toHaveLength(2);
    expect(markup).toContain('<s>Зустрічі</s>');
  });

  it('does not make the camera active or expose a recording control before an explicit action', () => {
    const markup = renderToStaticMarkup(<ViewfinderCTA {...cameraLabels} />);
    expect(markup).not.toContain('<video');
    expect(markup).toContain(cameraLabels.cameraLabel);
    expect(markup).toContain('class="record-button" disabled=""');
    expect(markup).toContain('00:00');
  });

  it('never presents a support submit or unlock as available without a destination', () => {
    const markup = renderToStaticMarkup(
      <>
        <ChatFAQ {...chatProps} />
        <VipLock {...lockProps} />
      </>,
    );
    expect(markup).toContain('Підтримка ще не підключена.');
    expect(markup).not.toContain('<form');
    expect(markup).toContain('disabled=""');
    expect(markup).not.toContain('href=');
  });

  it('preserves escaped captions and shows no invented reel counts', () => {
    const markup = renderToStaticMarkup(<FloatingReelCard {...reelProps} />);
    expect(markup).not.toContain('<script>');
    expect(markup).toContain('&lt;script&gt;');
    expect(markup).not.toContain('reel-metrics');
  });

  it('keeps decorative ghost words out of the accessible heading structure', () => {
    const markup = renderToStaticMarkup(<SectionShell {...sectionProps} />);
    expect(renderToStaticMarkup(<SectionShell {...sectionProps} headingLevel={1} />)).toContain(
      '<h1 class="brand-title">',
    );
    expect(markup).toContain('surface-olive');
    expect(markup).toContain('aria-hidden="true" class="ghost-title"');
    expect(markup).toContain('<h2 class="brand-title">Епізоди</h2>');
  });

  it('starts with one greeting and no preselected answer or draft submission', () => {
    const askHref = '/uk/questions#ask';
    const markup = renderToStaticMarkup(<ChatFAQ {...chatProps} askHref={askHref} />);
    expect(markup).toContain('role="log"');
    expect(markup).toContain(chatProps.copy.faqChat.greeting);
    expect(markup).toContain('aria-pressed="false"');
    expect(markup).toContain('href="/uk/questions#ask"');
    expect(markup).not.toContain('З першого кадру.');
    expect(markup).not.toContain(chatProps.unavailableLabel);
    expect(markup.match(/<h2\b/gu)).toHaveLength(1);
    expect(markup).not.toContain('<h3');
  });

  it('omits empty chats and escapes the question supplied by the editor', () => {
    expect(renderToStaticMarkup(<ChatFAQ {...chatProps} questions={[]} />)).toBe('');
    const questions = [{ question: '<script>test</script>', answer: 'Так' }];
    const markup = renderToStaticMarkup(<ChatFAQ {...chatProps} questions={questions} />);
    expect(markup).toContain('&lt;script&gt;test&lt;/script&gt;');
  });
});
