"use client";

import { type RefObject, useEffect, useRef } from "react";
import {
  MAX_READING_SESSION_MS,
  type PageTimes,
} from "@/lib/library/engagement-rules";

// Telemetry follows the existing watch-time pattern: bounded checkpoints and
// a keepalive flush, rather than putting a continuous timer in Query's cache.
export function useLibraryReading({
  id,
  versionId,
  studio,
  renderedPage,
  container,
  enabled = true,
}: {
  id: number;
  versionId?: string;
  studio: boolean;
  renderedPage: number | null;
  container: RefObject<HTMLDivElement | null>;
  enabled?: boolean;
}) {
  const pageRef = useRef(renderedPage);
  useEffect(() => {
    pageRef.current = renderedPage;
  }, [renderedPage]);
  useEffect(() => {
    if (!enabled || studio || !versionId) return;
    const endpoint = `/api/library/${id}/reading`;
    const sessionId = crypto.randomUUID();
    const pages: PageTimes = {};
    let started = false;
    let starting = false;
    let disposed = false;
    let inFlight = false;
    let sequence = 0;
    let last = performance.now();
    let activityAt = last;
    let startedAt = last;
    let retryAt = 0;
    let lastPage: number | null = null;
    let lastActive = false;
    const active = () => {
      const target = container.current;
      if (
        !target ||
        !pageRef.current ||
        document.visibilityState !== "visible" ||
        !document.hasFocus() ||
        performance.now() - activityAt > 60_000
      )
        return false;
      const page = target.querySelector(".react-pdf__Page");
      if (!page) return false;
      const rect = page.getBoundingClientRect();
      const frame = target.getBoundingClientRect();
      const width = Math.max(
        0,
        Math.min(rect.right, frame.right, innerWidth) -
          Math.max(rect.left, frame.left, 0),
      );
      const height = Math.max(
        0,
        Math.min(rect.bottom, frame.bottom, innerHeight) -
          Math.max(rect.top, frame.top, 0),
      );
      const available =
        Math.min(rect.width, frame.width, innerWidth) *
        Math.min(rect.height, frame.height, innerHeight);
      return available > 0 && (width * height) / available >= 0.25;
    };
    async function start() {
      if (starting || started || disposed || performance.now() < retryAt)
        return;
      starting = true;
      retryAt = performance.now() + 10_000;
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "start", sessionId, versionId }),
        });
        if (response.ok) {
          started = true;
          startedAt = performance.now();
          last = startedAt;
        }
      } catch {
        /* Retry the same session ID; never block reading. */
      } finally {
        starting = false;
      }
    }
    function sample() {
      const now = performance.now();
      const currentPage = pageRef.current;
      const visible = active();
      if (visible && !started) void start();
      if (
        started &&
        now - startedAt < MAX_READING_SESSION_MS &&
        visible &&
        lastActive &&
        currentPage === lastPage &&
        currentPage
      ) {
        const delta = now - last;
        // Suspended/background timers must not turn into reading time.
        if (delta >= 0 && delta <= 2500)
          pages[currentPage] = (pages[currentPage] ?? 0) + Math.floor(delta);
      }
      last = now;
      lastPage = currentPage;
      lastActive = visible;
    }
    async function flush(keepalive = false) {
      sample();
      if (
        !started ||
        (!keepalive && inFlight) ||
        performance.now() - startedAt >= MAX_READING_SESSION_MS
      )
        return;
      const body = JSON.stringify({
        action: "checkpoint",
        sessionId,
        sequence: ++sequence,
        pages: { ...pages },
      });
      // keepalive has a browser-wide 64 KiB budget; regular checkpoints cover
      // unusually large documents without preventing navigation.
      if (keepalive && body.length > 60_000) return;
      inFlight = true;
      try {
        await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          keepalive,
        });
      } catch {
        /* The next cumulative snapshot retries missing progress. */
      } finally {
        inFlight = false;
      }
    }
    const activity = () => {
      activityAt = performance.now();
    };
    const pause = () => {
      sample();
      lastActive = false;
      void flush(true);
    };
    const visibility = () => {
      if (document.hidden) pause();
      else {
        activity();
        last = performance.now();
      }
    };
    const timer = setInterval(sample, 1000);
    const checkpoint = setInterval(() => void flush(), 10_000);
    for (const event of [
      "pointerdown",
      "pointermove",
      "keydown",
      "scroll",
      "touchstart",
    ])
      window.addEventListener(event, activity, {
        passive: true,
        capture: true,
      });
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", pause);
    window.addEventListener("focus", activity);
    window.addEventListener("pagehide", pause);
    return () => {
      disposed = true;
      void flush(true);
      clearInterval(timer);
      clearInterval(checkpoint);
      for (const event of [
        "pointerdown",
        "pointermove",
        "keydown",
        "scroll",
        "touchstart",
      ])
        window.removeEventListener(event, activity, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", pause);
      window.removeEventListener("focus", activity);
      window.removeEventListener("pagehide", pause);
    };
  }, [id, versionId, studio, container, enabled]);
}
