import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase/client";
import { debugRenderEvent, useRenderDebug } from "../utils/render-debug";

const READ_KEY = "activity_last_read";
const CLEARED_KEY = "activity_cleared_at";
const UNREAD_FOCUS_REVALIDATE_MS = 5 * 60 * 1000;

type UnreadCacheEntry = {
  lastRead: string;
  checkedAt: number;
  hasUnread: boolean;
  inflight?: Promise<boolean>;
};

const unreadCache = new Map<string, UnreadCacheEntry>();

function getLastRead(userId: string): string {
  try {
    return (
      localStorage.getItem(`${READ_KEY}_${userId}`) ??
      "1970-01-01T00:00:00.000Z"
    );
  } catch {
    return "1970-01-01T00:00:00.000Z";
  }
}

export function UnreadDot({ userId }: { userId: string }) {
  const [hasUnread, setHasUnread] = useState(false);

  useRenderDebug("UnreadDot", {
    userId,
    hasUnread,
  });

  useEffect(() => {
    let cancelled = false;

    const fetchHasUnread = async (lastRead: string): Promise<boolean> => {
      const { data: campaignRows, error: campaignError } = await supabase
        .from("creator_campaigns")
        .select("id")
        .eq("creator_id", userId)
        .gt("updated_at", lastRead)
        .limit(1);

      if (campaignError) throw campaignError;
      if ((campaignRows?.length ?? 0) > 0) return true;

      const { data: contestRows, error: contestError } = await supabase
        .from("contest_entries")
        .select("id")
        .eq("creator_id", userId)
        .gt("updated_at", lastRead)
        .limit(1);

      if (contestError) throw contestError;
      return (contestRows?.length ?? 0) > 0;
    };

    const check = async (force = false) => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      const lastRead = getLastRead(userId);
      const now = Date.now();
      const cached = unreadCache.get(userId);

      if (
        cached &&
        cached.lastRead === lastRead &&
        (!force || now - cached.checkedAt < UNREAD_FOCUS_REVALIDATE_MS)
      ) {
        if (!cancelled) setHasUnread(cached.hasUnread);
        return;
      }

      if (cached?.inflight) {
        const result = await cached.inflight.catch(() => false);
        if (!cancelled) setHasUnread(result);
        return;
      }

      const inflight = fetchHasUnread(lastRead)
        .then((result) => {
          debugRenderEvent("UnreadDot fetch result", {
            userId,
            hasUnread: result,
            lastRead,
          });
          unreadCache.set(userId, {
            lastRead,
            checkedAt: Date.now(),
            hasUnread: result,
          });
          return result;
        })
        .catch(() => {
          const previous = unreadCache.get(userId);
          return previous?.hasUnread ?? false;
        });

      unreadCache.set(userId, {
        lastRead,
        checkedAt: now,
        hasUnread: cached?.hasUnread ?? false,
        inflight,
      });

      const result = await inflight;
      if (!cancelled) setHasUnread(result);
    };

    void check(false);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        debugRenderEvent("UnreadDot visibility recheck", { userId });
        void check(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const channel = supabase
      .channel(`unread-dot-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "creator_campaigns",
          filter: `creator_id=eq.${userId}`,
        },
        () => {
          debugRenderEvent("UnreadDot realtime campaign change", { userId });
          unreadCache.set(userId, {
            lastRead: getLastRead(userId),
            checkedAt: Date.now(),
            hasUnread: true,
          });
          if (!cancelled) setHasUnread(true);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "contest_entries",
          filter: `creator_id=eq.${userId}`,
        },
        () => {
          debugRenderEvent("UnreadDot realtime contest change", { userId });
          unreadCache.set(userId, {
            lastRead: getLastRead(userId),
            checkedAt: Date.now(),
            hasUnread: true,
          });
          if (!cancelled) setHasUnread(true);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      channel.unsubscribe();
    };
  }, [userId]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === `${READ_KEY}_${userId}` ||
        e.key === `${CLEARED_KEY}_${userId}`
      ) {
        unreadCache.set(userId, {
          lastRead: getLastRead(userId),
          checkedAt: Date.now(),
          hasUnread: false,
        });
        setHasUnread(false);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [userId]);

  if (!hasUnread) return null;

  return (
    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-400 ring-2 ring-black" />
  );
}
