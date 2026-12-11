-- Unordered links keep the legacy newest-first order. New links follow the
-- manually ordered videos without renumbering or changing existing timestamps.
ALTER TABLE `academy_video_subcategories`
  ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 2147483647,
  ADD INDEX `academy_video_subcategories_order_idx` (`subcategory_id`, `sort_order`, `video_id`);
