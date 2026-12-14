"use client";

import {
  IconThumbDown,
  IconThumbDownFilled,
  IconThumbUp,
  IconThumbUpFilled,
} from "@tabler/icons-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  ButtonGroup,
  ButtonGroupSeparator,
} from "@/components/ui/button-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  nextVideoReaction,
  type VideoReaction,
  type VideoReactionState,
} from "@/lib/home/video-reaction-rules";
import { cn } from "@/lib/utils";

function formatLikes(count: number) {
  const units = [
    { value: 1_000_000_000, suffix: "bi" },
    { value: 1_000_000, suffix: "mi" },
    { value: 1_000, suffix: "mil" },
  ];
  const unit = units.find(({ value }) => count >= value);
  if (!unit) return new Intl.NumberFormat("pt-BR").format(count);

  const abbreviated = count / unit.value;
  return `${new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(abbreviated)} ${unit.suffix}`;
}

export function VideoReactions({
  videoId,
  initialLikesCount,
  initialReaction,
  vertical = false,
}: {
  videoId: number;
  initialLikesCount: number;
  initialReaction: VideoReactionState;
  vertical?: boolean;
}) {
  const [reaction, setReaction] = useState(initialReaction);
  const [likesCount, setLikesCount] = useState(initialLikesCount);
  const [isSaving, setIsSaving] = useState(false);

  async function submitReaction(requestedReaction: VideoReaction) {
    if (isSaving) return;

    const previousReaction = reaction;
    const previousLikesCount = likesCount;
    const nextReaction = nextVideoReaction(reaction, requestedReaction);
    const likesDelta =
      (nextReaction === "like" ? 1 : 0) - (previousReaction === "like" ? 1 : 0);

    setReaction(nextReaction);
    setLikesCount((count) => count + likesDelta);
    setIsSaving(true);

    try {
      const response = await fetch("/api/home/video-reaction", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ videoId, reaction: nextReaction }),
      });
      if (!response.ok) throw new Error("Não foi possível salvar a reação.");

      const result = (await response.json()) as {
        likesCount: number;
        viewerReaction: VideoReactionState;
      };
      setReaction(result.viewerReaction);
      setLikesCount(result.likesCount);
    } catch {
      setReaction(previousReaction);
      setLikesCount(previousLikesCount);
    } finally {
      setIsSaving(false);
    }
  }

  if (vertical) {
    return (
      <div className="shorts-reactions" role="group" aria-label="Avaliar vídeo">
        <div className="shorts-action">
          <Button
            variant="secondary"
            size="icon-lg"
            className={cn(
              "shorts-action-button",
              reaction === "like" && "watch-reaction-selected",
            )}
            aria-label="Gostei"
            aria-pressed={reaction === "like"}
            disabled={isSaving}
            onClick={() => submitReaction("like")}
          >
            {reaction === "like" ? (
              <IconThumbUpFilled aria-hidden="true" />
            ) : (
              <IconThumbUp aria-hidden="true" />
            )}
          </Button>
          <span className="shorts-action-label">{formatLikes(likesCount)}</span>
        </div>
        <div className="shorts-action">
          <Button
            variant="secondary"
            size="icon-lg"
            className={cn(
              "shorts-action-button",
              reaction === "dislike" && "watch-reaction-selected",
            )}
            aria-label="Não gostei"
            aria-pressed={reaction === "dislike"}
            disabled={isSaving}
            onClick={() => submitReaction("dislike")}
          >
            {reaction === "dislike" ? (
              <IconThumbDownFilled aria-hidden="true" />
            ) : (
              <IconThumbDown aria-hidden="true" />
            )}
          </Button>
          <span className="shorts-action-label">Não gostei</span>
        </div>
      </div>
    );
  }

  return (
    <ButtonGroup
      className="shrink-0 overflow-hidden rounded-full has-focus-visible:ring-2 has-focus-visible:ring-ring"
      aria-label="Avaliar vídeo"
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant={reaction === "like" ? "default" : "secondary"}
              size="lg"
              className="h-11 min-w-20 px-4"
              aria-pressed={reaction === "like"}
              aria-label="Gostei"
              disabled={isSaving}
              onClick={() => submitReaction("like")}
            />
          }
        >
          {reaction === "like" ? (
            <IconThumbUpFilled data-icon="inline-start" aria-hidden="true" />
          ) : (
            <IconThumbUp data-icon="inline-start" aria-hidden="true" />
          )}
          <span className="tabular-nums">{formatLikes(likesCount)}</span>
        </TooltipTrigger>
        <TooltipContent>
          {reaction === "like" ? "Remover gostei" : "Gostei"}
        </TooltipContent>
      </Tooltip>
      <ButtonGroupSeparator />
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant={reaction === "dislike" ? "default" : "secondary"}
              size="icon-lg"
              className="size-11"
              aria-pressed={reaction === "dislike"}
              aria-label="Não gostei"
              disabled={isSaving}
              onClick={() => submitReaction("dislike")}
            />
          }
        >
          {reaction === "dislike" ? (
            <IconThumbDownFilled aria-hidden="true" />
          ) : (
            <IconThumbDown aria-hidden="true" />
          )}
        </TooltipTrigger>
        <TooltipContent>
          {reaction === "dislike" ? "Remover não gostei" : "Não gostei"}
        </TooltipContent>
      </Tooltip>
    </ButtonGroup>
  );
}
