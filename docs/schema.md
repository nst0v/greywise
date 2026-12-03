# Portal data model

The application registers 60 portal collections, the append-only `authAuditLogs` collection, the private resumable `uploadSessions` collection and the reward receipt `badgeEvents` collection (63 total) and the existing `site-settings` global. Configuration lives in one file per collection under `src/collections`; `src/collections/index.ts` is the registry. Payload's own auth, jobs, migration, lock and version tables are infrastructure and are not separate portal entities.

`(L)` means independently stored Russian/Ukrainian content. `*` marks a required field. Array/group/block contents are stored by Payload in their generated child/localization tables. All collections have `createdAt`/`updatedAt`; authenticated users also have Payload's protected auth fields. Date values are instants stored in UTC; a separate timezone controls presentation.

## Relationships

The diagram includes the 61 domain/audit collections; private resumable upload sessions are infrastructure and omitted from this graph. Solid edges are Payload relationship fields, including relationships nested inside arrays or layout blocks. The edge label identifies the owning field path. For polymorphic `linkedItem`, the relationship is a Payload relationship to an allowlist; `targetCollection`/`targetId` and XP subjects are discriminator-plus-ID references rather than SQL foreign keys, and are listed separately below. A nested SKU belongs to `products.variants[]`, not a standalone variants collection.

