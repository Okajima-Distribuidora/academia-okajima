-- Existing content continues to require login. Public access is an explicit opt-in.
ALTER TABLE `videos`
  ADD COLUMN `public_access` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `public_access_updated_at` DATETIME(3) NULL;

ALTER TABLE `pt_posts`
  ADD COLUMN `public_access` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `public_access_updated_at` DATETIME(3) NULL;
