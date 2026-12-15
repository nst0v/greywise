# Demo media

The WebP images in `photos/` are original AI-generated illustrations for this fictional demo. They show staged scenes and proposed products. There are no actual fan submissions or photos of the artist in this set.

- Eight lifestyle photographs supply the seeded blog, gallery, video covers, fan contributions and avatars. A scene may recur across different records.
- Five original AI-generated portraits in `public/demo-frames/` illustrate the latest fan videos. The public view pairs them with captions and Russian/Ukrainian image descriptions only for recognized, approved demo entries. Their videos remain the original signed samples. No database or object store refresh is needed.
- Each of the 13 shop items has its own image. The filename number matches the suffix of its demo slug.
- `placeholder.mp4` is a silent eight-second vertical contact sheet of four stills, encoded as H.264. The audio fixtures remain silent.
- Keep the demo notice visible in local previews and the admin panel. The [public site setting](../../docs/reg-ru-registration.md#переменные-и-перезапуск) only affects the banner. Replace the samples with cleared editorial material and approved product photography before launch.

Back up both the local database and the object store before running `pnpm demo:placeholders`. This guarded local update recognizes original examples by their file keys, content or original fields. It preserves existing record identifiers and adds the demo hoodie once. The seed uses the same source assets.

## Fan frame sources

The five 9∶16 WebP covers in `public/demo-frames/` were created with the built-in ImageGen tool. Each request combined the shared brief below with one scene.

Use case: photorealistic-natural. A single genuine-looking portrait 2:3 photograph to fill a 9:16 mobile travel diary card. Keep meaningful details inside the middle 75 percent width and above bottom 25 percent. Real textures, ambient light, casual spontaneous framing like an observant music fan with a phone camera. No typography, no watermark, no frame or borders, no logos, no collages, no visible text.

- `paris.webp` — The Eiffel Tower, Paris, from a window overlooking a softly sunlit neighborhood of beautiful cream Haussmann facades and slate rooftops with chimney pots. Warm early evening blush sky with fine clouds, tiny touches of greenery at the edges. The iconic iron lattice tower is unmistakable in the center against the bright sky, its tip with comfortable breathing space and its legs emerging behind the roofs. Intimate, restrained, dreamy but very lifelike.
- `concert.webp` — An intimate indoor indie concert seen from the audience. Silhouettes of heads at the bottom, one raised arm with a phone and a bright amber beam through stage haze, dark teal shadows and a blurred musician holding a guitar in the distance. Muted copper and dark charcoal, painterly light but real documentary photo. Capture the precise moment between two songs. No identifiable faces.
- `coast.webp` — A brilliant small red fishing boat floating on clear turquoise water just off a white rocky Mediterranean cliff, seen from a high coastal footpath. The red boat close to center is the focal point, rippled transparent water, textured limestone, patch of green pine in foreground, midday sun. Carefree vacation snapshot, no people.
- `tulips.webp` — A candid first person view looking down on a generous bunch of apricot and coral tulips with long leafy green stems poking out of an ivory canvas bag in a vintage bicycle's woven wicker basket. Soft afternoon spring sun casts branch shadows on the stone pavement behind it. The fresh petals are crisp and wonderfully real, pale yellow and coral pink, no people.
- `mountains.webp` — A single yellow and cream vintage electric train with red detailing rounding the bend through a high alpine valley under towering snow-capped rocky mountains. Low white clouds covering some jagged peaks. Emerald meadows, dark fir trees, early autumn morning, warm light touching the front of the train. View from a walking trail close to the track, charming timeless adventure shot. Strong clear shapes, unbranded, no visible text.