```mermaid
erDiagram
    users {
        int id PK
        string nickname UK
        string telegramId UK
        int memberNumber UK
    }
    authAuditLogs {
        int id PK
        string action
    }
    socialAccounts {
        int id PK
    }
    media {
        int id PK
    }
    privateMedia {
        int id PK
    }
    albums {
        int id PK
        string slug_locale UK
    }
    tracks {
        int id PK
        string slug_locale UK
    }
    videos {
        int id PK
        string slug_locale UK
    }
    galleryAlbums {
        int id PK
        string slug_locale UK
    }
    galleryItems {
        int id PK
    }
    events {
        int id PK
        string slug_locale UK
    }
    eventAttendance {
        int id PK
    }
    ticketCodes {
        int id PK
        string codeHash UK
    }
    posts {
        int id PK
        string slug_locale UK
    }
    postCategories {
        int id PK
        string slug_locale UK
    }
    news {
        int id PK
        string slug_locale UK
    }
    pages {
        int id PK
        string key UK
        string slug_locale UK
    }
    faqs {
        int id PK
    }
    redirects {
        int id PK
        string fromPath UK
    }
    reels {
        int id PK
    }
    courses {
        int id PK
        string slug_locale UK
    }
    courseWaitlist {
        int id PK
    }
    courseEnrollments {
        int id PK
    }
    plans {
        int id PK
        string code UK
    }
    subscriptions {
        int id PK
    }
    payments {
        int id PK
        string idempotencyKey UK
    }
    promoCodes {
        int id PK
        string code UK
    }
    giftSubscriptions {
        int id PK
        string code UK
    }
    webhookEvents {
        int id PK
    }
    productCategories {
        int id PK
        string slug_locale UK
    }
    products {
        int id PK
        string slug_locale UK
    }
    carts {
        int id PK
        string token UK
    }
    orders {
        int id PK
        string number UK
    }
    stockReservations {
        int id PK
    }
    adRequests {
        int id PK
    }
    pageViews {
        int id PK
    }
    shortLinks {
        int id PK
        string slug UK
    }
    forumCategories {
        int id PK
        string slug_locale UK
    }
    threads {
        int id PK
    }
    posts_forum {
        int id PK
    }
    postRevisions {
        int id PK
    }
    reactions {
        int id PK
    }
    threadSubscriptions {
        int id PK
    }
    mentions {
        int id PK
    }
    favorites {
        int id PK
    }
    fanUploads {
        int id PK
    }
    contests {
        int id PK
        string slug_locale UK
    }
    contestVotes {
        int id PK
    }
    fanOfMonth {
        int id PK
        string month UK
    }
    badges {
        int id PK
        string code UK
    }
    userBadges {
        int id PK
    }
    xpEvents {
        int id PK
    }
    reports {
        int id PK
    }
    moderationActions {
        int id PK
    }
    appeals {
        int id PK
    }
    wordFilters {
        int id PK
    }
    notificationPrefs {
        int id PK
    }
    notifications {
        int id PK
    }
    notificationDeliveries {
        int id PK
    }
    telegramLinks {
        int id PK
        string chatId UK
        string tokenHash UK
    }
    announcements {
        int id PK
    }
    media ||--o{ users : "avatar"
    users ||--o{ socialAccounts : "user"
    users ||--o{ authAuditLogs : "user"
    users ||--o{ media : "uploadedBy"
    userBadges ||--o{ users : "pinnedBadges"
    media ||--o{ albums : "cover"
    albums ||--o{ tracks : "album"
    privateMedia ||--o{ tracks : "audio"
    privateMedia ||--o{ videos : "file"
    media ||--o{ videos : "poster"
    threads ||--o{ videos : "thread"
    galleryAlbums ||--o{ galleryItems : "album"
    media ||--o{ galleryItems : "photo"
    privateMedia ||--o{ galleryItems : "photo"
    threads ||--o{ events : "thread"
    events ||--o{ eventAttendance : "event"
    users ||--o{ eventAttendance : "user"
    events ||--o{ ticketCodes : "event"
    users ||--o{ ticketCodes : "claimedBy"
    media ||--o{ posts : "cover, seo.image"
    postCategories ||--o{ posts : "category"
    users ||--o{ posts : "author"
    threads ||--o{ posts : "thread"
    media ||--o{ pages : "layout[hero].image, layout[filmStrip].images"
    reels ||--o{ pages : "layout[reelsField].reels"
    courses ||--o{ pages : "layout[episodeCarousel].course, layout[plans].course"
    plans ||--o{ pages : "layout[plans].plans"
    faqs ||--o{ pages : "layout[chatFAQ].items"
    videos ||--o{ pages : "layout[videoEmbed].video"
    media ||--o{ reels : "poster"
    privateMedia ||--o{ reels : "video"
    posts ||--o{ reels : "linkedItem"
    tracks ||--o{ reels : "linkedItem"
    events ||--o{ reels : "linkedItem"
    courses ||--o{ reels : "linkedItem"
    fanUploads ||--o{ reels : "linkedItem"
    media ||--o{ courses : "cover, episodes[].cover, testimonials[].photo, nested fields"
    users ||--o{ courses : "instructor.user"
    faqs ||--o{ courses : "faqItems, layout[chatFAQ].items"
    reels ||--o{ courses : "reels, layout[reelsField].reels"
    courses ||--o{ courses : "layout[episodeCarousel].course, layout[plans].course"
    plans ||--o{ courses : "layout[plans].plans"
    videos ||--o{ courses : "layout[videoEmbed].video"
    courses ||--o{ courseWaitlist : "course"
    users ||--o{ courseWaitlist : "userId"
    users ||--o{ courseEnrollments : "user"
    courses ||--o{ courseEnrollments : "course"
    users ||--o{ subscriptions : "user"
    plans ||--o{ subscriptions : "plan"
    users ||--o{ payments : "user"
    subscriptions ||--o{ payments : "subscription"
    orders ||--o{ payments : "order"
    courses ||--o{ payments : "course"
    plans ||--o{ promoCodes : "plan"
    plans ||--o{ giftSubscriptions : "plan"
    users ||--o{ giftSubscriptions : "buyer, redeemedBy"
    productCategories ||--o{ products : "category"
    media ||--o{ products : "images"
    users ||--o{ carts : "user"
    products ||--o{ carts : "items[].product"
    users ||--o{ orders : "user"
    carts ||--o{ stockReservations : "cart"
    forumCategories ||--o{ threads : "category"
    users ||--o{ threads : "author"
    threads ||--o{ posts_forum : "thread"
    users ||--o{ posts_forum : "author"
    posts_forum ||--o{ posts_forum : "parent"
    posts_forum ||--o{ postRevisions : "post"
    users ||--o{ reactions : "user"
    threads ||--o{ threadSubscriptions : "thread"
    users ||--o{ threadSubscriptions : "user"
    posts_forum ||--o{ mentions : "post"
    users ||--o{ mentions : "mentionedUser"
    users ||--o{ favorites : "user"
    users ||--o{ fanUploads : "author"
    media ||--o{ fanUploads : "media, poster"
    contests ||--o{ fanUploads : "contest"
    events ||--o{ fanUploads : "linkedEvent"
    tracks ||--o{ fanUploads : "linkedTrack"
    videos ||--o{ fanUploads : "artistReply"
    fanUploads ||--o{ contests : "winnerUpload"
    contests ||--o{ contestVotes : "contest"
    fanUploads ||--o{ contestVotes : "upload"
    users ||--o{ contestVotes : "user"
    users ||--o{ fanOfMonth : "user"
    media ||--o{ badges : "icon"
    badges ||--o{ userBadges : "badge"
    users ||--o{ userBadges : "user, awardedBy"
    users ||--o{ xpEvents : "user"
    users ||--o{ reports : "reporter, handledBy"
    users ||--o{ moderationActions : "moderator, targetUser"
    users ||--o{ appeals : "user, decidedBy"
    moderationActions ||--o{ appeals : "action"
    users ||--o{ notificationPrefs : "user"
    users ||--o{ notifications : "user"
    notifications ||--o{ notificationDeliveries : "notification"
    users ||--o{ telegramLinks : "user"
```

Polymorphic target records are `reactions`, `favorites`, `reports`, `moderationActions`, `threads.linkedCollection/linkedId` and `xpEvents.subjectCollection/subjectId`. Their select values restrict the supported collection names. Domain writes must also authorize and resolve the target, because an ID pair is not a foreign key.

## Collection catalog

All content collections using policy **C**, and the specialized published community catalogs, enable Payload drafts, 25 retained versions and scheduled publish/unpublish. `publishedAt` is an additional publication guard; a future value never grants public access. Content records also carry `minLevel` (default zero) for the shared membership gate. Artist-managed language-bearing fields are localized; fan-authored text stays in its original language and uses an explicit language field where the model calls for it.

The access code describes collection-level rules. Protected fields can narrow the permission further. Membership data, consent/moderation fields, counters, provider payloads, inventory and connection-token fields do not become writable merely because the owner can update a document.

### Участники

