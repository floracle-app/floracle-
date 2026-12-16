// Runs the Sprout walkthrough. Wraps the whole app (app/_layout.tsx), keeps track of which step
// is showing, switches tabs, finds and measures the spot each step points at, and saves progress.
// The tour never calls the backend, never saves app data (only its own step and done flag), and
// never lets a tap through to the screen underneath.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BackHandler, Keyboard, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getCurrentUserId, subscribeAuthChange } from "../../auth";
import {
  getWalkthroughStep,
  hasDoneOnboarding,
  hasDoneWalkthrough,
  markWalkthroughDone,
  saveWalkthroughStep,
} from "../../store/onboarding";
import { useTabBarSpace } from "../FloatingTabBar";
import {
  TourControlContext,
  TourRegistryContext,
  type TourControl,
  type TourRegistry,
  type TourScroller,
} from "./tourContext";
import TourOverlay from "./TourOverlay";
import {
  isOnScreen,
  scrollDeltaFor,
  shouldAutoStart,
  spotlightFrame,
  type Rect,
} from "./tourState";
import { WALKTHROUGH_STEPS, type TourTab, type TourTargetId } from "./walkthroughSteps";

const TOTAL = WALKTHROUGH_STEPS.length;
const FIND_TIMEOUT = 1200; // how long to wait for a spot to appear before showing Sprout centered
const TAB_SETTLE = 350; // let a newly shown tab lay out before measuring
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function TourProvider({ children }: { children: ReactNode }) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const reduceMotion = useReducedMotion();

  // Things screens hand over. Kept in refs: changing them never re-renders the app.
  const targets = useRef(new Map<TourTargetId, View>());
  const scrollers = useRef(new Map<TourTab, TourScroller>());
  const switchTab = useRef<((tab: TourTab) => void) | null>(null);
  const shownTab = useRef<TourTab | null>(null); // the tab the tour last switched to
  const owner = useRef<string | null>(null); // the account the tour is running for

  const [index, setIndex] = useState<number | null>(null); // null: tour closed
  const [frame, setFrame] = useState<Rect | null | undefined>(undefined);
  const [layoutTick, setLayoutTick] = useState(0);
  const indexRef = useRef(index);
  indexRef.current = index;
  const view = useRef({ win, insets, tabBarSpace, reduceMotion });
  view.current = { win, insets, tabBarSpace, reduceMotion };

  const registry = useMemo<TourRegistry>(
    () => ({
      registerTarget: (id, node) => {
        if (node) targets.current.set(id, node);
        else targets.current.delete(id);
      },
      notifyLayout: (id) => {
        const i = indexRef.current;
        if (i != null && WALKTHROUGH_STEPS[i].target === id) setLayoutTick((n) => n + 1);
      },
      registerScroller: (tab, scroller) => {
        if (scroller) scrollers.current.set(tab, scroller);
        else scrollers.current.delete(tab);
      },
      registerTabSwitcher: (fn) => {
        switchTab.current = fn;
      },
    }),
    [],
  );

  // Where a spot is on screen, or null if it isn't there (or is off screen / has no size).
  const measure = useCallback(
    (id: TourTargetId) =>
      new Promise<Rect | null>((resolve) => {
        const node = targets.current.get(id);
        if (!node) return resolve(null);
        let settled = false;
        const timer = setTimeout(() => {
          settled = true;
          resolve(null);
        }, 300);
        node.measureInWindow((x, y, width, height) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          const r = { x, y, width, height };
          resolve(isOnScreen(r, view.current.win) ? r : null);
        });
      }),
    [],
  );

  // Each step: switch tab if needed, find the spot (waiting a moment for it to appear), scroll it
  // into view, then show Sprout. A missing spot means Sprout in the middle, never a crash.
  useEffect(() => {
    if (index == null) return;
    const step = WALKTHROUGH_STEPS[index];
    let cancelled = false;
    setFrame(undefined);
    void saveWalkthroughStep(owner.current ?? undefined, index);

    (async () => {
      if (shownTab.current !== step.tab) {
        switchTab.current?.(step.tab);
        shownTab.current = step.tab;
        await sleep(TAB_SETTLE);
      }
      if (cancelled) return;
      if (!step.target) return setFrame(null);

      const deadline = Date.now() + FIND_TIMEOUT;
      let r = await measure(step.target);
      while (!r && !cancelled && Date.now() < deadline) {
        await sleep(100);
        r = await measure(step.target);
      }
      if (cancelled) return;

      // Spots inside a scrolling screen get scrolled into view. The tab bar never scrolls.
      const scroller = scrollers.current.get(step.tab);
      if (r && scroller && !step.target.startsWith("tab.")) {
        const { win: w, insets: ins, tabBarSpace: bar, reduceMotion: still } = view.current;
        const dy = scrollDeltaFor(r, { top: ins.top + 8, bottom: w.height - bar - 8 }, w.height * 0.16);
        if (dy !== 0) {
          scroller.scrollBy(dy, !still);
          await sleep(still ? 80 : 450);
          if (cancelled) return;
          r = await measure(step.target);
        }
      }
      if (!cancelled) setFrame(r ? spotlightFrame(r, view.current.win) : null);
    })();

    return () => {
      cancelled = true;
    };
  }, [index, measure]);

  // The spot moved (data loaded, a card grew): measure again, without replaying Sprout's entrance.
  useEffect(() => {
    if (index == null || layoutTick === 0) return;
    const id = WALKTHROUGH_STEPS[index].target;
    if (!id) return;
    const t = setTimeout(async () => {
      const r = await measure(id);
      if (r && indexRef.current === index) setFrame(spotlightFrame(r, view.current.win));
    }, 150);
    return () => clearTimeout(t);
  }, [layoutTick]);

  const open = useCallback((from: number) => {
    const uid = getCurrentUserId();
    if (!uid) return;
    owner.current = uid;
    shownTab.current = null; // always switch to the first step's tab
    Keyboard.dismiss();
    setIndex(from);
  }, []);

  const close = useCallback((markDone: boolean) => {
    if (markDone) void markWalkthroughDone(owner.current ?? undefined);
    setIndex(null);
    setFrame(undefined);
    shownTab.current = null;
    switchTab.current?.("dashboard"); // always end on Home
  }, []);

  const start = useCallback(() => {
    if (indexRef.current == null) open(0);
  }, [open]);

  const maybeAutoStart = useCallback(async () => {
    if (indexRef.current != null) return;
    const uid = getCurrentUserId();
    if (!uid) return;
    const [onboardingDone, walkthroughDone] = await Promise.all([
      hasDoneOnboarding(uid),
      hasDoneWalkthrough(uid),
    ]);
    if (!shouldAutoStart({ onboardingDone, walkthroughDone })) return;
    const from = await getWalkthroughStep(uid, TOTAL); // resumes where a closed app left off
    if (getCurrentUserId() === uid && indexRef.current == null) open(from);
  }, [open]);

  const next = useCallback(() => {
    if (indexRef.current === TOTAL - 1) close(true);
    else setIndex((i) => (i == null ? i : i + 1));
  }, [close]);
  const back = useCallback(() => setIndex((i) => (i != null && i > 0 ? i - 1 : i)), []);
  const skip = useCallback(() => close(true), [close]);

  // Android back button: one step back; on the first step it does nothing (Skip is right there).
  const active = index != null;
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  }, [active, back]);

  // Signed out (or a different account) mid-tour: close it, keeping the saved step.
  useEffect(
    () =>
      subscribeAuthChange((uid) => {
        if (indexRef.current != null && uid !== owner.current) {
          setIndex(null);
          setFrame(undefined);
        }
      }),
    [],
  );

  // Kept the same function for the app's whole life, so Home's "should I open?" check runs once
  // when Home appears, not again every time the tour opens or closes.
  const autoStart = useCallback(() => void maybeAutoStart(), [maybeAutoStart]);
  const control = useMemo<TourControl>(
    () => ({ active, start, maybeAutoStart: autoStart }),
    [active, start, autoStart],
  );

  return (
    <TourRegistryContext.Provider value={registry}>
      <TourControlContext.Provider value={control}>
        {/* While the tour is open, screen readers only see Sprout's bubble. */}
        <View
          style={{ flex: 1 }}
          importantForAccessibility={active ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={active}
        >
          {children}
        </View>
        {index != null ? (
          <TourOverlay
            step={WALKTHROUGH_STEPS[index]}
            index={index}
            total={TOTAL}
            frame={frame}
            onNext={next}
            onBack={back}
            onSkip={skip}
          />
        ) : null}
      </TourControlContext.Provider>
    </TourRegistryContext.Provider>
  );
}
