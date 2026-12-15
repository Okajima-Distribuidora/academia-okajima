"use client";

import { type DotLottie, DotLottieReact } from "@lottiefiles/dotlottie-react";
import { IconUpload } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { useAcademiaTheme } from "@/components/theme-provider";

export type UploadDropAnimationPhase = "idle" | "dragging" | "accepted";

const UPLOAD_END_FRAME = 95;

export function UploadDropAnimation({
  phase,
  onAcceptedAnimationComplete,
  label: customLabel,
}: {
  phase: UploadDropAnimationPhase;
  onAcceptedAnimationComplete?: () => void;
  label?: string;
}) {
  const [player, setPlayer] = useState<DotLottie | null>(null);
  const [data, setData] = useState<ArrayBuffer | null>(null);
  const [failed, setFailed] = useState(false);
  const { resolvedTheme } = useAcademiaTheme();
  const onCompleteRef = useRef(onAcceptedAnimationComplete);

  useEffect(() => {
    onCompleteRef.current = onAcceptedAnimationComplete;
  }, [onAcceptedAnimationComplete]);

  useEffect(() => {
    const controller = new AbortController();
    // Own the request lifecycle: the player's src loader logs even normal
    // unmount cancellations as console errors in development.
    void fetch("/uploading.lottie?v=20260923", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Animation unavailable");
        return response.arrayBuffer();
      })
      .then((buffer) => {
        if (!controller.signal.aborted) setData(buffer);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (phase !== "accepted") return;
    // A decorative asset must never prevent a selected file being accepted.
    if (failed) {
      onCompleteRef.current?.();
      return;
    }
    const timeout = window.setTimeout(() => onCompleteRef.current?.(), 3000);
    return () => window.clearTimeout(timeout);
  }, [phase, failed]);

  useEffect(() => {
    if (!player) return;
    if (resolvedTheme === "dark") player.setTheme("dark");
    else player.resetTheme();
  }, [player, resolvedTheme]);

  useEffect(() => {
    if (!player) return;
    const dotLottie = player;

    function playPhase() {
      if (!dotLottie.isLoaded) return;
      dotLottie.pause();

      if (phase === "idle") {
        dotLottie.resetSegment();
        dotLottie.setFrame(0);
        return;
      }

      const start = phase === "dragging" ? 1 : 31;
      const end = phase === "dragging" ? 30 : UPLOAD_END_FRAME;
      dotLottie.setSegment(start, end);
      dotLottie.setFrame(start);
      dotLottie.play();
    }

    function handleComplete() {
      if (
        phase === "accepted" &&
        dotLottie.currentFrame >= UPLOAD_END_FRAME - 0.5
      ) {
        onCompleteRef.current?.();
      }
    }

    function handleLoadError() {
      setFailed(true);
      if (phase === "accepted") onCompleteRef.current?.();
    }

    dotLottie.addEventListener("load", playPhase);
    dotLottie.addEventListener("complete", handleComplete);
    dotLottie.addEventListener("loadError", handleLoadError);
    playPhase();

    return () => {
      dotLottie.removeEventListener("load", playPhase);
      dotLottie.removeEventListener("complete", handleComplete);
      dotLottie.removeEventListener("loadError", handleLoadError);
    };
  }, [phase, player]);

  const label =
    phase === "accepted"
      ? "Arquivo de vídeo aceito"
      : phase === "dragging"
        ? "Solte o vídeo para enviar"
        : "Enviar vídeo";

  return (
    <span
      role="img"
      aria-label={customLabel ?? label}
      className="block size-full"
    >
      {data && !failed ? (
        <DotLottieReact
          data={data}
          themeId={resolvedTheme === "dark" ? "dark" : undefined}
          dotLottieRefCallback={setPlayer}
          className="size-full"
          aria-hidden="true"
        />
      ) : (
        <IconUpload className="size-full" stroke={1.5} aria-hidden="true" />
      )}
    </span>
  );
}
