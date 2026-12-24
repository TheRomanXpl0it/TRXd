-- name: GetUserAuthInfo :one
-- Retrieve a user's role and team ID by their ID
SELECT
  role,
  team_id
FROM users
WHERE id = $1;
