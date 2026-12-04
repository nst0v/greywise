import type { Locale } from '@/i18n/config';

type CommerceFactory = (
  locale: Locale,
  index: number,
  refs: Record<string, number>,
) => Record<string, unknown>;

function reference(refs: Record<string, number>, key: string): number {
  const id = refs[key];
  if (id === undefined) throw new Error(`Missing factory reference: ${key}`);
  return id;
}

const prices = [
  { currency: 'RUB', amount: 150000, vipAmount: 120000 },
  { currency: 'UAH', amount: 70000, vipAmount: 56000 },
  { currency: 'EUR', amount: 1500, vipAmount: 1200 },
];

export const commerceFactories: Record<string, CommerceFactory> = {
  plans: (locale, index) => ({
    code: `demo-club-${locale}-${index}`,
    name: locale === 'ru' ? `Ближе к музыке ${index}` : `Поруч із музикою ${index}`,
    tagline: locale === 'ru' ? 'Песни и разговоры для своих.' : 'Пісні й розмови в нашому колі.',
    perks: [{ text: locale === 'ru' ? 'Записи со студийных встреч' : 'Записи зустрічей у студії' }],
    level: 1,
    sort: index,
    isActive: false,
    prices: prices.map(({ currency, amount }) => ({ currency, amount, interval: 'month' })),
  }),
  subscriptions: (locale, index, refs) => ({
    user: reference(refs, 'users'),
    plan: reference(refs, 'plans'),
    status: 'pending',
    provider: 'fake',
    providerSubscriptionId: `demo-subscription-${locale}-${index}`,
    currency: locale === 'uk' ? 'UAH' : 'RUB',
    amount: 150000,
    currentPeriodStart: '2030-01-01T00:00:00.000Z',
    currentPeriodEnd: '2030-02-01T00:00:00.000Z',
  }),
  payments: (locale, index, refs) => ({
    user: reference(refs, 'users'),
    subscription: reference(refs, 'subscriptions'),
    provider: 'fake',
    providerPaymentId: `demo-payment-${locale}-${index}`,
    idempotencyKey: `demo-key-${locale}-${index}`,
    status: 'pending',
    amount: 150000,
    currency: locale === 'uk' ? 'UAH' : 'RUB',
    payload: { demo: true },
  }),
  promoCodes: (locale, index) => ({
    code: `DEMO-${locale}-${index}`,
    type: 'percent',
    value: 10,
    maxUses: 10,
  }),
  giftSubscriptions: (locale, index, refs) => ({
    code: `demo-gift-${locale}-${index}`,
    plan: reference(refs, 'plans'),
    months: 1,
    buyer: reference(refs, 'users'),
  }),
  webhookEvents: (locale, index) => ({
    provider: 'fake',
    eventId: `demo-event-${locale}-${index}`,
    payload: { demo: true },
    status: 'pending',
    attempts: 0,
  }),
  productCategories: (locale, index) => ({
    title: locale === 'ru' ? `Вещи на память ${index}` : `Речі на згадку ${index}`,
  }),
  products: (locale, index, refs) => ({
    category: reference(refs, 'productCategories'),
    title: locale === 'ru' ? `Блокнот для песен ${index}` : `Нотатник для пісень ${index}`,
    isActive: false,
    prices: prices.map((price) => ({ ...price })),
    variants: [
      {
        sku: `DEMO-NOTEBOOK-${locale}-${index}`,
        options: [
          {
            name: locale === 'ru' ? 'Обложка' : 'Обкладинка',
            value: locale === 'ru' ? 'Бумажная' : 'Паперова',
          },
        ],
        stock: 5,
        reserved: 0,
      },
    ],
  }),
  carts: (locale, index, refs) => ({
    user: reference(refs, 'users'),
    token: `demo-cart-fixture-${locale}-${index}-not-a-session`,
    currency: locale === 'uk' ? 'UAH' : 'RUB',
    items: [
      { product: reference(refs, 'products'), sku: `DEMO-NOTEBOOK-${locale}-${index}`, qty: 1 },
    ],
  }),
  orders: (locale, index, refs) => ({
    user: reference(refs, 'users'),
    number: `DEMO-${locale}-${index}`,
    status: 'pending',
    currency: locale === 'uk' ? 'UAH' : 'RUB',
    subtotal: 150000,
    discount: 0,
    shippingCost: 0,
    total: 150000,
    shippingMethod: 'pickup',
    items: [
      {
        sku: `DEMO-NOTEBOOK-${locale}-${index}`,
        titleSnapshot: locale === 'ru' ? 'Блокнот для песен' : 'Нотатник для пісень',
        price: 150000,
        qty: 1,
      },
    ],
  }),
  stockReservations: (locale, index, refs) => ({
    sku: `DEMO-NOTEBOOK-${locale}-${index}`,
    cart: reference(refs, 'carts'),
    qty: 1,
    expiresAt: '2030-02-01T00:00:00.000Z',
  }),
  shopInterests: (locale, index, refs) => ({
    product: reference(refs, 'products'),
    user: reference(refs, 'users'),
    email: `demo-shop-${locale}-${index}@example.invalid`,
    key: `demo-shop-interest-${locale}-${index}`,
    locale,
    kind: 'showcase',
  }),
  stockAdjustments: (locale, index, refs) => ({
    product: reference(refs, 'products'),
    actor: reference(refs, 'users'),
    sku: `DEMO-NOTEBOOK-${locale}-${index}`,
    delta: 1,
    beforeStock: 4,
    afterStock: 5,
    reason: locale === 'ru' ? 'Проверка учёта склада' : 'Перевірка складського обліку',
  }),
  adRequests: (locale, index) => ({
    locale,
    company: locale === 'ru' ? `Пример студии ${index}` : `Приклад студії ${index}`,
    contactName: locale === 'ru' ? 'Демонстрационная команда' : 'Демонстраційна команда',
    email: `demo-studio-${locale}-${index}@example.invalid`,
    message:
      locale === 'ru'
        ? 'Это пример обращения для проверки панели.'
        : 'Це приклад звернення для перевірки панелі.',
    status: 'new',
  }),
  pageViews: (locale, index) => ({
    date: '2030-01-01T00:00:00.000Z',
    path: `/${locale}/demo-${index}`,
    locale,
    referrerHost: '',
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
  }),
  shortLinks: (locale, index) => ({
    slug: `demo-${locale}-${index}`,
    targetPath: `/${locale}/music`,
  }),
};
