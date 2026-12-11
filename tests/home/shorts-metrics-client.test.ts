import assert from "node:assert/strict";
import { test } from "node:test";
import type Player from "@vimeo/player";
import { trackShortMetrics } from "../../lib/home/shorts-metrics-client";

test("Short metrics: playback, buffering, completion retry, loops and cleanup", async () => {
  const originals = new Map<string, PropertyDescriptor | undefined>();
  const set = (key: string, value: unknown) => {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  };
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    visibilityState: "visible",
  });
  set("document", document);
  set(
    "window",
    Object.assign(new EventTarget(), {
      setInterval: () => 1,
      clearInterval: () => {},
    }),
  );
  set("navigator", { sendBeacon: () => true });
  const sent: Array<{ url: string; body: Record<string, unknown> }> = [];
  let failCompletion = true;
  set("fetch", async (url: string, options: { body: string }) => {
    const body = JSON.parse(options.body);
    sent.push({ url, body });
    if (url.endsWith("video-progress") && failCompletion) {
      failCompletion = false;
      return new Response(null, { status: 500 });
    }
    return Response.json({ id: body.sessionId, serverNow: Date.now() });
  });
  const handlers = new Map<string, (data?: unknown) => void>();
  const player = {
    on: (name: string, fn: (data?: unknown) => void) => handlers.set(name, fn),
    off: (name: string) => handlers.delete(name),
  };
  const emit = (name: string, data?: unknown) => handlers.get(name)?.(data);
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const completions = () =>
    sent.filter((item) => item.url.endsWith("video-progress"));
  const dispose = trackShortMetrics(player as unknown as Player, 42);
  try {
    emit("timeupdate", { seconds: 96, duration: 100 });
    assert.equal(completions().length, 0);
    emit("playing");
    await settle();
    assert.equal(sent[0].body.videoId, 42);
    emit("bufferstart");
    emit("timeupdate", { seconds: 96, duration: 100 });
    assert.equal(completions().length, 0);
    emit("bufferend");
    emit("timeupdate", { seconds: 94, duration: 100 });
    assert.equal(completions().length, 0);
    emit("timeupdate", { seconds: 95, duration: 100 });
    await settle();
    emit("timeupdate", { seconds: 96, duration: 100 });
    await settle();
    assert.equal(completions().length, 2);
    emit("timeupdate", { seconds: 0, duration: 100 });
    emit("timeupdate", { seconds: 99, duration: 100 });
    await settle();
    assert.equal(completions().length, 2);
    emit("pause");
    await settle();
    assert.ok(sent.some((item) => item.body.close === true));
    dispose();
    assert.equal(handlers.size, 0);
  } finally {
    dispose();
    for (const [key, original] of originals) {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
