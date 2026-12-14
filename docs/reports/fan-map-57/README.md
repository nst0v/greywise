# Карта фан-клуба

[Телефон](phone.png) · [На узком экране](small.png) · [Українською](uk.png) · [Получение награды](toast.png) · [Медаль](medal.png) · [На весь экран](full.png) · [Список](list.png) · [Группа](group.png) · [Компьютер](desktop.png) · [Приближение](zoom.png)

[Поиск города](search.png) · [Выбранный город](city.png) · [Выбор точки вручную](manual.png) · [Ник и подпись](signature.png) · [Тёмная тема](dark.png) · [Награды](rewards.png)

В примере с [личной булавкой](shared.png) семь вымышленных зрителей выбрали Киев и использовали все шесть цветов. Сердце открывает редактор, число рядом с ним — [подписи группы](notes.png). При [максимальном приближении](shared-zoom.png) видны все цвета.

## Проверка вручную

1. Откройте [фан-клуб](http://localhost:3000/ru/fans). Коснитесь сердца или числа группы. Карточка с подписями откроется сразу, без приближения. По пять человек на странице. Внизу можно приблизить место.
2. Нажмите на число участников в левом нижнем углу карты. Откроется общий список. Значок справа от участника показывает его место на карте. Нажмите кнопку с глобусом для возврата к обзору мира.
3. Нажмите «На весь экран». Переместите карту, откройте подписи и вернитесь к карте. Закройте её крестиком. Обычное нажатие на пустое место оставляет форму закрытой, двойное приближает карту.
4. Нажмите «Добавить» с сердцем. На телефоне стрелка подходит к кнопке снизу, на компьютере — слева. Найдите город и выберите его в подсказках. Убедитесь, что рядом с названием появилась галочка. Выберите цвет и по желанию добавьте текст до 140 символов. Войдите в той же вкладке, проверьте настройки показа ника и сохраните. Вход сам по себе ничего не публикует.
5. При первом сохранении появляется уведомление «Сердце на карте» с конфетти. Проверьте, что его можно закрыть или закрепить медаль в профиле. Убедитесь, что после обновления страницы уведомление и приглашение со стрелкой исчезли.
6. Нажмите на своё сердце или карандаш. Нажмите «Выбрать на карте», чтобы вручную отметить любое место. Стрелки на клавиатуре передвигают булавку. Отключите показ ника и сохраните. Число участников должно остаться прежним. В другом браузере видна подпись без имени.
7. В [украинской версии](http://localhost:3000/uk/fans) проверьте сохранённую булавку. Отмените удаление, затем подтвердите. После перезагрузки вместо карандаша снова видна кнопка «Додати» с сердцем. Медаль остаётся в [коллекции](http://localhost:3000/uk/fans/badges). Город в [публикациях авторов](http://localhost:3000/uk/fans/map) от этого не меняется.

8. Получите другую награду, например за пять реакций на разные работы в галерее. После обработки события откройте страницу сайта. Каждая новая награда показывается по очереди. При включённом уменьшении движения изображение, название и кнопки остаются видны без конфетти.

## Автоматические проверки

Для проверки сохранения используйте отдельную локальную базу PostgreSQL с именем вида `greywiese_<name>_test`, тестовый режим платежей и свободный порт, совпадающий с `NEXT_PUBLIC_SITE_URL`. Playwright запускает собранный сервер. Тест создаёт временного участника и удаляет его в конце. Выполняйте команды по очереди. Vitest и Playwright сверяют общее число булавок до и после записи в одну тестовую базу.

```sh
pnpm db:migrate
pnpm i18n:check
pnpm design:check
pnpm exec vitest run --maxWorkers=1 src/modules/fan-map src/modules/badges src/modules/security/csp.test.ts src/modules/auth/post-return.test.ts tests/unit/fan-presentation.test.tsx tests/unit/fan-map-pins.test.tsx tests/unit/fan-map-draft.test.ts tests/unit/fan-map-count.test.ts tests/integration/fan-map.test.ts
pnpm build
pnpm exec playwright test tests/e2e/fan-map.spec.ts tests/e2e/badge-unlock.spec.ts tests/e2e/award-collections.spec.ts
pnpm exec playwright test tests/e2e/fan-interface.spec.ts tests/e2e/control-feedback.spec.ts -g 'fan frames|club links'
```

[Решения по приватности и данным карты](../../decisions.md#2026-12-14--карта-зрителей-и-награды-фан-клуба)

[Карта, цвета и источники](../../decisions.md#2026-12-14--подробная-карта-зрителей)

[Как показываем имена и подписи](../../decisions.md#2026-12-14--подписи-к-булавкам)

[Как открыть карту и выбрать город](../../decisions.md#2026-12-14--карта-и-выбор-города-в-одно-нажатие)

## Медаль «Сердце на карте»

Для миниатюры используем [WebP 192 × 192](../../../public/icons/awards/map-heart.webp), для [карточки награды](medal.png) — [WebP 480 × 480](../../../public/icons/awards/large/map-heart.webp). Исходное изображение создано встроенным ImageGen с прозрачным фоном по двум образцам из коллекции портала. Размеры для интерфейса подготовлены в sharp.

<details>
<summary>Промпт ImageGen</summary>

```text
Create one new original club award medal, a perfectly round luxury jewelry medallion. Both supplied images are style references from the same existing matching collection. Exact frontal orthographic camera, no tilt. Same proportions, art direction, miniature gold beaded rim and polished highlights as the gold crown medal. Replace the crown and rays with a beautiful gold relief world globe, gold continents on rich petrol-teal enamel ocean with sparse fine golden meridians. The main focal point set high on the globe, one substantial convex, elegant ruby-red enamel heart with a fine raised yellow gold rim and a single short visible fine gold map tack needle pointing directly downward underneath it, like an actual heart-headed bulletin board pin stuck in a map. The ruby heart must be clearly visible and wide, about 46% the width of the coin, very legible at thumbnail size, plenty of teal around it. Preserve the glossy green enamel leaves, gold wire stems and exactly three white porcelain five-petal jasmine flowers in a small low crescent across the bottom rim like first reference. Exquisitely detailed studio jewelry photography, no text, no writing or letters, no stars, no crown, no ribbon, no hanging loop, no other objects. ONE coin centered in a square canvas, all edges visible and uncropped, 5 percent transparent margin. The metal outer rim is circular, intact. Completely transparent outside the medal, no background, no cast shadow.
```

</details>
