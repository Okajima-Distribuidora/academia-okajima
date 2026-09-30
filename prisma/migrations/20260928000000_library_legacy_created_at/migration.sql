-- Preserve the legacy Unix timestamp and backfill only the missing creation date.
-- Epoch arithmetic keeps the stored value in UTC regardless of session timezone.
UPDATE `pt_posts`
SET `library_created_at` = TIMESTAMPADD(
  SECOND, CAST(`time` AS UNSIGNED), '1970-01-01 00:00:00'
)
WHERE `id` = 5
  AND `library_created_at` IS NULL
  AND `time` REGEXP '^[0-9]{1,11}$'
  AND CAST(`time` AS UNSIGNED) BETWEEN 1 AND 253402300799;
