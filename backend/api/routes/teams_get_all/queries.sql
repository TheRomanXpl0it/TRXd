-- name: GetTotalTeams :one
-- Retrieve total number of teams
SELECT COUNT(*) AS total FROM teams;

-- name: GetTeamsPreview :many
-- Retrieve all teams
SELECT
  t.id,
  t.name,
  COALESCE(u.top_role, 'Player')::TEXT AS user_role,
  t.score,
  t.country,
  COALESCE(b.badges, ARRAY[]::TEXT[])::TEXT[] AS badges
FROM v_teams t
LEFT JOIN (
  SELECT team_id,
      MAX(role) AS top_role
    FROM users
    WHERE role != 'Player'
    GROUP BY team_id
  ) u ON u.team_id = t.id
LEFT JOIN v_badges b ON b.team_id = t.id
ORDER BY t.id
OFFSET sqlc.arg('offset')
LIMIT sqlc.narg('limit');
