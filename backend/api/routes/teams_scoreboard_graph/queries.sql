-- name: GetTeamsScoreboardGraph :many
-- Get the top N teams along with their correct submissions and challenge points for scoreboard graphing
WITH top_teams AS (
  SELECT * FROM v_teams t
  LEFT JOIN v_last_solves ls ON ls.team_id = t.id
  WHERE t.score > 0 --TODO: add a config option to hide or show teams with 0 score
  ORDER BY
    t.score DESC,
    ls.last_solve ASC
  LIMIT CAST((SELECT value FROM configs WHERE key='scoreboard-top') AS INT)
)
SELECT
  t.id AS team_id,
  t.name AS team_name,
  cs.chall_id,
  c.points,
  COALESCE(fb.submission_id IS NOT NULL, FALSE)::BOOLEAN AS first_blood,
  cs.timestamp
FROM top_teams t
JOIN v_challenge_solves cs ON cs.team_id = t.id
JOIN v_challenges c ON c.id = cs.chall_id
LEFT JOIN v_first_bloods fb ON fb.submission_id = cs.submission_id
ORDER BY cs.timestamp ASC NULLS LAST;
