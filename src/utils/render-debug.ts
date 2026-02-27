import { useEffect, useRef } from "react";

type DebugValues = Record<string, unknown>;

const DEBUG_KEY = "dt_debug_renders";
const DEBUG_EVENTS_KEY = "__DT_RENDER_EVENTS__";
const DEBUG_EVENTS_MAX = 1000;

function readSearchFlag() {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const flag = params.get("debugRenders");
  if (flag === "1") {
    window.localStorage.setItem(DEBUG_KEY, "1");
  } else if (flag === "0") {
    window.localStorage.removeItem(DEBUG_KEY);
  }
}

export function isRenderDebugEnabled() {
  if (typeof window === "undefined") return false;
  readSearchFlag();
  if ((window as any).__DT_DEBUG_RENDERS__ === true) return true;
  const stored = window.localStorage.getItem(DEBUG_KEY);
  if (stored === "1") return true;
  if (stored === "0") return false;
  return (
    import.meta.env.DEV ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  );
}

function appendDebugEvent(name: string, payload?: unknown) {
  if (typeof window === "undefined") return;
  const bucket =
    ((window as any)[DEBUG_EVENTS_KEY] as
      | Array<{ at: string; name: string; payload?: unknown; path: string }>
      | undefined) ?? [];
  bucket.push({
    at: new Date().toISOString(),
    name,
    payload,
    path: `${window.location.pathname}${window.location.search}`,
  });
  if (bucket.length > DEBUG_EVENTS_MAX) {
    bucket.splice(0, bucket.length - DEBUG_EVENTS_MAX);
  }
  (window as any)[DEBUG_EVENTS_KEY] = bucket;
}

export function getRenderDebugEvents() {
  if (typeof window === "undefined") return [];
  return ((window as any)[DEBUG_EVENTS_KEY] as Array<{
    at: string;
    name: string;
    payload?: unknown;
    path: string;
  }>) ?? [];
}

export function debugRenderEvent(name: string, payload?: unknown) {
  if (!isRenderDebugEnabled()) return;
  appendDebugEvent(name, payload);
  const stamp = new Date().toISOString().slice(11, 23);
  if (payload === undefined) {
    console.log(`[render-debug ${stamp}] ${name}`);
    return;
  }
  console.log(`[render-debug ${stamp}] ${name}`, payload);
}

export function useRenderDebug(name: string, values: DebugValues) {
  const enabled = isRenderDebugEnabled();
  const prevRef = useRef<DebugValues | null>(null);
  const renderCountRef = useRef(0);

  renderCountRef.current += 1;
  if (enabled) {
    const prev = prevRef.current;
    if (!prev) {
      debugRenderEvent(`${name} render #${renderCountRef.current} (initial)`, values);
    } else {
      const changed: DebugValues = {};
      for (const key of Object.keys(values)) {
        if (!Object.is(prev[key], values[key])) {
          changed[key] = { from: prev[key], to: values[key] };
        }
      }
      if (Object.keys(changed).length > 0) {
        debugRenderEvent(`${name} render #${renderCountRef.current} (changed)`, changed);
      }
    }
  }
  prevRef.current = values;

  useEffect(() => {
    if (!enabled) return;
    debugRenderEvent(`${name} mounted`);
    return () => debugRenderEvent(`${name} unmounted`);
  }, [enabled, name]);
}
