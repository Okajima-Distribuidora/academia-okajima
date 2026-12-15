-- Optional for new users; existing accounts and passwords remain unchanged.
ALTER TABLE `users` ADD COLUMN `cpf` CHAR(11) NULL;