| Collection       | Purpose and fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Access |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `users`          | Authentication, profile preferences, consent versions, moderation state, privacy and permanent member identity.<br>`nickname*`, `name`, `telegramId`, `telegramUsername`, `vkId`, `emailLoginEnabled`, `sessionVersion`, `onboardingCompletedAt`, `interests[]`, `pinnedBadges[]`, `ageConfirmedAt`, `ageConfirmedMinimum`, `anonymizedAt`, `avatar`, `bio`, `birthYear`, `timezone*`, `xp`, `level`, `consentPdAt`, `consentRulesAt`, `adultConfirmedAt`, `consentPdVersion`, `consentRulesVersion`, `lastSeenAt`, `bannedAt`, `bannedReason`, `shadowBannedAt`, `mutedUntil`, `privacy{}`, `city`, `countryCode`, `memberNumber`, `deletedAt`, `locale*`, `currency`, `roles*` | **U**  |
| `socialAccounts` | Provider identities linked to a portal account; provider identifiers cannot be reused.<br>`user*`, `provider*`, `providerId*`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | **O**  |

`authAuditLogs` records trusted security transitions (`user`, `action`, `details`). Only admins can read it; public/admin collection mutations cannot create, change or remove audit events. Provider identities use unique `users.telegramId` / `users.vkId`; `socialAccounts` remains a compatibility collection, with no second identity lookup source.

### Медиа

| Collection     | Purpose and fields                                                                                                                                             | Access |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `media`        | Public image metadata, localized alternative text, focal points, BlurHash and generated image sizes.<br>`blurhash`, `language`, `availableLocales`, `alt (L)*` | **M**  |
| `privateMedia` | Protected audio, photos and video metadata; a separate private S3 bucket.<br>`alt (L)*`, `blurhash`                                                            | **E**  |

### Музыка и видео

| Collection      | Purpose and fields                                                                                                                                                                                                 | Access |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| `albums`        | Localized releases, release dates, cover art and platform links.<br>`title (L)*`, `slug (L)*`, `description (L)`, `type*`, `releaseDate`, `cover`, `links[]`, `isPublished`                                        | **C**  |
| `tracks`        | Ordered tracks within releases, lyrics, private audio and membership access level.<br>`album*`, `title (L)*`, `slug (L)*`, `lyrics (L)`, `duration`, `audio`, `isExplicit`, `playCount`, `position`                | **C**  |
| `videos`        | Hosted or external videos with chapters, poster and discussion link.<br>`title (L)*`, `slug (L)*`, `description (L)`, `provider*`, `externalId`, `file`, `poster`, `chapters[]`, `thread`                          | **C**  |
| `galleryAlbums` | Localized photo album names and addresses.<br>`title (L)*`, `slug (L)*`                                                                                                                                            | **C**  |
| `galleryItems`  | Photos within albums, localized captions, access level and capture metadata.<br>`album*`, `photo*`, `caption (L)`, `blurhash`, `takenAt`                                                                           | **C**  |
| `reels`         | Short-form social video metadata, counters, landing-page ordering and linked portal content.<br>`platform*`, `kind*`, `title (L)*`, `poster`, `video`, `url`, `views`, `likes`, `linkedItem`, `sort`, `isFeatured` | **C**  |

### События

| Collection        | Purpose and fields                                                                                                                                                                                                                                                               | Access |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `events`          | Concerts and appearances with local venue copy, UTC start time, IANA timezone and coordinates.<br>`title (L)*`, `slug (L)*`, `description (L)`, `city (L)*`, `venue (L)*`, `countryCode`, `startsAt*`, `timezone*`, `ticketUrl`, `status*`, `lat`, `lng`, `goingCount`, `thread` | **C**  |
| `eventAttendance` | One attendance state per event, user and type; optional verification time.<br>`event*`, `user*`, `type*`, `verifiedAt`                                                                                                                                                           | **O**  |
| `ticketCodes`     | Hash-only ticket claims associated with an event; no plaintext ticket secret.<br>`event*`, `codeHash*`, `claimedBy`, `claimedAt`                                                                                                                                                 | **A**  |

### Журнал

| Collection       | Purpose and fields                                                                                                                                                                                                                                                                                    | Access |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `posts`          | Editorial articles with Lexical blocks, reading time, categories, localized SEO and migration references.<br>`title (L)*`, `slug (L)*`, `subtitle (L)`, `excerpt (L)`, `body (L)*`, `cover`, `category`, `tags[]`, `author*`, `readingTime`, `pinned`, `legacyUrl`, `legacyId`, `thread`, `seo{} (L)` | **C**  |
| `postCategories` | Localized editorial taxonomy.<br>`title (L)*`, `slug (L)*`                                                                                                                                                                                                                                            | **C**  |
| `news`           | Short dated announcements with localized text and pinning.<br>`title (L)*`, `slug (L)*`, `body (L)*`, `pinned`                                                                                                                                                                                        | **C**  |
| `pages`          | Stable page keys, localized layout blocks and legacy slug/body/SEO/status compatibility.<br>`key`, `layout[blocks] (L)`, `title (L)*`, `slug (L)*`, `body (L)*`, `seoTitle (L)`, `seoDescription (L)`, `status*`, `availableLocales`                                                                  | **P**  |
| `faqs`           | Localized questions and answers grouped and ordered for reuse.<br>`question (L)*`, `answer (L)*`, `group*`, `sort`                                                                                                                                                                                    | **C**  |

