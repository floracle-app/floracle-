// Alerts from the backend (GET /api/alerts) plus a resolve action (PATCH /api/alerts/{id}/resolve).
import { useCallback, useEffect, useState } from "react";
import { getApiUrl } from "../config";
import { getCurrentUserId } from "../auth";
import type { AlertItem } from "../types/api";

type Opts = {
    resolved?: boolean; // true = closed alerts, false = open alerts, undefined = both
    vesselId?: string; // only alerts for this vessel: the backend's UUID, never a local "v-…" id
    pollMs?: number; // how often to refresh (default 10s, 0 = never)
    skip?: boolean; // true = don't call the backend at all (e.g. the vessel isn't saved there yet)
};

export function useAlerts({ resolved, vesselId, pollMs = 10000, skip = false }: Opts = {}) {
    const [alerts, setAlerts] = useState<AlertItem[]>([]);
    const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");

    const load = useCallback(async () => {
        if (skip) {
            setAlerts([]);
            setStatus("ok");
            return;
        }
        try {
            // Only show alerts for the logged-in user's vessels. No user = nothing to show.
            const userId = getCurrentUserId();
            if (!userId) {
                setAlerts([]);
                setStatus("ok");
                return;
            }
            const qs = new URLSearchParams({ userId });
            if (resolved !== undefined) qs.set("resolved", String(resolved));
            if (vesselId) qs.set("vesselId", vesselId);
            const q = qs.toString();
            const res = await fetch(`${getApiUrl()}/api/alerts${q ? `?${q}` : ""}`);
            if (!res.ok) throw new Error(String(res.status));
            const data: AlertItem[] = await res.json();
            // newest first
            data.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAlerts(data);
            setStatus("ok");
        } catch {
            setStatus("error"); // backend unreachable: keep showing the last list
        }
    }, [resolved, vesselId, skip]);

    useEffect(() => {
        load();
        if (!pollMs || skip) return;
        const id = setInterval(load, pollMs);
        return () => clearInterval(id);
    }, [load, pollMs]);

    const resolve = useCallback(
        async (id: string) => {
            try {
                const res = await fetch(`${getApiUrl()}/api/alerts/${id}/resolve`, {
                    method: "PATCH",
                });
                if (res.ok) await load();
                else console.warn("Resolve failed with status", res.status);
                return res.ok;
            } catch (e) {
                // In a browser this is usually a CORS block (the API must allow the PATCH method).
                console.warn("Resolve request failed", e);
                return false;
            }
        },
        [load],
    );

    return { alerts, status, reload: load, resolve };
}