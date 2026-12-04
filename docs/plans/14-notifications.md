# Respectful notifications

- Reuse Notifications, NotificationPrefs, NotificationDeliveries, TelegramLinks and Announcements.
- Centralize recipient-localized rendering and all new delivery in src/modules/notifications.
- Keep existing enum values and add followed activity, videos, posts, reminders, uploads and digest.
- Queue delivery through Payload Jobs with durable receipts, retry backoff and channel limits.
- Recheck account state, preferences, content access, quiet hours and the daily push cap at send time.
- Add type-by-channel preferences, timezone-aware quiet hours and signed per-type email unsubscribe.
- Add a private grouped inbox, unread bell and same-origin mark-all-read action.
- Link Telegram through hashed one-use fifteen-minute tokens and a secret-verified webhook.
- Localize bot commands, category keyboard, deep links and blocked-channel handling.
- Route forum, content, payment, order, upload, contest and badge events into the queue.
- Add scheduled event/merch/renewal reminders and a batched weekly digest.
- Extend the artist announcement editor with audience targeting, preview and scheduled delivery.
- Commit additive Payload migrations, generated types and import maps; add no dependencies.
- Verify all types/channels with fake transports, bot simulation and bilingual email snapshots.
- Add notify:demo and operating instructions for Mailpit and an explicitly selected test chat.
- Risks: external acknowledgements may be lost; live email/Telegram require owner credentials.
