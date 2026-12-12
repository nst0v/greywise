import type { Locale } from '@/i18n/config';

const travel = {
  ru: {
    title: 'Куда мне поехать в следующий раз?',
    labels: ['Греция', 'Таиланд', 'США'],
  },
  uk: {
    title: 'Куди мені поїхати наступного разу?',
    labels: ['Греція', 'Таїланд', 'США'],
  },
};

export function tripPoll(locale: Locale) {
  const { title, labels } = travel[locale];
  return { title, options: labels.map((label) => ({ label })) };
}

export const tripNote = {
  series: 'together',
  format: 'projects',
  ru: [
    'Следующую поездку выбираете вы',
    'У меня открыты три вкладки с билетами. Греция, Таиланд или США?',
    'Голосуйте в разделе «Выбираем вместе». А здесь расскажите, куда вы бы пошли в первый же день. Особенно жду адреса маленьких кафе, где подают завтрак до обеда.',
  ],
  uk: [
    'Куди вирушимо цього разу?',
    'Дивлюся квитки до Греції, Таїланду й США. Допоможете обрати країну?',
    'Залиште свій голос у розділі «Обираємо разом». А в коментарях підкажіть, з чого почати перший день подорожі. Знаєте затишне місце, де можна поснідати опівдні?',
  ],
} satisfies { series: 'together'; format: 'projects' } & Record<Locale, [string, string, string]>;