### Настройки

| Collection  | Purpose and fields                                                                                             | Access |
| ----------- | -------------------------------------------------------------------------------------------------------------- | ------ |
| `redirects` | Exact locale-aware permanent redirects between internal paths.<br>`fromPath*`, `toPath*`, `locale*`, `status*` | **E**  |

### Курсы

| Collection          | Purpose and fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Access |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `courses`           | Localized course landings, nested episodes, lessons, tariffs and pricing; enrollment protects paid episode bodies.<br>`title (L)*`, `slug (L)*`, `promise (L)`, `description (L)`, `cover`, `level`, `durationLabel (L)`, `status*`, `episodes[]`, `stats[]`, `audienceChecklist[]`, `outcomes[]`, `instructor{}`, `testimonials[]`, `faqItems`, `tariffs[]`, `schedule{}`, `reels`, `annotations[]`, `externalCheckoutUrl`, `nativeCheckoutEnabled`, `minLevelDiscount`, `order`, `layout[blocks] (L)` | **C**  |
| `courseWaitlist`    | Course interest records with email, recipient locale and optional user.<br>`course*`, `email*`, `userId`, `locale*`                                                                                                                                                                                                                                                                                                                                                                                     | **A**  |
| `courseEnrollments` | Dated course access grants, independently of VIP membership.<br>`user*`, `course*`, `source*`, `grantedAt*`, `expiresAt`                                                                                                                                                                                                                                                                                                                                                                                | **O**  |

### Подписки и платежи

| Collection          | Purpose and fields                                                                                                                                                                                                                                                          | Access |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `plans`             | Membership plan catalog with localized benefits, entitlement level and manual recurring prices.<br>`code*`, `name (L)*`, `tagline (L)`, `perks[]`, `level*`, `sort`, `isActive`, `prices[]*`                                                                                | **E**  |
| `subscriptions`     | Provider subscription state, covered period, cancellation and grace-period dates.<br>`user*`, `plan*`, `status*`, `provider*`, `providerSubscriptionId`, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `canceledAt`, `graceEndsAt`, `currency*`, `amount*` | **O**  |
| `payments`          | Payment ledger with integer amount, provider identity and idempotency key; provider payload is admin-only.<br>`user*`, `subscription`, `order`, `course`, `provider*`, `providerPaymentId`, `idempotencyKey*`, `status*`, `amount*`, `currency*`, `payload`, `paidAt`       | **O**  |
| `promoCodes`        | Dated promotions with usage limits and optional plan scope.<br>`code*`, `type*`, `value*`, `currency`, `maxUses`, `usedCount`, `startsAt`, `endsAt`, `plan`                                                                                                                 | **A**  |
| `giftSubscriptions` | Single-redemption membership gifts with buyer and recipient references.<br>`code*`, `plan*`, `months*`, `buyer*`, `redeemedBy`, `redeemedAt`                                                                                                                                | **O**  |
| `webhookEvents`     | Provider webhook inbox with unique event identity, processing state and attempt counter.<br>`provider*`, `eventId*`, `payload*`, `status*`, `attempts`                                                                                                                      | **A**  |

### Магазин

| Collection          | Purpose and fields                                                                                                                                                                                                                                                                     | Access |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `productCategories` | Localized shop taxonomy.<br>`title (L)*`, `slug (L)*`                                                                                                                                                                                                                                  | **C**  |
| `products`          | Localized products, scheduled drops, manual prices and nested SKU variants; inventory fields are staff-only.<br>`category*`, `title (L)*`, `slug (L)*`, `description (L)`, `images`, `isActive`, `isDrop`, `dropAt`, `isPreorder`, `vipEarlyAccessMinutes`, `prices[]*`, `variants[]*` | **C**  |
| `carts`             | User or token-associated baskets with currency and line items.<br>`user`, `token*`, `currency*`, `items[]`                                                                                                                                                                             | **O**  |
| `orders`            | Commercial order snapshots, totals, shipping metadata and immutable item title/price snapshots.<br>`user*`, `number*`, `status*`, `currency*`, `subtotal*`, `discount*`, `shippingCost*`, `total*`, `shippingMethod*`, `address`, `comment`, `items[]*`                                | **O**  |
| `stockReservations` | Expiring cart stock holds by SKU and quantity.<br>`sku*`, `cart*`, `qty*`, `expiresAt*`                                                                                                                                                                                                | **A**  |

### Деловые обращения

| Collection   | Purpose and fields                                                                                                       | Access |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ | ------ |
| `adRequests` | Artist-facing collaboration inquiries and handling state.<br>`company*`, `contactName*`, `email*`, `message*`, `status*` | **E**  |

### Статистика

| Collection   | Purpose and fields                                                                                                                                                                     | Access |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `pageViews`  | Daily aggregated traffic dimensions and atomic count, without raw visitor identities.<br>`date*`, `path*`, `locale*`, `referrerHost`, `utmSource`, `utmMedium`, `utmCampaign`, `count` | **A**  |
| `shortLinks` | Unique short-path keys mapped to internal targets with atomic click count.<br>`slug*`, `targetPath*`, `clicks`                                                                         | **E**  |

