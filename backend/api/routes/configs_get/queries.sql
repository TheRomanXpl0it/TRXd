-- name: GetConfigs :many
-- Fetches all configuration settings
SELECT
  key,
  name,
  value,
  type,
  category,
  description,
  secret
FROM configs
ORDER BY sort_order ASC;
