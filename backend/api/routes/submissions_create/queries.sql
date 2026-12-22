-- name: CheckFlags :one
-- Check if a flag matches any flags for a challenge
SELECT COALESCE(BOOL_OR(($1 = flag) OR (regex AND $1 ~ flag)), false)::BOOLEAN FROM flags WHERE chall_id = $2;

-- name: Submit :one
-- Insert a new submission
SELECT submit(
  sqlc.arg('chall_id')::INTEGER,
  sqlc.arg('team_id')::INTEGER,
  sqlc.arg('user_id')::INTEGER,
  sqlc.arg('status')::submission_status,
  sqlc.arg('flag')::TEXT
)::BOOLEAN AS first_blood;