### Сообщество

| Collection            | Purpose and fields                                                                                                                                                                                                                                                                                                        | Access |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `forumCategories`     | Localized discussion categories with VIP/adult restrictions and counters.<br>`slug (L)*`, `title (L)*`, `description (L)`, `isVipOnly`, `isAdult`, `sort`, `threadsCount`, `postsCount`                                                                                                                                   | **FC** |
| `threads`             | Language-tagged forum topics with official/moderation flags, activity counters and ranking fields.<br>`category*`, `author*`, `title*`, `body*`, `language*`, `isPinned`, `isLocked`, `isOfficial`, `linkedCollection`, `linkedId`, `repliesCount`, `reactionsCount`, `viewsCount`, `hotScore`, `lastPostAt`, `deletedAt` | **FT** |
| `posts_forum`         | Language-preserving forum replies with parent/depth, visibility state and edit/deletion timestamps.<br>`thread*`, `author*`, `parent`, `depth*`, `body*`, `status*`, `reactionsCount`, `editedAt`, `deletedAt`                                                                                                            | **FP** |
| `postRevisions`       | Append-only history of forum post content.<br>`post*`, `body*`                                                                                                                                                                                                                                                            | **H**  |
| `reactions`           | Typed reactions to allowlisted polymorphic targets; deduplicated per actor and reaction type.<br>`user*`, `targetCollection*`, `targetId*`, `type*`                                                                                                                                                                       | **O**  |
| `threadSubscriptions` | Deduplicated per-user thread following.<br>`thread*`, `user*`                                                                                                                                                                                                                                                             | **O**  |
| `mentions`            | Deduplicated recipient mentions originating from a forum post.<br>`post*`, `mentionedUser*`                                                                                                                                                                                                                               | **O**  |
| `favorites`           | Deduplicated personal bookmarks for allowlisted targets.<br>`user*`, `targetCollection*`, `targetId*`                                                                                                                                                                                                                     | **O**  |

### Работы фанатов

| Collection     | Purpose and fields                                                                                                                                                                                                                                                                                                                                                                                     | Access |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| `fanUploads`   | Moderated fan images, videos and text, event/track context, moderation metadata and spotlight flags.<br>`author*`, `kind*`, `source*`, `media`, `poster`, `durationSec`, `caption`, `tags`, `language*`, `city`, `countryCode`, `status*`, `rejectedReason`, `likesCount`, `viewsCount`, `contest`, `linkedEvent`, `linkedTrack`, `perceptualHash`, `approvedAt`, `isFanVideoOfTheWeek`, `artistReply` | **FU** |
| `contests`     | Localized contest rules, prize, participation/voting periods and winning upload.<br>`slug (L)*`, `title (L)*`, `rules (L)*`, `prize (L)`, `startsAt*`, `endsAt*`, `votingEndsAt`, `status*`, `winnerUpload`                                                                                                                                                                                            | **C**  |
| `contestVotes` | One vote per contest and user, tied to a contest upload.<br>`contest*`, `upload*`, `user*`                                                                                                                                                                                                                                                                                                             | **O**  |
| `fanOfMonth`   | Artist-selected monthly fan spotlight with localized note.<br>`month*`, `user*`, `note (L)`                                                                                                                                                                                                                                                                                                            | **E**  |

### Значки и опыт

| Collection   | Purpose and fields                                                                                                                                                                         | Access |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| `badges`     | Localized badge catalog with rarity, machine-readable criteria and secret/active flags.<br>`code*`, `title (L)*`, `description (L)`, `icon`, `rarity*`, `criteria`, `isSecret`, `isActive` | **B**  |
| `userBadges` | Unique award of each badge to a user, including issuer and profile pin position.<br>`badge*`, `user*`, `awardedAt*`, `awardedBy`, `pinnedPosition`, `revokedAt`, `notifiedAt`, `sourceKey` | **O**  |
| `xpEvents`   | Revocable XP allocations with unique event identity.<br>`user*`, `type*`, `amount*`, `eventKey`, `occurredAt`, `revokedAt`, `subjectCollection`, `subjectId`                               | **O**  |

### Безопасность

| Collection          | Purpose and fields                                                                                                                                                                                | Access |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `reports`           | Safety reports with target, reason, priority and staff handling metadata.<br>`reporter*`, `targetCollection*`, `targetId*`, `reason*`, `details`, `status*`, `handledBy`, `handledAt`, `priority` | **S**  |
| `moderationActions` | Append-only moderator actions with affected user/content and optional duration.<br>`moderator*`, `targetUser`, `targetCollection`, `targetId`, `action*`, `reason*`, `durationMinutes`            | **H**  |
| `appeals`           | User appeal of a moderation action and staff decision.<br>`user*`, `action*`, `message*`, `status*`, `decidedBy`                                                                                  | **S**  |
| `wordFilters`       | Language-aware moderation patterns with kind, severity and category.<br>`locale*`, `pattern*`, `kind*`, `severity*`, `category*`                                                                  | **T**  |

### Уведомления

