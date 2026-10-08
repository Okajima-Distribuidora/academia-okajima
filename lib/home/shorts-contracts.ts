import type { VideoCommentsPage } from "./catalog";
import type { VideoReactionState } from "./video-reaction-rules";

export interface ShortVideo {
  id: number;
  title: string;
  vimeoId: string;
  views: number;
}

export interface ShortDetails {
  thumbnailUrl: string | null;
  likesCount: number;
  viewerReaction: VideoReactionState;
  comments: VideoCommentsPage;
}

export function nextShortIndex(
  index: number,
  direction: number,
  count: number,
) {
  return Math.max(0, Math.min(count - 1, index + direction));
}
