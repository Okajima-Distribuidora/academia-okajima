-- The legacy videos table uses MyISAM. Content changes and their audit events
-- must commit or roll back together; preserve every row and existing index.
ALTER TABLE `videos` ENGINE = InnoDB;
