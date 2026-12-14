import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createPlaybackSidebarState,
  playbackSidebarKey,
  updatePlaybackSidebarState,
} from "../../lib/home/playback-sidebar";

const first = playbackSidebarKey("/categoria-integracao/watch", "123");
const second = playbackSidebarKey("/categoria-integracao/watch", "456");

test("only video pages collapse; direct entry starts collapsed", () => {
  for (const path of [
    "/",
    "/categoria-integracao",
    "/biblioteca",
    "/studio/videos/watch",
    "/categoria-integracao/watch/extra",
  ]) {
    assert.equal(playbackSidebarKey(path, "123"), null);
    assert.equal(
      createPlaybackSidebarState(playbackSidebarKey(path, "123")).open,
      true,
    );
  }
  assert.notEqual(first, second);
  assert.equal(createPlaybackSidebarState(first).open, false);
  assert.equal(createPlaybackSidebarState(first).openMobile, false);
});

test("manual expansion works for current video and resets on each next video and re-entry", () => {
  let state = createPlaybackSidebarState(null);
  state = updatePlaybackSidebarState(state, { type: "mobile", open: true });
  state = updatePlaybackSidebarState(state, { type: "route", key: first });
  assert.equal(state.open, false);
  assert.equal(state.openMobile, false);
  state = updatePlaybackSidebarState(state, { type: "desktop", open: true });
  state = updatePlaybackSidebarState(state, { type: "mobile", open: true });
  assert.equal(state.open, true);
  assert.equal(
    updatePlaybackSidebarState(state, { type: "route", key: first }),
    state,
  );
  state = updatePlaybackSidebarState(state, { type: "route", key: second });
  assert.equal(state.open, false);
  assert.equal(state.openMobile, false);
  state = updatePlaybackSidebarState(state, { type: "route", key: null });
  assert.equal(state.open, true);
  state = updatePlaybackSidebarState(state, { type: "route", key: first });
  assert.equal(state.open, false);
});

test("playback toggles preserve the collapsed browsing preference outside the player", () => {
  let state = createPlaybackSidebarState(null);
  state = updatePlaybackSidebarState(state, { type: "desktop", open: false });
  state = updatePlaybackSidebarState(state, { type: "route", key: first });
  state = updatePlaybackSidebarState(state, { type: "desktop", open: true });
  state = updatePlaybackSidebarState(state, { type: "route", key: null });
  assert.equal(state.open, false);
  assert.equal(state.browseOpen, false);
});
