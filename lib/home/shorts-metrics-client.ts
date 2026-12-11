import type Player from "@vimeo/player";
import {
  isVideoCompleted,
  normalizeVideoCheckpoint,
} from "./video-progress-rules";
import { createVideoWatchTracker } from "./watch-time-client";

// Completion belongs to this video only. Category progress excludes is_short=1.
export function trackShortMetrics(player: Player, videoId: number) {
  const watch = createVideoWatchTracker(videoId);
  let playing = false;
  let seeking = false;
  let buffering = false;
  let completed = false;
  let saving = false;
  let disposed = false;
  const sync = () => watch.playing(playing && !seeking && !buffering);
  const onPlaying = () => {
    playing = true;
    sync();
  };
  const onPause = () => {
    playing = false;
    watch.playing(false, true);
  };
  const onSeeking = () => {
    seeking = true;
    sync();
  };
  const onSeeked = () => {
    seeking = false;
    sync();
  };
  const onBufferStart = () => {
    buffering = true;
    sync();
  };
  const onBufferEnd = () => {
    buffering = false;
    sync();
  };
  const onRate = ({ playbackRate }: { playbackRate: number }) =>
    watch.rate(playbackRate);
  const onTime = ({
    seconds,
    duration,
  }: {
    seconds: number;
    duration: number;
  }) => {
    if (disposed) return;
    watch.sample(seconds);
    const checkpoint = normalizeVideoCheckpoint({
      positionSeconds: seconds,
      durationSeconds: duration,
    });
    if (
      !playing ||
      seeking ||
      buffering ||
      document.hidden ||
      completed ||
      saving ||
      !checkpoint ||
      !isVideoCompleted(checkpoint.positionSeconds, checkpoint.durationSeconds)
    )
      return;
    saving = true;
    void fetch("/api/home/video-progress", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ videoId, ...checkpoint }),
      keepalive: true,
    })
      .then((response) => {
        completed = response.ok;
      })
      .catch(() => undefined)
      .finally(() => {
        saving = false;
      });
  };
  const hide = () => {
    if (document.hidden) watch.hide();
  };
  const pageHide = () => watch.hide();
  player.on("playing", onPlaying);
  player.on("pause", onPause);
  player.on("error", onPause);
  player.on("seeking", onSeeking);
  player.on("seeked", onSeeked);
  player.on("bufferstart", onBufferStart);
  player.on("bufferend", onBufferEnd);
  player.on("playbackratechange", onRate);
  player.on("timeupdate", onTime);
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", pageHide);
  return () => {
    disposed = true;
    watch.dispose();
    player.off("playing", onPlaying);
    player.off("pause", onPause);
    player.off("error", onPause);
    player.off("seeking", onSeeking);
    player.off("seeked", onSeeked);
    player.off("bufferstart", onBufferStart);
    player.off("bufferend", onBufferEnd);
    player.off("playbackratechange", onRate);
    player.off("timeupdate", onTime);
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", pageHide);
  };
}
