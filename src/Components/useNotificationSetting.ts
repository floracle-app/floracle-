import { useCallback, useEffect, useState } from "react";
import { getApiUrl } from "../config";
import { getCurrentUserId } from "../auth";

export function useNotificationSetting() {
    const [enabled, setEnabled] = useState<boolean | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const userId = await getCurrentUserId();
                if (!userId) return;
                const res = await fetch(`${getApiUrl()}/api/users/${userId}/notifications`);
                if (!res.ok) return;
                const body = await res.json();
                if (!cancelled) setEnabled(body.enabled);
            } catch {
                // leave as null (unknown)
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    const toggle = useCallback(async () => {
        if (enabled === null) return;
        const next = !enabled;
        setEnabled(next); // optimistic
        try {
            const userId = await getCurrentUserId();
            const res = await fetch(`${getApiUrl()}/api/users/${userId}/notifications`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ enabled: next }),
            });
            if (!res.ok) setEnabled(!next);
        } catch {
            setEnabled(!next); // roll back if the request failed
        }
    }, [enabled]);

    return { enabled, toggle };
}