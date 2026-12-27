-- name: ChallengeExists :one
-- Checks if a challenge exists by its ID
SELECT EXISTS(SELECT 1 FROM challenges WHERE id = $1);
