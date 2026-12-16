# Sprout pose catalog

Every Sprout image in the app, what it shows, and how big it can be drawn before it looks soft.

**Max crisp size** = pixel height ÷ 3, in points. Phones with 3× screens draw 3 pixels per point, so
anything taller than this gets stretched and blurry. Use it as the largest `size` / `height` you give
the component.

## 1. Sticker poses (newest set, used by `SproutImage`)

Folder: `assets/sprout/sprout_poses/` · transparent background · each has a 12 px clear margin on
every side · glossy cartoon "sticker" style · component: `src/Components/sprout/SproutImage.tsx`.

| File | Key | What it shows | Pixels (w × h) | Max crisp (pt tall) |
|---|---|---|---|---|
| sprout_01_neutral.png | `neutral` | Calm, soft closed smile, glasses. The default "talking" Sprout. | 202 × 351 | 117 |
| sprout_02_laughing.png | `laughing` | Eyes squeezed shut, big open laugh, yellow burst lines. | 236 × 351 | 117 |
| sprout_03_camera.png | `camera` | Holding a camera beside the pot, small smile. | 209 × 352 | 117 |
| sprout_04_magnifier.png | `magnifier` | Peering through a magnifying glass, curious "o" mouth. | 229 × 354 | 118 |
| sprout_05_confused.png | `confused` | Small frown, orange question mark. | 214 × 356 | 118 |
| sprout_06_reading.png | `reading` | Reading an open green book with a leaf on it. | 237 × 357 | 119 |
| sprout_07_sleeping.png | `sleeping` | Eyes closed, "Zzz". | 227 × 335 | 111 |
| sprout_08_laptop.png | `laptop` | Peeking over a laptop with a leaf logo. | 218 × 336 | 112 |
| sprout_09_surprised.png | `surprised` | Wide eyes, small "o" mouth, yellow burst lines. | 226 × 330 | 110 |
| sprout_10_watering.png | `watering` | Happy closed eyes, pouring a green watering can, drops. | 254 × 334 | 111 |
| sprout_11_love.png | `love` | Smiling with red hearts around it. | 232 × 335 | 111 |
| sprout_12_chart.png | `chart` | Holding a small board with a rising bar chart. | 248 × 331 | 110 |
| sprout_13_explorer.png | `explorer` | Safari (pith) helmet, smiling. Ready to explore. | 223 × 331 | 110 |
| sprout_14_baby_sprout.png | `babySprout` | Laughing, a tiny seedling growing in the pot beside it, sparks. | 244 × 330 | 110 |
| sprout_15_rain.png | `rain` | Rain cloud and drops overhead, surprised look. | 239 × 336 | 112 |
| sprout_16_sunglasses.png | `sunglasses` | Black sunglasses, smug smile, sparkles. | 222 × 337 | 112 |
| sprout_17_breeze.png | `breeze` | Relaxed closed eyes, leaves and a blue wind swirl. | 245 × 332 | 110 |
| sprout_18_celebrate.png | `celebrate` | Eyes closed laughing, confetti. | 240 × 333 | 111 |

**Biggest safe size for the whole set: 110 pt tall** (the shortest pose). Use that when poses swap in
the same spot, so none of them ever gets blurry.

Files were **not renamed**. They already follow one pattern, nothing in the code points at them yet
except the new pose map, and teammates may already know them by these names. The short keys live in
the code instead.

## 2. Painterly poses (older set, used by `SproutArt`)

Folder: `assets/sprout/sprout_ui/` · transparent · all share one 357 × 591 canvas with the pot base
in the same place · softer painted style · component: `src/Components/SproutArt.tsx`.

| File | Key | What it shows | Pixels | Max crisp |
|---|---|---|---|---|
| sprout_camera.png | `camera` | Holding a camera, smiling. | 357 × 591 | 197 |
| sprout_cheer.png | `cheer` | Eyes closed, big grin. | 357 × 591 | 197 |
| sprout_magnifier.png | `magnifier` | Holding a magnifying glass, "o" mouth. | 357 × 591 | 197 |
| sprout_stand.png | `stand` | Standing tall, big smile. | 357 × 591 | 197 |
| sprout_wonder.png | `wonder` | Wide eyes, small "o" mouth. | 357 × 591 | 197 |

Used today on: plant scan, plant search, confirm step, plant page, Plant Clinic (health) screens.

## 3. Quiz faces (used by `SproutSays`)

Folder: `assets/sprout/` · transparent · 300 × 477 each · painterly · component:
`src/Components/sprout/SproutSays.tsx` (Sprout plus a speech bubble).

| File | Key | What it shows | Pixels | Max crisp |
|---|---|---|---|---|
| sprout_face_curious.png | `curious` | Wide eyes glancing to the side. | 300 × 477 | 159 |
| sprout_face_delighted.png | `delighted` | Happy squint, smile. | 300 × 477 | 159 |
| sprout_face_dreamy.png | `dreamy` | Half-closed eyes, soft smile. | 300 × 477 | 159 |
| sprout_face_happy.png | `happy` | Open eyes, smile. | 300 × 477 | 159 |
| sprout_face_wondering.png | `wondering` | Open eyes, small "o" mouth. | 300 × 477 | 159 |

Used today on: the onboarding question screens and the "All set" screen.

## 4. Plant page art (used through `plantPageArt.ts`)

Folder: `assets/plant_readings_page/` · transparent around the edges.

| File | Key | What it shows | Pixels | Max crisp |
|---|---|---|---|---|
| sprout_cheerful.png | `sproutCheerful` | Big bright eyes, excited burst lines. | 300 × 391 | 130 |
| sprout_doctor.png | `sproutDoctor` | Stethoscope, pot with a first-aid cross. | 309 × 403 | 134 |
| sprout_calendar.png | `sproutCalendar` | Sprout inside a calendar-page frame (dark card, cream border). Not a cut-out. | 267 × 252 | 84 |

Used today on: Home's "All set" card (cheerful) and the plant page.

## 5. Not poses (listed so nobody goes looking)

| File | What it is |
|---|---|
| assets/sprout/sprout_grow.mp4, sprout_idle.mp4 | Onboarding intro videos (Sprout grows, then idles). |
| assets/sprout/sprout_still.png (1098 × 1010) | Still frame for "reduce motion" on the intro. **Solid black background**, not a cut-out. |
| assets/sprout/grow/layers/*.png | Animation layers (pot, eyes, mouths) used to build the video and the quiz faces. |
| assets/sprout/sprout_faces.json | Size and mouth position for the quiz faces. |
| assets/images/zone-sprouts.jpeg | A stock photo of real seedlings (zone background). Not the mascot. |

## Notes

- **Two art styles.** The sticker poses are glossy cartoon; the older sets are painterly. Mixing them
  on one screen looks off, so the walkthrough uses only the sticker set.
- **`sprout_poses_transparent` was not found** anywhere in the project or under `Projects/`, as either
  a folder or a zip. The 18 sticker poses above already have transparent backgrounds, so they are
  treated as that set. If a separate pack exists, it can be added here as section 1b.
