-- name: GetAllChallengesInfo :many
-- Retrieve all challenges along with first blood status and instance info for a team from a user ID
WITH
  tid AS (SELECT u.team_id FROM users u WHERE u.id = $1),
  fixed_order AS (SELECT value::BOOLEAN AS fixed FROM configs WHERE key = 'chall-fixed-order'),
  team_challenges AS (SELECT cs.chall_id, TRUE AS solved FROM v_challenge_solves cs JOIN tid ON tid.team_id = cs.team_id),
  team_first_blood AS (SELECT fb.chall_id, TRUE AS first_blood FROM v_first_bloods fb JOIN tid ON tid.team_id = fb.team_id)
SELECT
  c.id,
  c.name,
  c.category,
  c.description,
  c.authors,
  c.author_tags,
  c.tags,
  c.instance_type,
  c.hidden,
  c.sort_order,
  c.conn_type,
  c.max_points,
  c.score_type,
  c.host,
  c.port,
  c.hash_domain,
  c.renewable,
  cs.points,
  cs.solves,
  COALESCE(s.solved, FALSE) AS solved,
  COALESCE(fb.first_blood, FALSE) AS first_blood,
  COALESCE(a.attachments, ARRAY[]::TEXT[]) AS attachments,
  i.expires_at,
  i.host AS instance_host,
  i.port AS instance_port,
  i.docker_id
FROM challenges c
CROSS JOIN tid
INNER JOIN v_challenge_stats cs ON cs.chall_id = c.id
LEFT JOIN team_challenges s ON s.chall_id = c.id
LEFT JOIN team_first_blood fb ON fb.chall_id = c.id
LEFT JOIN v_attachments a ON a.chall_id = c.id
LEFT JOIN instances i ON i.chall_id = c.id AND i.team_id = tid.team_id
ORDER BY
  CASE WHEN NOT (SELECT fixed FROM fixed_order) THEN c.hidden END ASC,
  CASE WHEN NOT (SELECT fixed FROM fixed_order) THEN cs.points END ASC,
  CASE WHEN NOT (SELECT fixed FROM fixed_order) THEN cs.solves END DESC,
  c.sort_order ASC,
  c.id ASC;
