ALTER TABLE `pt_posts` ADD COLUMN `library_deleted_at` DATETIME(3) NULL;
ALTER TABLE `academy_library_cleanup` ADD COLUMN `not_before` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
