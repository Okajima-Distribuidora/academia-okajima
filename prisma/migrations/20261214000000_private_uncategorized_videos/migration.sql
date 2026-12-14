-- Data-only migration. Preserve all videos, links and manual private choices.
-- Shorts do not require categories. Reclassification never republishes a video.
CREATE TEMPORARY TABLE academy_uncategorized_privacy_backfill (
  id INT PRIMARY KEY,
  previous_privacy INT NOT NULL
) ENGINE=InnoDB;

START TRANSACTION;
-- Serialize with catalog/category/visibility writes performed by the app.
UPDATE config SET value = value WHERE name = 'home_featured_write_lock';

INSERT INTO academy_uncategorized_privacy_backfill (id, previous_privacy)
SELECT v.id, v.privacy FROM videos v
WHERE v.is_short = 0 AND v.privacy <> 1
  AND v.converted <> 2 AND v.is_movie = 0 AND v.live_time = 0
  AND v.deleted_at IS NULL AND v.upload_status NOT IN ('deleted', 'cancelled')
  AND NOT EXISTS (
    SELECT 1 FROM academy_video_subcategories l
    JOIN academy_subcategories s ON s.id = l.subcategory_id
    JOIN academy_categories c ON c.id = s.category_id
    WHERE l.video_id = v.id AND s.is_active = 1 AND c.is_active = 1
  ) FOR UPDATE;

INSERT INTO academy_content_events
  (id, content_type, content_id, action, actor_id, source, metadata)
SELECT UUID(), 'video', id, 'visibility:auto-private-no-category', NULL, 'system',
  JSON_OBJECT('changes', JSON_OBJECT('privacy', JSON_OBJECT('before', previous_privacy, 'after', 1)),
    'reason', 'missing-active-category')
FROM academy_uncategorized_privacy_backfill;

UPDATE videos v JOIN academy_uncategorized_privacy_backfill b ON b.id = v.id
SET v.privacy = 1;
COMMIT;

DROP TEMPORARY TABLE academy_uncategorized_privacy_backfill;
