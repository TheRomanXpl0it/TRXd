-- name: TeamExists :one
-- Check if a team exists by its ID
SELECT EXISTS(SELECT 1 FROM teams WHERE id = $1);