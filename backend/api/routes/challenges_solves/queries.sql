-- name: GetChallengeSolves :many
-- Retrieve all teams that solved a challenge
SELECT
  cs.team_id AS id,
  t.name,
  cs.timestamp
FROM v_challenge_solves cs
INNER JOIN teams t ON t.id = cs.team_id
WHERE cs.chall_id = $1
ORDER BY cs.timestamp ASC;
