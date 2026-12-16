// The two channels between screens and the walkthrough (TourProvider):
// - Registry: screens hand over the spots Sprout can point at, their scroll views and the tab
//   switcher. Its functions never change, so registering never re-renders anything.
// - Control: whether the tour is open, and buttons to start it.
// Defaults are no-ops, so a screen still works if it is ever rendered outside the provider.
import { createContext } from "react";
import type { View } from "react-native";
import type { TourTab, TourTargetId } from "./walkthroughSteps";

export type TourScroller = { scrollBy: (dy: number, animated: boolean) => void };

export type TourRegistry = {
  registerTarget: (id: TourTargetId, node: View | null) => void;
  notifyLayout: (id: TourTargetId) => void;
  registerScroller: (tab: TourTab, scroller: TourScroller | null) => void;
  registerTabSwitcher: (switchTab: ((tab: TourTab) => void) | null) => void;
};

export type TourControl = {
  active: boolean;
  start: () => void; // from step 1 (Settings > Replay walkthrough)
  maybeAutoStart: () => void; // Home calls this: opens for new accounts, resumes a saved step
};

const noop = () => {};

export const TourRegistryContext = createContext<TourRegistry>({
  registerTarget: noop,
  notifyLayout: noop,
  registerScroller: noop,
  registerTabSwitcher: noop,
});

export const TourControlContext = createContext<TourControl>({
  active: false,
  start: noop,
  maybeAutoStart: noop,
});
