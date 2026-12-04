export const paymentProviders = ['fake', 'yookassa', 'stripe', 'genericUa'] as const;
export const billingIntervals = ['month', 'year'] as const;
export const subscriptionStatuses = [
  'pending',
  'active',
  'pastDue',
  'canceled',
  'expired',
] as const;
export const paymentStatuses = ['pending', 'succeeded', 'failed', 'canceled', 'refunded'] as const;
export const promoTypes = ['percent', 'amount'] as const;
export const webhookStatuses = ['pending', 'processing', 'processed', 'failed'] as const;
export const orderStatuses = [
  'pending',
  'paid',
  'packing',
  'packed',
  'shipped',
  'completed',
  'delivered',
  'canceled',
  'refunded',
] as const;
export const shippingMethods = [
  'pickup',
  'post',
  'courier',
  'cdek',
  'russianPost',
  'novaPoshta',
] as const;
export const adRequestStatuses = [
  'new',
  'replied',
  'reviewing',
  'accepted',
  'declined',
  'closed',
] as const;

const labels: Record<string, readonly [string, string]> = {
  fake: ['Тестовый провайдер', 'Тестовий провайдер'],
  yookassa: ['ЮKassa', 'ЮKassa'],
  stripe: ['Stripe', 'Stripe'],
  genericUa: ['Украинский провайдер', 'Український провайдер'],
  month: ['Месяц', 'Місяць'],
  year: ['Год', 'Рік'],
  pending: ['Ожидает', 'Очікує'],
  active: ['Действует', 'Діє'],
  pastDue: ['Платёж просрочен', 'Платіж прострочено'],
  canceled: ['Отменено', 'Скасовано'],
  expired: ['Срок истёк', 'Строк минув'],
  succeeded: ['Оплачено', 'Сплачено'],
  failed: ['Ошибка', 'Помилка'],
  refunded: ['Возвращено', 'Повернено'],
  percent: ['Процент', 'Відсоток'],
  amount: ['Сумма', 'Сума'],
  processing: ['Обрабатывается', 'В обробці'],
  processed: ['Обработано', 'Оброблено'],
  paid: ['Оплачен', 'Сплачено'],
  packed: ['Собран', 'Зібрано'],
  delivered: ['Доставлен', 'Доставлено'],
  cdek: ['СДЭК', 'СДЕК'],
  russianPost: ['Почта России', 'Пошта Росії'],
  novaPoshta: ['Новая почта', 'Нова пошта'],
  packing: ['Собирается', 'Комплектується'],
  shipped: ['Отправлен', 'Відправлено'],
  completed: ['Завершён', 'Завершено'],
  pickup: ['Самовывоз', 'Самовивіз'],
  post: ['Почта', 'Пошта'],
  courier: ['Курьер', "Кур'єр"],
  new: ['Новая заявка', 'Нова заявка'],
  replied: ['Ответили', 'Відповіли'],
  reviewing: ['На рассмотрении', 'На розгляді'],
  accepted: ['Принято', 'Прийнято'],
  declined: ['Отклонено', 'Відхилено'],
  closed: ['Закрыто', 'Закрито'],
  RUB: ['Российский рубль', 'Російський рубль'],
  UAH: ['Украинская гривна', 'Українська гривня'],
  EUR: ['Евро', 'Євро'],
};

export function commerceOptions(values: readonly string[]) {
  return values.map((value) => {
    const label = labels[value];
    if (!label) throw new Error(`Missing commerce option label: ${value}`);
    return { value, label: { ru: label[0], uk: label[1] } };
  });
}
