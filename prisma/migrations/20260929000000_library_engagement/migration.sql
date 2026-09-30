ALTER TABLE academy_library_versions ADD COLUMN page_count INTEGER NULL;
CREATE TABLE academy_library_read_sessions (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 post_id INTEGER NOT NULL,
 version_id VARCHAR(36) NOT NULL,
 user_id INTEGER NOT NULL,
 page_count INTEGER NOT NULL,
 sequence INTEGER NOT NULL DEFAULT 0,
 page_ms JSON NOT NULL,
 active_ms INTEGER NOT NULL DEFAULT 0,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX library_read_document_user_idx(post_id,user_id,version_id),
 INDEX library_read_user_time_idx(user_id,created_at),
 CONSTRAINT library_read_post_fk FOREIGN KEY (post_id) REFERENCES pt_posts(id) ON DELETE RESTRICT,
 CONSTRAINT library_read_version_fk FOREIGN KEY (version_id) REFERENCES academy_library_versions(id) ON DELETE RESTRICT,
 CONSTRAINT library_read_values CHECK(page_count > 0 AND active_ms >= 0 AND sequence >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE academy_library_downloads (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 post_id INTEGER NOT NULL,
 version_id VARCHAR(36) NOT NULL,
 user_id INTEGER NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX library_download_document_time_idx(post_id,created_at),
 INDEX library_download_user_idx(post_id,user_id),
 CONSTRAINT library_download_post_fk FOREIGN KEY (post_id) REFERENCES pt_posts(id) ON DELETE RESTRICT,
 CONSTRAINT library_download_version_fk FOREIGN KEY (version_id) REFERENCES academy_library_versions(id) ON DELETE RESTRICT
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
