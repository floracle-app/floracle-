// The Sprout walkthrough, one entry per step. See docs/SPROUT_WALKTHROUGH_PLAN.md.
// `target` names a spot a screen marked with useTourTarget(). If that spot isn't there (no plants
// yet, say), the step shows Sprout in the middle with `fallbackText` (or `text`) instead.
// Poses: docs/SPROUT_POSE_CATALOG.md. Keep every bubble to about 25 words.
import type { SproutPoseKey } from "../sprout/SproutImage";

// The four tabs, by their route names in app/(tabs).
export type TourTab = "dashboard" | "plants" | "discover" | "settings";

export type TourTargetId =
  | "home.zones"
  | "home.firstPlant"
  | "home.add"
  | "home.weather"
  | "home.attention"
  | "tab.plants"
  | "discover.find"
  | "settings.alerts"
  | "settings.replay";

export type WalkthroughStep = {
  id: string;
  tab: TourTab;
  target?: TourTargetId;
  pose: SproutPoseKey;
  text: string;
  fallbackText?: string;
};

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: "hello",
    tab: "dashboard",
    pose: "laughing",
    text: "Hi, I'm Sprout! I'll show you around Floracle. It only takes a minute.",
  },
  {
    id: "zones",
    tab: "dashboard",
    target: "home.zones",
    pose: "explorer",
    text: "A zone is a room, like your living room. Each zone has its own room readings.",
  },
  {
    id: "plants",
    tab: "dashboard",
    target: "home.firstPlant",
    pose: "neutral",
    text: "Each plant lives in a vessel, its pot. Tap a plant to see how it's doing.",
    fallbackText: "You don't have a plant yet. Tap Add on Home when you're ready.",
  },
  {
    id: "add",
    tab: "dashboard",
    target: "home.add",
    pose: "babySprout",
    text: "Got a new plant? Tap Add. You can search by name or snap a photo and I'll identify it.",
  },
  {
    id: "readings",
    tab: "dashboard",
    target: "home.firstPlant",
    pose: "watering",
    text:
      "The ring shows soil moisture. Inside a plant: light, temperature, humidity and soil temperature. " +
      "Tap Mark as watered to log it on the history chart.",
    fallbackText:
      "Once you add a plant, you'll see its soil moisture here. Inside: more readings, a history chart and Mark as watered.",
  },
  {
    id: "weather",
    tab: "dashboard",
    target: "home.weather",
    pose: "rain",
    text: "This is your local weather, from your ZIP code. Handy for knowing what's happening outside.",
  },
  {
    id: "attention",
    tab: "dashboard",
    target: "home.attention",
    pose: "surprised",
    text: "If something's off, too dry or too cold, it shows up here. The bell up top lists every alert.",
  },
  {
    id: "diagnostics",
    tab: "plants",
    target: "tab.plants",
    pose: "magnifier",
    text: "Plant looking sad? In Diagnostics, Plant Clinic checks a leaf photo and suggests a treatment plan.",
  },
  {
    id: "discover",
    tab: "discover",
    target: "discover.find",
    pose: "reading",
    text: "Looking for a new plant? Answer a few questions and I'll match plants to your home.",
  },
  {
    id: "settings",
    tab: "settings",
    target: "settings.alerts",
    pose: "laptop",
    // Careful wording: push delivery on Android isn't confirmed yet, so no promises here.
    text: "Choose when I may ping you, and switch °F or °C under Units.",
  },
  {
    id: "replay",
    tab: "settings",
    target: "settings.replay",
    pose: "celebrate",
    text: "That's it! You can replay this tour here anytime. Happy growing!",
  },
];
