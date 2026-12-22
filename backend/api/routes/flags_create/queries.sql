-- name: CreateFlag :exec
-- Insert a new flag for a challenge
INSERT INTO flags (chall_id, flag, regex) VALUES ($1, $2, $3);
