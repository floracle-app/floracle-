// Sprout's onboarding answers and the "already shown" flag, saved on this phone only
// (AsyncStorage), one set per account. Nothing here talks to the backend.
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  parseSavedStep,
  walkthroughDoneKey,
  walkthroughStepKey,
} from "../Components/tour/tourState";

// Each answer is the picked option's key, or null if that question was skipped.
export type OnboardingAnswers = {
  experience: string | null;
  goal: string | null;
  plantAmbition: string | null;
  nudgeTime: string | null;
};

const answersKey = (userId: string) =>
  `floracle_onboarding_answers_v1:${userId}`;
const doneKey = (userId: string) => `floracle_onboarding_done_v1:${userId}`;

// Sprout walkthrough: "done" once this account finished or skipped it, plus the step it was on,
// so closing the app mid-tour picks up where it left off. (Replaces the old Product Tour flag.)
export async function hasDoneWalkthrough(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(walkthroughDoneKey(userId))) === "done";
  } catch {
    return false;
  }
}

export async function markWalkthroughDone(userId: string | undefined) {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(walkthroughDoneKey(userId), "done");
    await AsyncStorage.removeItem(walkthroughStepKey(userId));
  } catch {}
}

export async function getWalkthroughStep(userId: string, total: number): Promise<number> {
  try {
    return parseSavedStep(await AsyncStorage.getItem(walkthroughStepKey(userId)), total);
  } catch {
    return 0;
  }
}

export async function saveWalkthroughStep(userId: string | undefined, step: number) {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(walkthroughStepKey(userId), String(step));
  } catch {}
}

// True once this account has finished or skipped the onboarding.
export async function hasDoneOnboarding(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(doneKey(userId))) === "1";
  } catch {
    return false;
  }
}

// Marks the onboarding as shown, so it never appears again for this account.
export async function markOnboardingDone(userId: string | undefined) {
  if (!userId) return; // "Preview Sprout (dev)": no account to save for
  try {
    await AsyncStorage.setItem(doneKey(userId), "1");
  } catch {}
}

export async function saveOnboardingAnswers(
  userId: string | undefined,
  answers: OnboardingAnswers,
) {
  if (!userId) {
    console.log("Onboarding answers (preview, not saved):", answers);
    return;
  }
  try {
    await AsyncStorage.setItem(answersKey(userId), JSON.stringify(answers));
  } catch {}
  await markOnboardingDone(userId);
}

export async function getOnboardingAnswers(
  userId: string,
): Promise<OnboardingAnswers | null> {
  try {
    const raw = await AsyncStorage.getItem(answersKey(userId));
    return raw ? (JSON.parse(raw) as OnboardingAnswers) : null;
  } catch {
    return null;
  }
}
