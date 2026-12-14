import { ChatFAQ } from '@/components/brand/chat-faq';
import { getCommonMessages } from '@/i18n/common';
import { contentCopy } from '@/modules/public-content/copy';
import { getSitePolicy } from '@/modules/settings/runtime';

import type { Locale } from '@/i18n/config';
import type { PublicContent } from '@/modules/public-content/types';

export async function FaqSection({
  questions,
  locale,
  title,
}: {
  questions: PublicContent['faqs'];
  locale: Locale;
  title?: string;
}) {
  if (!questions.length) return null;
  const copy = contentCopy(locale);
  const { features } = await getSitePolicy();
  return (
    <ChatFAQ
      title={title || copy.faq}
      artistName={getCommonMessages(locale).site.name}
      questions={questions}
      copy={{ faqChat: copy.faqChat }}
      askHref={features.questions ? `/${locale}/questions#ask` : undefined}
    />
  );
}
