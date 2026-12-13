-- Existing and new accounts start in light mode. Browser-local legacy choices
-- are deliberately not imported into accounts, including on shared devices.
ALTER TABLE `users`
  ADD COLUMN `theme_preference` ENUM('light', 'dark', 'system') NOT NULL DEFAULT 'light';
