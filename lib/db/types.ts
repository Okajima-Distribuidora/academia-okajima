import type { Generated } from "kysely";
import type { Theme } from "../theme/contracts";

export interface UsersTable {
  id: Generated<number>;
  username: string;
  codigorca: string;
  email: string;
  cpf: string | null;
  time: Generated<number>;
  registered: Generated<string>;
  password: string | null;
  must_change_password: Generated<number>;
  theme_preference: Generated<Theme>;
  first_name: Generated<string>;
  last_name: Generated<string>;
  avatar: Generated<string>;
  active: number;
  admin: number;
  two_factor: number;
}

export interface LangsTable {
  id: Generated<number>;
  lang_key: string | null;
  type: string;
  english: string | null;
}

export interface VideosTable {
  public_access: Generated<number>;
  public_access_updated_at: Generated<Date | null>;
  id: Generated<number>;
  video_id: Generated<string>;
  user_id: Generated<number>;
  title: Generated<string>;
  description: Generated<string | null>;
  thumbnail: Generated<string>;
  video_location: Generated<string>;
  vimeo: Generated<string>;
  duration: Generated<string>;
  size: Generated<string | number | bigint>;
  active: Generated<number>;
  converted: Generated<number>;
  category_id: Generated<number>;
  featured: Generated<number>;
  featured_substitute_id: Generated<number | null>;
  featured_reserved_position: Generated<number | null>;
  featured_reserved_at: Generated<Date | null>;
  privacy: Generated<number>;
  approved: Generated<number>;
  is_movie: Generated<number>;
  is_short: Generated<number>;
  live_time: Generated<number>;
  time: Generated<number>;
  publication_date: Generated<number>;
  views: Generated<number>;
  "240p": Generated<number>;
  "360p": Generated<number>;
  "480p": Generated<number>;
  "720p": Generated<number>;
  "1080p": Generated<number>;
  "2048p": Generated<number>;
  "4096p": Generated<number>;
  quality: Generated<string>;
  upload_status: Generated<VideoUploadStatus>;
  upload_started_at: Generated<Date>;
  upload_status_updated_at: Generated<Date>;
  processing_started_at: Date | null;
  ready_at: Date | null;
  cancelled_at: Date | null;
  deleted_at: Date | null;
}

export type VideoUploadStatus =
  | "uploading"
  | "processing"
  | "ready"
  | "cancelled"
  | "deleted";

export interface AcademyCategoriesTable {
  id: Generated<number>;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

export interface AcademySubcategoriesTable {
  id: Generated<number>;
  category_id: number;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

export interface AcademyVideoSubcategoriesTable {
  video_id: number;
  subcategory_id: number;
  sort_order: Generated<number>;
  created_at: Date;
}

export interface AcademyVideoProgressTable {
  id: Generated<number>;
  user_id: number;
  video_id: number;
  resume_position_seconds: number;
  furthest_position_seconds: number;
  completed_at: Date | null;
  last_watched_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface AcademyVideoReactionsTable {
  user_id: number;
  video_id: number;
  reaction: "like" | "dislike";
  created_at: Date;
  updated_at: Date;
}

export interface AcademyVideoCommentReactionsTable {
  user_id: number;
  comment_id: number;
  reaction: "like" | "dislike";
  created_at: Date;
  updated_at: Date;
}

export interface AcademyVideoCommentReplyReactionsTable {
  user_id: number;
  reply_id: number;
  reaction: "like" | "dislike";
  created_at: Date;
  updated_at: Date;
}

export interface AcademyVideoCommentRepliesTable {
  id: Generated<number>;
  legacy_reply_id: number | null;
  comment_id: number;
  parent_reply_id: number | null;
  user_id: number;
  video_id: number;
  text: string;
  created_at: Date;
}

export interface AcademyVideoCommentPinsTable {
  video_id: number;
  comment_id: number;
  pinned_by_user_id: number | null;
  pinned_at: Date;
  updated_at: Date;
}

export interface AcademyVideoCommentPostRateLimitsTable {
  user_id: number;
  window_started_at: Date;
  post_count: number;
  updated_at: Date;
}

export interface AcademyVideoCommentModerationTable {
  comment_id: number;
  video_id: number;
  is_hidden: number;
  hidden_at: Date | null;
  hidden_by_user_id: number | null;
  restored_at: Date | null;
  restored_by_user_id: number | null;
  updated_at: Date;
}

export interface ViewsTable {
  id: Generated<number>;
  video_id: number;
  fingerprint: Generated<string>;
  user_id: Generated<number>;
  time: number;
}

export interface CommentsTable {
  id: Generated<number>;
  user_id: number;
  video_id: number | null;
  post_id: number;
  activity_id: number;
  text: string | null;
  time: number;
  pinned: "0" | "1" | null;
  likes: number;
  dis_likes: number;
}

export interface CustomPagesTable {
  id: Generated<number>;
  page_name: string;
  page_title: string;
  page_content: string | null;
  page_type: number;
}

export interface LikesDislikesTable {
  id: Generated<number>;
  user_id: number;
  video_id: number;
  post_id: number;
  activity_id: number;
  type: number;
  time: number;
}

export interface ConfigTable {
  id: Generated<number>;
  name: string;
  value: string;
}

export interface ContentEventsTable {
  id: string;
  content_type: "video" | "file";
  content_id: number;
  action: string;
  actor_id: number | null;
  source: "studio" | "system" | "legacy";
  metadata: string | null;
  created_at: Generated<Date>;
}

export interface Database {
  academy_content_events: ContentEventsTable;
  academy_video_watch_sessions: WatchSessionsTable;
  academy_video_watch_hourly: WatchHourlyTable;
  academy_video_watch_daily: WatchDailyTable;
  academy_categories: AcademyCategoriesTable;
  academy_subcategories: AcademySubcategoriesTable;
  academy_video_subcategories: AcademyVideoSubcategoriesTable;
  academy_video_progress: AcademyVideoProgressTable;
  academy_video_reactions: AcademyVideoReactionsTable;
  academy_video_comment_reactions: AcademyVideoCommentReactionsTable;
  academy_video_comment_reply_reactions: AcademyVideoCommentReplyReactionsTable;
  academy_video_comment_replies: AcademyVideoCommentRepliesTable;
  academy_video_comment_pins: AcademyVideoCommentPinsTable;
  academy_video_comment_post_rate_limits: AcademyVideoCommentPostRateLimitsTable;
  academy_video_comment_moderation: AcademyVideoCommentModerationTable;
  comments: CommentsTable;
  config: ConfigTable;
  custom_pages: CustomPagesTable;
  likes_dislikes: LikesDislikesTable;
  langs: LangsTable;
  users: UsersTable;
  videos: VideosTable;
  views: ViewsTable;
}

export interface WatchSessionsTable {
  id: string;
  user_id: number;
  video_id: number;
  status: "active" | "closed" | "expired";
  started_at_ms: number;
  last_seen_at_ms: number;
  expires_at_ms: number;
  ended_at_ms: number | null;
  last_sequence: number;
  watched_ms: number;
  accepted_buckets: string;
}
export interface WatchHourlyTable {
  user_id: number;
  video_id: number;
  hour_start_ms: number;
  watched_ms: number;
}
export interface WatchDailyTable {
  user_id: number;
  video_id: number;
  day: string;
  watched_ms: number;
}
