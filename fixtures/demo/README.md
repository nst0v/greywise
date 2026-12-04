# Neutral demo media

`placeholder.mp4` is an eight-second, silent 360×640 MP4: a white canvas and the centered label «пример карточки», set in the repository’s licensed Golos font. It contains no motion, captured footage or third-party artwork.

The seed generates matching white raster placeholders and PCM WAV silence in `src/modules/demo/assets.ts`. Missing-image UI uses the localized label from the common catalog. The former abstract artwork generator and clip have been removed.

`pnpm demo:placeholders` replaces marked local demo images and exact 24×24 legacy factory examples in place. It keeps IDs and relationships; it never resets accounts or content. Back up the local database and storage before running it. The command refuses production/remote databases and uses the existing demo maintenance lock.