| Collection               | Purpose and fields                                                                                                                                  | Access |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `notificationPrefs`      | Per-user/channel/event notification choices and quiet-hour boundaries.<br>`user*`, `channel*`, `type*`, `enabled*`, `quietFrom`, `quietTo`          | **O**  |
| `notifications`          | Recipient-owned notification inbox with grouping and read timestamp.<br>`user*`, `type*`, `payload`, `readAt`, `groupKey`                           | **O**  |
| `notificationDeliveries` | Per-channel delivery attempts and errors for a notification.<br>`notification*`, `channel*`, `status*`, `error`                                     | **A**  |
| `telegramLinks`          | Unique Telegram chat links with hashed expiring connection tokens.<br>`user*`, `chatId*`, `linkedAt`, `tokenHash`, `tokenExpiresAt`                 | **O**  |
| `announcements`          | Localized, scheduled, audience-scoped messages and delivery channels.<br>`title (L)*`, `body (L)*`, `startsAt*`, `endsAt`, `audience*`, `channels*` | **AN** |

## Access matrix

`read` below always means an authorized Local API call with `overrideAccess: false`. A role named `vip` grants no paid entitlement by itself: the current, active subscription and active plan establish the access level. Suspended/deleted identities cannot gain staff or owner privileges. Role arrays may contain both a fan role and a staff role.

| Code | fan / vip                                                                             | moderator                                                    | artist                                      | admin                                               |
| ---- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------- | --------------------------------------------------- |
| C    | Read currently published content within actual entitlement level; no writes           | Read drafts/versions; no editorial writes                    | Read/create/update/delete, including drafts | Read/create/update/delete                           |
| P    | Same published-page read as C; no writes                                              | Read/create/update/delete for legacy editorial compatibility | Read/create/update/delete                   | Read/create/update/delete                           |
| E    | No access                                                                             | No access                                                    | Read/create/update/delete                   | Read/create/update/delete                           |
| A    | No access                                                                             | No access                                                    | No access                                   | Read/create/update/delete                           |
| O    | Read own records only; no direct writes                                               | Read own records only; no direct writes                      | Read own records only; no direct writes     | Read all records; no direct writes                  |
| T    | No access                                                                             | Read/create/update/delete                                    | Read/create/update/delete                   | Read/create/update/delete                           |
| U    | Read/update own profile; protected fields stay protected                              | Read/update own profile                                      | Read/update own profile                     | Manage users; grant roles and set moderation fields |
| M    | Read public images; no writes                                                         | Manage images                                                | Manage images                               | Manage images                                       |
| FC   | Read published categories permitted by current VIP entitlement and adult confirmation | Read drafts/categories                                       | Manage categories                           | Manage categories                                   |
| FT   | Read undeleted topics in permitted categories                                         | Manage topics                                                | Manage topics                               | Manage topics                                       |
| FP   | Read visible, undeleted replies in permitted topics/categories                        | Manage replies                                               | Manage replies                              | Manage replies                                      |
| FU   | Read approved uploads                                                                 | Manage/moderate uploads                                      | Manage/moderate uploads                     | Manage/moderate uploads                             |
| B    | Read active, non-secret badges                                                        | Read full badge catalog                                      | Manage badges                               | Manage badges                                       |
| AN   | Read messages in their active time window and permitted audience                      | Read all                                                     | Manage announcements                        | Manage announcements                                |
| H    | No access                                                                             | Read/create; update/delete denied                            | Read/create; update/delete denied           | Read/create; update/delete denied                   |
| S    | Read own report/appeal                                                                | Manage safety records                                        | Manage safety records                       | Manage safety records                               |

Anonymous readers receive only the public subsets described for C, P, M, FC, FT, FP, FU, B and AN. There is no anonymous write access. Owner-only records are read-only even for administrators; authorized domain services are responsible for financial, entitlement, ledger and counter writes. New fan write journeys are not exposed by this schema task.

Paid `courses.episodes[].body` additionally requires a current enrollment for that course (or staff access). An episode marked `isFreePreview` is public. Enrollment results are reused across a course's episodes within one request. A VIP subscription alone never grants access to a paid course. `privateMedia` metadata and underlying storage remain editor-only; product journeys must deliver private media through short-lived signed endpoints.

Unused collection REST endpoints are disabled; existing user auth/admin, Pages editorial endpoints and public media delivery remain enabled. GraphQL remains disabled. The admin interface uses the same collection and field access rules. Trusted backend writes must explicitly authorize the operation before using an access override.

## Unique constraints and indexes

Payload-generated indexes cover scalar filter/sort fields and every relationship, including nested array and layout-block relationships. `createdAt`, `updatedAt`, draft status and localized field indexes are generated with the schema. Every localized slug has a validation hook and a database unique `(slug, _locale)` index. Different documents may use the same slug in different locales. The diagram's `slug_locale` represents this composite, not a literal field.

