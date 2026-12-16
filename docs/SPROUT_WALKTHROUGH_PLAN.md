# Sprout walkthrough: plan

Status: **walkthrough built (Phase 2)**, decisions in section 8. Section 7 (Sprout elsewhere in the
app) is **not built**: it waits for approval of each placement.

## 0. What already exists (and what this plan does with it)

| Existing piece | What it does today | Plan |
|---|---|---|
| `src/Components/ProductTour.tsx` (Sahil, Dec 9) | 5 text cards in a bottom modal. No Sprout, no spotlight. Opens on Home for any signed-in user who hasn't seen it. | **Replace it** with the Sprout walkthrough. Its "done" flag helpers and replay wiring are reused. |
| `store/onboarding.ts`: `hasDoneProductTour` / `markProductTourDone` | Per-user "tour seen" flag on the phone (AsyncStorage). | Keep the helpers. Add a **new** key (`…sprout_walkthrough_v1…`) so accounts that already dismissed the old tour still see the new one once. |
| `dashboard.tsx`: `?tour=1` param + auto-open | How the tour starts. | Keep the same trigger points; open the new tour instead. |
| Settings › App › **Product tour** › "Replay" | Replays the tour. | Rename to **Replay walkthrough**. Same place, same behavior. |
| `SproutSays` (quiz bubble), `SproutArt` (painted poses) | Used on the quiz and setup screens. | Untouched. The new bubble is a separate, reusable component in the sticker style. |

**Decided (A):** `ProductTour` is replaced and its file removed.

## 1. When the tour starts, and who counts as "new"

The signup path today is: **Create account → welcome animation → Sprout onboarding (video + 4
questions) → "All set" → setup wizard (zone → vessel → plant search/scan → confirm) → Home.**

- **Start:** the first time the user lands on **Home** after that path. Same spot the old tour opens.
- **"New user" test** (all on this phone, per account):
  1. walkthrough flag for this user id is **not** set, **and**
  2. the onboarding flag (`floracle_onboarding_done_v1:<userId>`) **is** set.
  Rule 2 is new. It means "this account went through signup on this phone". Without it, an old
  account signing in on a new phone would get the beginner tour. The old tour skipped this check.
- **Flag:** `floracle_sprout_walkthrough_v1:<userId>` = `"done"`. Keyed by user id, so a second
  account on the same phone still gets its own tour.
- **Progress:** `floracle_sprout_walkthrough_step_v1:<userId>` = the current step number. If the app
  is killed mid-tour, the next visit to Home resumes at that step. Cleared when the tour ends.
- **Skip** sets the done flag. **Finish** sets the done flag.
- **Cross-device (not built):** to remember "tour done" across phones, the backend would need a field
  on the user (for example `walkthroughCompletedAt`), read on sign-in and written on finish/skip.
  Out of scope here (frontend only).

## 2. How it looks and behaves

- The screen dims. A **rounded cut-out** shows the real element being explained, with a soft gold
  outline (`D.primary`). Everything outside is dimmed and **blocks touches**, and so does the cut-out
  itself: the tour never lets a tap reach the app underneath.
- **Sprout slides up** from the bottom edge (sticker pose, ~96 pt tall, under the 110 pt crisp
  limit), with a **speech bubble** (Fredoka, `D.card` background, `D.ink` text) beside or above it.
  If the target is in the bottom half of the screen, Sprout and the bubble move to the top instead,
  so they never cover what's being shown.
- **Controls** inside the bubble: **Back**, **Next** (last step: **Let's grow!**), **Skip** (always
  visible, top-right of the bubble), and **progress dots**. All buttons at least 44 × 44 pt.
- **No target?** (empty garden, element not on screen, measuring failed) → the step shows Sprout
  centered with no cut-out. Never a crash.
- **Moving between tabs:** steps for Diagnostics, Discover and Settings switch tabs with the same
  call the tab bar uses. When the tour ends or is skipped it **returns to Home**. Tabs only: no
  screens are pushed onto the stack, so Back history stays clean.

## 3. The steps

Real labels from the app are in **bold**. "Fallback" = what happens if the target doesn't exist.

