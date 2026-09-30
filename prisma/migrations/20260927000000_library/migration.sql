ALTER TABLE `pt_posts`
ADD COLUMN `library_created_at` DATETIME(3) NULL,
ADD COLUMN `library_updated_at` DATETIME(3) NULL,
ADD COLUMN `library_published_at` DATETIME(3) NULL,
ADD COLUMN `library_document_at` DATETIME(3) NULL,
ADD COLUMN `library_archived_at` DATETIME(3) NULL,
ADD COLUMN library_version_id VARCHAR(36) NULL,
ADD COLUMN library_cover_path VARCHAR(500) NULL,
ADD COLUMN library_cover_bucket VARCHAR(100) NULL,
ADD COLUMN library_next_version INTEGER NOT NULL DEFAULT 1,
ADD INDEX library_listing_idx (active,library_archived_at,library_document_at,id);
CREATE TABLE `academy_library_subcategories` (
`post_id` INTEGER NOT NULL,
`subcategory_id` INTEGER NOT NULL,
`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
PRIMARY KEY (post_id, subcategory_id),
KEY (subcategory_id)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_versions` (
`id` VARCHAR(36) NOT NULL PRIMARY KEY,
`post_id` INTEGER NOT NULL,
`number` INTEGER NOT NULL,
`bucket` VARCHAR(100) NOT NULL,
`path` VARCHAR(500) NOT NULL,
`name` VARCHAR(255) NOT NULL,
`mime` VARCHAR(100) NOT NULL,
`bytes` INTEGER NOT NULL,
`checksum` VARCHAR(64) NOT NULL,
`user_id` INTEGER NOT NULL,
`status` VARCHAR(24) NOT NULL DEFAULT 'ready',
`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
`deleted_at` DATETIME(3) NULL,
UNIQUE KEY (path),
UNIQUE KEY (post_id, number),
KEY (post_id, status)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_uploads` (
`id` VARCHAR(36) NOT NULL PRIMARY KEY,
`post_id` INTEGER NOT NULL,
`user_id` INTEGER NOT NULL,
`kind` VARCHAR(12) NOT NULL,
`bucket` VARCHAR(100) NOT NULL,
`path` VARCHAR(500) NOT NULL,
`name` VARCHAR(255) NOT NULL,
`mime` VARCHAR(100) NOT NULL,
`bytes` INTEGER NOT NULL,
`status` VARCHAR(24) NOT NULL DEFAULT 'pending',
`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
`completed_at` DATETIME(3) NULL,
UNIQUE KEY (path),
KEY (post_id, status),
KEY (status, created_at)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_events` (
`id` VARCHAR(36) NOT NULL PRIMARY KEY,
`post_id` INTEGER NOT NULL,
`version_id` VARCHAR(36) NULL,
`user_id` INTEGER NOT NULL,
`action` VARCHAR(24) NOT NULL,
`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
KEY (post_id, created_at)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_cleanup` (
`id` VARCHAR(36) NOT NULL PRIMARY KEY,
`bucket` VARCHAR(100) NOT NULL,
`path` VARCHAR(500) NOT NULL,
`version_id` VARCHAR(36) NULL,
`attempts` INTEGER NOT NULL DEFAULT 0,
`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
`completed_at` DATETIME(3) NULL,
UNIQUE KEY (path),
KEY (completed_at, created_at)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_comments` (
`id` INTEGER NOT NULL AUTO_INCREMENT PRIMARY KEY,
`post_id` INTEGER NOT NULL,
`parent_id` INTEGER NULL,
`user_id` INTEGER NOT NULL,
`text` TEXT NOT NULL,
`hidden` BOOLEAN NOT NULL DEFAULT false,
`moderated_by` INTEGER NULL,
`moderated_at` DATETIME(3) NULL,
`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
KEY (post_id, parent_id, created_at),
KEY (user_id)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_comment_reactions` (
`comment_id` INTEGER NOT NULL,
`user_id` INTEGER NOT NULL,
`reaction` VARCHAR(8) NOT NULL,
`updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
PRIMARY KEY (comment_id, user_id)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_comment_pins` (
`post_id` INTEGER NOT NULL PRIMARY KEY,
`comment_id` INTEGER NOT NULL,
`user_id` INTEGER NOT NULL,
`updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
UNIQUE KEY (comment_id)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `academy_library_comment_quota` (
`user_id` INTEGER NOT NULL PRIMARY KEY,
`count` INTEGER NOT NULL DEFAULT 0,
`started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