- `users`: `nickname` unique; `telegramId` unique; `memberNumber` unique.
- `socialAccounts`: `UNIQUE (provider, providerId)`.
- `albums`: `slug` unique.
- `tracks`: `slug` unique.
- `videos`: `slug` unique.
- `galleryAlbums`: `slug` unique.
- `events`: `slug` unique.
- `eventAttendance`: `UNIQUE (event, user, type)`.
- `ticketCodes`: `codeHash` unique.
- `posts`: `slug` unique.
- `postCategories`: `slug` unique.
- `news`: `slug` unique.
- `pages`: `key` unique; `slug` unique.
- `redirects`: `fromPath` unique.
- `courses`: `slug` unique.
- `courseWaitlist`: `UNIQUE (course, email)`.
- `courseEnrollments`: `UNIQUE (user, course)`.
- `plans`: `code` unique.
- `subscriptions`: `UNIQUE (provider, providerSubscriptionId)`.
- `payments`: `idempotencyKey` unique; `UNIQUE (provider, providerPaymentId)`.
- `promoCodes`: `code` unique.
- `giftSubscriptions`: `code` unique.
- `webhookEvents`: `UNIQUE (provider, eventId)`.
- `productCategories`: `slug` unique.
- `products`: `slug` unique; `variants[].sku` unique.
- `carts`: `token` unique.
- `orders`: `number` unique.
- `stockReservations`: `INDEX (sku, expiresAt)`.
- `pageViews`: `UNIQUE (date, path, locale, referrerHost, utmSource, utmMedium, utmCampaign)`.
- `shortLinks`: `slug` unique.
- `forumCategories`: `slug` unique.
- `threads`: `INDEX (category, isPinned, lastPostAt)`.
- `reactions`: `UNIQUE (user, targetCollection, targetId, type)`.
- `threadSubscriptions`: `UNIQUE (thread, user)`.
- `mentions`: `UNIQUE (post, mentionedUser)`.
- `favorites`: `UNIQUE (user, targetCollection, targetId)`.
- `contests`: `slug` unique.
- `contestVotes`: `UNIQUE (contest, user)`.
- `fanOfMonth`: `month` unique.
- `badges`: `code` unique.
- `userBadges`: `UNIQUE (badge, user)`.
- `xpEvents`: unique `eventKey` contains the user/type/subject identity.
- `badgeEvents`: unique `key`; indexes on user/type/time and source collection/ID.
- Ticket claims additionally enforce a unique `(event, claimedBy)` pair where the claimant exists.
- `notificationPrefs`: `UNIQUE (user, channel, type)`.
- `telegramLinks`: `user` unique; `chatId` unique; `tokenHash` unique.

The custom SQL migration installs `pg_trgm` and `unaccent`, forum full-text indexes (`russian` for Russian; `simple` plus trigram search for Ukrainian), pending-work partial indexes and the descending thread/category/activity and hot-score indexes. The down migration removes the schema additions it owns; no production schema push is used.

`users.memberNumber` comes from a database sequence and remains immutable. Sequence allocation is concurrent-safe and permanent; deleted/rolled-back allocations may leave gaps. Variant SKU uniqueness is enforced in the product child table. Daily page-view dimensions are normalized before their composite unique constraint, so missing dimensions cannot create duplicate aggregates through SQL NULL semantics.

## Money, counters and events

All `amount`, `vipAmount`, totals, line prices and installment values are integer minor units bounded by JavaScript's safe integer range. RUB, UAH and EUR are supported with manual amounts and no automatic conversion. A currency/interval pair appears at most once in a price list. The data model records provider identities and statuses; payment execution remains behind the existing test-only provider interface.

Counter fields reject direct collection edits, including Local API access overrides. Editor updates lock and preserve live SQL values instead of restoring stale draft counters. Counter mutations use `src/lib/db/counters.ts` with a caller-provided active transaction, so the source write and SQL increment can commit or roll back together. The same restriction applies to likes/replies/going/play counts and other aggregate counters, including analytics counters. Stock and reservation quantities remain validated integer fields for their future transaction service. Owner-only ledger records deny update/delete; staff-only histories use their documented policy.

Collection `afterChange`/`afterDelete` hooks emit typed events through `src/lib/events.ts`. Listener registration is centralized; hooks carry the originating request so consumers can use the same transaction. This schema does not send notifications, charge a card, award badges or run unrequested product workflows.

Thread categories and existing replies' thread/parent references are immutable. Moving conversations requires a dedicated operation that transfers counters; ordinary edits cannot move them into another category.

## Nested course model

`episodes[]` stores numbered, localized titles/summaries and Lexical bodies, release dates, covers, free-preview flags and `lessons[]` with titles and durations. `instructor` supports either a user relationship or localized name/bio. Testimonials have localized attribution/text and optional media. `stats[]`, `audienceChecklist[]`, `outcomes[]`, `faqItems`, `reels` and annotations supply the existing course landing compositions without putting business behavior into React.

Each `tariffs[]` item carries a localized name, paper/peach/olive style, feature rows with tooltips/included flags, per-currency prices, installment terms, seat counts, availability and months of access after the season. Course availability and tariff availability are independent. `schedule` stores UTC dates plus a localized label. Native checkout defaults off. `layout` can override the standard landing composition; it uses the same blocks as pages.

## Layout blocks

`pages.layout` and `courses.layout` are localized block fields; the surrounding field owns the locale, so block text is not localized a second time. Editorial `posts.body` also supports these blocks through Lexical's Blocks feature.

