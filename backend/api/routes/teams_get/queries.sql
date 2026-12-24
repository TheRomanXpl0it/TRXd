-- name: GetVTeamByID :one
-- Retrieve a team by its ID
SELECT * FROM v_teams WHERE id = $1;

-- name: GetTeamMembers :many
-- Retrieve all members of a team by team ID
SELECT id, name, role, score FROM v_users WHERE team_id = $1 ORDER BY id;

-- name: GetTeamSolves :many
-- Retrieve all challenges solved by a team's members
SELECT
  c.id,
  c.name,
  c.category,
  c.points,
  s.first_blood::BOOLEAN AS first_blood,
  s.timestamp,
  s.user_id
FROM v_solves s
JOIN v_challenges c ON c.id = s.chall_id
WHERE s.team_id = $1
ORDER BY s.timestamp DESC;

-- name: GetBadgesFromTeam :one
-- Retrieve all badges associated with a team
SELECT
  badges::TEXT[] AS badges
FROM v_badges
WHERE team_id = $1;

-- name: GetUserByTeamID :one
-- Retrieve a user associated with a team by team ID (Used in user mode)
SELECT id, email, role, created_at FROM users WHERE team_id = $1 LIMIT 1;
