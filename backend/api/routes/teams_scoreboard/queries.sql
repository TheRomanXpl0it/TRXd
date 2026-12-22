-- name: GetTeamsScoreboardCount :one
-- Get the total count of teams with a score greater than 0
SELECT COUNT(*) FROM v_teams WHERE score > 0;

-- name: GetTeamsScoreboard :many
-- Retrieve all teams or a subset if specified, ordered by score and last correct submission time
SELECT
  t.id,
  t.name,
  t.country,
  COALESCE(ts.score, 0)::INTEGER AS score,
  COALESCE(tb.badges, ARRAY[]::TEXT[])::TEXT[] AS badges,
  ls.last_solve
FROM teams t
LEFT JOIN v_team_scores ts ON ts.team_id = t.id
LEFT JOIN v_badges tb ON tb.team_id = t.id
LEFT JOIN v_last_solves ls ON ls.team_id = t.id
WHERE COALESCE(ts.score, 0) > 0
ORDER BY
  score DESC,
  ls.last_solve ASC
OFFSET sqlc.arg('offset')
LIMIT sqlc.narg('limit');