| # | Screen | Spotlight | Pose | Sprout says | Next does |
|---|---|---|---|---|---|
| 1 | Home | none, Sprout centered | `laughing` | Hi, I'm Sprout! I'll show you around Floracle. It only takes a minute. | → 2 |
| 2 | Home | **Zones** section | `explorer` | A zone is a room, like your living room. Each zone has its own room readings. | → 3 |
| 3 | Home | Plant tiles row (first tile) | `neutral` | Each plant lives in a vessel, its pot. Tap a plant to see how it's doing. | → 4 |
| 4 | Home | the **Add** tile | `babySprout` | Got a new plant? Tap Add. You can search by name or snap a photo and I'll identify it. | → 5 |
| 5 | Home | first plant tile (its moisture ring) | `watering` | The ring shows soil moisture. Inside a plant: light, temperature, humidity and soil temperature. Tap **Mark as watered** to log it on the history chart. | → 6 |
| 6 | Home | weather card | `rain` | This is your local weather, from your ZIP code. Handy for knowing what's happening outside. | → 7 |
| 7 | Home | **Needs attention** card | `surprised` | If something's off, too dry or too cold, it shows up here. The bell up top lists every alert. | → 8 |
| 8 | Diagnostics tab | tab bar's **Diagnostics** button | `magnifier` | Plant looking sad? In Diagnostics, Plant Clinic checks a leaf photo and suggests a treatment plan. | → 9 |
| 9 | Discover tab | **Find your plant** button | `reading` | Looking for a new plant? Answer a few questions and I'll match plants to your home. | → 10 |
| 10 | Settings tab | **Alert notifications** row | `laptop` | Choose when I may ping you, and switch °F or °C under **Units**. | → 11 |
| 11 | Settings tab | **Replay walkthrough** row | `celebrate` | That's it! You can replay this tour here anytime. Happy growing! | ends, back to Home |

Fallbacks:
- Steps 3 and 5 (no plants: the user picked "save zone only" in setup) → Sprout centered,
  text: "You don't have a plant yet. Tap Add on Home when you're ready." Step 4 still works: the
  **Add** tile is always there.
