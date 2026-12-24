-- name: GetUserInfo :one
-- Retrieve a user's used info by their ID
SELECT
  name,
  role,
  team_id,
  country
FROM users
WHERE id = $1;
