CREATE TABLE `academy_content_events` (
  `id` VARCHAR(36) NOT NULL,
  `content_type` VARCHAR(8) NOT NULL,
  `content_id` INTEGER NOT NULL,
  `action` VARCHAR(64) NOT NULL,
  `actor_id` INTEGER NULL,
  `source` VARCHAR(16) NOT NULL,
  `metadata` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `content_timeline` (`content_type`, `content_id`, `created_at`),
  INDEX `actor_timeline` (`actor_id`, `created_at`),
  CONSTRAINT `content_event_type` CHECK (`content_type` IN ('video', 'file')),
  CONSTRAINT `content_event_source` CHECK (`source` IN ('studio', 'system', 'legacy')),
  CONSTRAINT `content_event_identity` CHECK (`content_id` > 0 AND (`actor_id` IS NULL OR `actor_id` > 0))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Preserve only events actually recorded; do not invent a historic creation event.
INSERT INTO `academy_content_events` (`id`, `content_type`, `content_id`, `action`, `actor_id`, `source`, `metadata`, `created_at`)
SELECT `id`, 'file', `post_id`, `action`, `user_id`, 'legacy', JSON_OBJECT('versionId', `version_id`), `created_at`
FROM `academy_library_events`;