- Step 2 (no zones; can't happen after setup, but just in case) → Sprout centered.
- Step 6: with no ZIP saved the card says so. Spotlight it anyway (text still makes sense).
- Step 7: works whether the card says "All set" or lists alerts.
- Steps 8–11: tab bar buttons and the Settings rows always exist.

**Decided (B, C):** the plant page is described in words only; the tour never opens a screen. The
old step 8 (history chart) was dropped and folded into step 5. The exact words live in
`src/Components/tour/walkthroughSteps.ts`, which is the source of truth if this table drifts.

## 4. What I am describing as working, and what I'm leaving out

Checked in the code; only things that work today are in the tour.

| Feature | In tour? | Notes |
|---|---|---|
| Zones, vessels, plants (setup wizard, Home tiles, zone page) | Yes | |
| Add a plant: search by name, identify by photo (Pl@ntNet) | Yes | `USE_MOCK_IDENTIFY = false`, untouched. |
| Plant readings: soil moisture, light, air temperature, humidity, soil temperature | Yes (in words) | Soil temperature only shows when the probe is connected. |
| Weather by ZIP (Open-Meteo) | Yes | |
| Alerts: Home **Needs attention**, bell → Alerts screen, **Mark as resolved** | Yes | |
| History chart (24h–30d) and **Mark as watered** | Yes (in words) | |
| Watering prediction ("On track / Water soon / Water now") | Not called out | Shows on Home tiles and the plant page, but only for vessels synced to the backend, so a new user may not see it yet. |
| Plant Clinic photo health check (Kindwise) + treatment plan + history | Yes | Daily limit applies; the tour never starts a check. |
| Sensor stress screening (PlantHealthCard) | No | Needs a synced vessel plus the backend ML service; too conditional for a beginner tour. |
| Discover → **Find your plant** quiz → matches | Yes | Calls the backend only when the user runs it, never during the tour. |
| Settings: alert notifications, watering reminders, units | Yes | |
| **Push notifications** | Worded carefully ("choose when I may ping you") | The app registers for push, but Android delivery was blocked on Firebase setup last I knew. Please confirm whether push works now. |
| Sensor pairing over Bluetooth, Wi-Fi change, calibration | No | Needs hardware; a first-day tour shouldn't send people there. Settings › **Sensor devices** is visible in step 10's screen anyway. |
| Mock sensor data switch | No | Dev builds only. |

## 5. Edge cases

- **No plants / no sensor paired:** fallbacks above. Readings text never claims live numbers exist.
- **Empty states:** the zones "No zones yet" box and the "All set" card can both be spotlighted
  safely.
- **Targets off-screen:** Home scrolls. Before measuring, the tour scrolls the target into view
  (Home and Settings register their ScrollViews; any step may need it), waits for the scroll to settle, then measures.
- **Small screens (e.g. iPhone SE, 320–375 pt wide):** bubble max width = screen width − 32; text
  can wrap to 4 lines; Sprout shrinks to 80 pt if the bubble plus Sprout won't fit.
- **Safe areas:** bubble and Sprout respect `useSafeAreaInsets()` (notch, home indicator, Android
  gesture bar).
- **Keyboard:** no step involves typing; the tour dismisses the keyboard when it opens.
- **Android back button:** goes to the previous step; on step 1 it does nothing (Skip is right there).
- **Rotation:** the app is portrait-only.
- **Pull-to-refresh / data reload under the tour:** targets are re-measured when their layout changes.
- **Reduce motion:** no slide or spring; Sprout and the bubble just appear (fade only, 150 ms).
- **Screen readers:** each step announces "Step 3 of 11. <bubble text>"; focus moves to the bubble;
  the dimmed app underneath is hidden from the reader while the tour is open.
- **Sign out mid-tour:** the tour closes; progress stays saved for that account.

## 6. Pieces I'd build (Phase 2)

| File | What it is |
|---|---|
| `src/Components/sprout/SproutBubble.tsx` | The speech bubble (text, dots, Back/Next/Skip). Reusable for single tips later. |
| `src/Components/tour/TourOverlay.tsx` | Dim layer with the cut-out (react-native-svg mask, already installed) + Sprout sliding up (Reanimated, already installed). |
| `src/Components/tour/TourProvider.tsx` | Holds the current step, saves progress, switches tabs, handles Skip/finish/back button. |
| `src/Components/tour/useTourTarget.ts` | A hook a screen puts on an element: `ref={useTourTarget("home.zones")}`. Measures it on screen. |
| `src/Components/tour/walkthroughSteps.ts` | The step table above, as data. |
| `src/Components/tour/tourState.ts` (+ test) | Pure helpers: next/back/fallback logic, storage keys. Node tests like the existing ones. |
| Small edits | `_layout.tsx` (wrap in provider), `dashboard.tsx` (targets + scroll ref; trigger), `FloatingTabBar.tsx` (targets on tab buttons), `discover.tsx` + `settings.tsx` (targets; rename row), `store/onboarding.ts` (new key + progress). Remove `ProductTour.tsx` if decision A = replace. |

**Dependencies: none.** Everything uses what's installed: Reanimated, react-native-svg,
safe-area-context, AsyncStorage.

## 7. Sprout elsewhere in the app (separate batch, after the tour works)

One Sprout per screen at most, never on dense data screens, never over controls, mood matches the
moment, never above its crisp size. Approved Dec 15.

| Where | Moment | Pose | Size | Status |
|---|---|---|---|---|
| Alerts screen, no open alerts | "Nothing needs you right now." | `sunglasses` | 96 pt | Built (replaces the checkmark; Resolved tab keeps it) |
| Alerts screen, title row when open alerts exist | small worried Sprout beside the title | `confused` | 56 pt | Built |
| Sensors list, "No sensors yet" | invite to pair one | `laptop` | 96 pt | Built |
| Zone page, "No plants yet." | invite to add a plant | `babySprout` | 88 pt | Built |
| Discover tab, above **Find your plant** | the matchmaker | `explorer` | 96 pt | Built (replaces the compass circle; hidden during the walkthrough) |
| Discover quiz results, no matches | "Nothing matched; try other answers" | `confused` | 88 pt | Built |
| Health check daily limit reached | "Back tomorrow" | `sleeping` | 96 pt | Built: replaces the painted `notSure` Sprout on that card only (the one sticker pose in Plant Clinic) |
| Network error ("Can't reach the server") | full-screen error states on Alerts and the Discover quiz | `rain` | 72 pt | Built. Not on login/signup: there it's one line inside the form. |

Not touched: Home's existing cheerful Sprout, the plant page, Plant Clinic screens, setup wizard and
onboarding (they already have painted Sprout, and mixing styles looks off), and every chart or
readings screen.

## 8. Decisions (answered Dec 15)

- **A.** Replace `ProductTour` with the walkthrough. Done; Sahil is being told.
- **B.** Describe the plant page in words only; never open a screen during the tour.
- **C.** Old step 8 dropped; one sentence about the history chart and **Mark as watered** added to
  step 5. 11 steps.
- **D.** Push on Android is unconfirmed: keep "choose when I may ping you", promise nothing.
- **E.** The 18 poses in `assets/sprout/sprout_poses/` are the `sprout_poses_transparent` pack.
- Branch `feat/sprout-walkthrough` is based on `test/integration`; its PR targets `test/integration`.
