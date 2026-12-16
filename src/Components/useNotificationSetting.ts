import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentUserId, subscribeAuthChange } from "../auth";
import { getApiUrl } from "../config";
import {
  alertModeFor,
  alertSettingFor,
  alertsEnabledForNudge,
  nextAlertMode,
  nextNudgeTime,
  type NudgeTime,
} from "../services/notificationSettingHelpers";

type NotifState = { enabled: boolean | null; nudgeTime: string | null };

export function useNotificationSetting() {
  const [userId, setUserId] = useState<string | null>(() => getCurrentUserId());
  const [state, setState] = useState<NotifState>({ enabled: null, nudgeTime: null });
  const reqSeq = useRef(0);

  useEffect(() => {
    return subscribeAuthChange((nextId) => {
      setUserId(nextId);
    });
  }, []);

  const refresh = useCallback(async () => {
    const seq = ++reqSeq.current;
    const targetId = getCurrentUserId();
    if (!targetId) {
      setState({ enabled: null, nudgeTime: null });
      return;
    }
    try {
      const res = await fetch(`${getApiUrl()}/api/users/${targetId}/notifications`);
      if (!res.ok) return;
      const body = await res.json();
      if (seq !== reqSeq.current || getCurrentUserId() !== targetId) return;
      setState({
        enabled: typeof body.enabled === "boolean" ? body.enabled : null,
        nudgeTime: typeof body.nudgeTime === "string" ? body.nudgeTime : null,
      });
    } catch {
      // leave previous / unknown state if unreachable
    }
  }, []);

  useEffect(() => {
    setState({ enabled: null, nudgeTime: null });
    if (userId) void refresh();
  }, [userId, refresh]);

  useFocusEffect(
    useCallback(() => {
      if (getCurrentUserId()) void refresh();
    }, [refresh]),
  );

  const patchSetting = useCallback(
    async (
      optimistic: { enabled: boolean; nudgeTime: string | null },
      payload: { enabled: boolean; nudgeTime?: string },
    ) => {
      const targetId = getCurrentUserId();
      if (!targetId) return;
      const prev = state;
      setState(optimistic);
      try {
        const res = await fetch(`${getApiUrl()}/api/users/${targetId}/notifications`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (getCurrentUserId() !== targetId) return;
        if (!res.ok) {
          setState(prev);
          return;
        }
        const body = await res.json();
        setState({
          enabled: typeof body.enabled === "boolean" ? body.enabled : optimistic.enabled,
          nudgeTime: typeof body.nudgeTime === "string" ? body.nudgeTime : optimistic.nudgeTime,
        });
      } catch {
        if (getCurrentUserId() === targetId) setState(prev);
      }
    },
    [state],
  );

  const toggle = useCallback(async () => {
    if (state.enabled === null) return;
    const next = !state.enabled;
    const repairedNudge =
      next && state.nudgeTime === "never" ? "only_problems" : undefined;
    const payload: { enabled: boolean; nudgeTime?: string } = { enabled: next };
    if (repairedNudge) payload.nudgeTime = repairedNudge;
    await patchSetting(
      { enabled: next, nudgeTime: repairedNudge ?? state.nudgeTime },
      payload,
    );
  }, [state.enabled, state.nudgeTime, patchSetting]);

  const cycleNudgeTime = useCallback(async () => {
    if (state.enabled === null) return;
    const nextNudge: NudgeTime = nextNudgeTime(state.nudgeTime);
    const nextEnabled = alertsEnabledForNudge(nextNudge);
    await patchSetting(
      { enabled: nextEnabled, nudgeTime: nextNudge },
      { enabled: nextEnabled, nudgeTime: nextNudge },
    );
  }, [state.enabled, state.nudgeTime, patchSetting]);

  const cycleAlertMode = useCallback(async () => {
    const current = alertModeFor(state.nudgeTime, state.enabled);
    if (current === null) return;
    const setting = alertSettingFor(nextAlertMode(current));
    await patchSetting(setting, setting);
  }, [state.enabled, state.nudgeTime, patchSetting]);

  return {
    enabled: state.enabled,
    nudgeTime: state.nudgeTime,
    toggle,
    cycleNudgeTime,
    cycleAlertMode,
    refresh,
  };
}