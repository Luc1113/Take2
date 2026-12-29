import { useCallback, useEffect, useState } from "react";
import { listMetrics, listSchedules, listSignups, type DayCounts } from "../../lib/adminApi";
import { recentDays } from "../../lib/content";
import type { Submission } from "../../lib/schedule";
import type { Signup } from "../../lib/signups";

type OutreachData = { signups: Signup[]; schedules: Submission[]; metrics: Record<string, DayCounts> };
export const DAYS_KEPT = 90;

/** Signups, schedules and visitor counts, shared by the dashboard, the outreach tabs and the sidebar badge. */
export function useOutreach() {
  const [data, setData] = useState<OutreachData | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    setFailed(false);
    try {
      const [signups, schedules, metrics] = await Promise.all([listSignups(), listSchedules(), listMetrics(recentDays(DAYS_KEPT, new Date())[0])]);
      const next = { signups, schedules, metrics };
      setData(next);
      return next;
    } catch {
      setFailed(true);
      return null;
    }
  }, []);
  useEffect(() => {
    void reload();
    const onFocus = () => { void reload(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [reload]);
  return { data, failed, reload, update: (change: Partial<OutreachData>) => setData((current) => current && { ...current, ...change }) };
}
export type Outreach = ReturnType<typeof useOutreach>;

export const shortDate = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
export const dateAndTime = (date: Date) => date.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
