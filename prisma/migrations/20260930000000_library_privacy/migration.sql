ALTER TABLE `pt_posts`
ADD COLUMN `library_privacy` ENUM('public', 'private', 'unlisted') NOT NULL DEFAULT 'private';

-- Preserve existing availability: published documents remain public.
UPDATE `pt_posts` SET `library_privacy` = 'public' WHERE `active` = 1;

CREATE INDEX `library_privacy_listing_idx`
ON `pt_posts` (`library_privacy`, `active`, `library_archived_at`, `library_document_at`, `id`);
