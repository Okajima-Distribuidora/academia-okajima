ALTER TABLE `videos`
  ADD COLUMN `featured_substitute_id` INT NULL,
  ADD COLUMN `featured_reserved_position` INT NULL,
  ADD COLUMN `featured_reserved_at` DATETIME(3) NULL,
  ADD UNIQUE INDEX `videos_featured_substitute_unique` (`featured_substitute_id`),
  ADD CONSTRAINT `videos_featured_substitute_fk` FOREIGN KEY (`featured_substitute_id`)
    REFERENCES `videos` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- A shared row serializes visibility and featured-order transactions.
INSERT INTO `config` (`name`, `value`)
SELECT 'home_featured_write_lock', '1'
WHERE NOT EXISTS (SELECT 1 FROM `config` WHERE `name` = 'home_featured_write_lock');