| Block                                   | Stored content                              |
| --------------------------------------- | ------------------------------------------- |
| Hero (`hero`)                           | Title, text, media, button label and path   |
| ReelsField (`reelsField`)               | Related short videos                        |
| Manifesto (`manifesto`)                 | Heading and a short statement               |
| AudienceChecklist (`audienceChecklist`) | Heading and checklist text                  |
| StatsRow (`statsRow`)                   | Value/label rows                            |
| FilmStrip (`filmStrip`)                 | Related images and caption                  |
| EpisodeCarousel (`episodeCarousel`)     | Course relationship and heading             |
| ColumnList (`columnList`)               | Heading and text items                      |
| Plans (`plans`)                         | Course and/or membership plan relationships |
| ChatFAQ (`chatFAQ`)                     | Heading and FAQ relationships               |
| ViewfinderCTA (`viewfinderCTA`)         | Heading, button label and path              |
| RichText (`richText`)                   | Lexical content                             |
| VideoEmbed (`videoEmbed`)               | Video relationship and caption              |
| Divider (`divider`)                     | Structural separator, no content payload    |

## Global settings and compatibility

`site-settings` preserves its existing slug and announcement/footer/Telegram fields. It adds localized site title/description, localized social-link and contact-purpose labels, contact emails, dated media-kit figures and typed feature overrides. Read access is public; only artist/admin may update. Overrides are persisted configuration; applying them to application routing belongs to the feature behavior, not to this schema.

Existing `pages.status`, slug-based routes, body, flat SEO fields, locale coverage and explicit RU-to-UK copying remain available. Payload `_status` is the authoritative draft state and the compatibility hook synchronizes legacy status writes. New page keys default to stable generated values; existing documents can be backfilled by migration without changing their public paths. Legacy blog URLs/IDs have storage fields; the schema task does not invent or migrate source content.

## Factories and verification

Factories under `src/testing/factories` produce explicit Russian and Ukrainian sample records, reserved `.invalid` contact addresses and a relationship graph. `content.ts` exports the Lexical text builder plus content factories; identity/commerce/community factories are combined by the graph seeder. Demo content is local-only and visibly synthetic; no real user, artist photograph, ticket secret, transaction or payment credential is invented.

Run from the repository root:

```sh
pnpm db:fresh
pnpm payload migrate:down --force-accept-warning
pnpm payload migrate --force-accept-warning
pnpm db:seed
pnpm test --filter schema
pnpm typecheck
pnpm lint
pnpm db:seed:demo # optional, local-only bilingual sample data
pnpm dev
```

Open `http://localhost:3000/admin` using the locally seeded credentials in ignored `.local/admin-credentials.json`. Switch the interface language between Russian and Ukrainian and open each available collection. Content locale and interface language are separate controls. Migration, database and browser checks should be reported with their actual result; this document specifies the procedure, not a claim that every command has run.

## Verified on 2026-12-03

| Check                                                                    | Result                                                                                 |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| PostgreSQL 16.16: fresh, all five migrations down/up, administrator seed | Passed in an isolated local database                                                   |
| `pnpm test --filter schema` on PostgreSQL 16.16                          | 737 tests passed, including both complete bilingual graphs and concurrent SQL counters |
| `pnpm test`                                                              | 1,126 tests passed; module line coverage 92.9%                                         |
| `pnpm lint`, `pnpm typecheck`, `pnpm build`                              | Passed on Node 22.23.5                                                                 |
| Demo seed followed by a second demo seed                                 | Both passed; no duplicate graph was created                                            |
| Admin lists and settings in RU/UK                                        | All 60 collections passed on desktop and mobile Chromium                               |
| Representative mobile edit forms in RU/UK                                | Courses, posts, products, pages and users passed, including Lexical editors            |

The existing editorial browser journey also passed: translated sibling slugs, fallback content, locale switching and unauthorized-write rejection.

Browser checks used the isolated PostgreSQL 18 development instance; the full schema/migration checks also ran independently against the required PostgreSQL 16.16. No production deployment or real payment/delivery operation was performed.

## Resumable fan uploads

`uploadSessions` records the immutable owner, private object key, S3 multipart ID, declared MIME and byte limit, expiration and completion state. Its REST surface is disabled; the fan upload module authorizes every operation. `fanUploads` keeps processing state, private original/derivative keys, text/link metadata, rights and city consent. Only approved non-adult creations are public; pending/rejected records and internal keys are restricted to their author and staff. Soft deletion retains quota and contest history.

Contests support draft → submissions → voting → closed, preserving historical status aliases in migrations. The contest/user unique index remains the single-vote invariant. Payload Jobs deduplicate stage notifications and award bilingual winner/monthly badges.

## Reward engine extension (2026-12-04)

`badgeEvents` stores `user`, unique `key`, `type`, `subjectCollection`, `subjectId`, `occurredAt`, `revokedAt` and JSON `data`. Only trusted event/job services write receipts. A member can read their own receipts; admin can inspect them. Account exports include the ledger, and anonymization removes it with the other owner records.

The badge engine, transactional XP caps, revocation and public/admin journeys are described in [BADGES.md](BADGES.md). Users gain `privacy.leaderboardOptOut`; course enrollments gain editor-controlled `completedAt`. The artist can inspect awards and ticket imports through dedicated authorized actions; direct award/XP/ticket mutation remains denied.
