-- Align product labels while preserving existing access permissions.
UPDATE `pt_posts` SET `library_privacy` = CASE
  WHEN `library_privacy` = 'private' THEN 'unlisted'
  WHEN `library_privacy` = 'unlisted' THEN 'private'
  ELSE `library_privacy` END;
ALTER TABLE `pt_posts` MODIFY COLUMN `library_privacy`
ENUM('public', 'private', 'unlisted') NOT NULL DEFAULT 'unlisted';
