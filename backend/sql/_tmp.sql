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
  c.tags,
  c.instance_type,
  c.hidden,
  c.sort_order,
  c.conn_type,
  c.max_points,
  c.score_type,
  c.hash_domain,
  c.renewable,
  cs.points,
  cs.solves,
  COALESCE(s.solved, FALSE) AS solved,
  COALESCE(fb.first_blood, FALSE) AS first_blood,
  COALESCE(ca.attachments, ARRAY[]::TEXT[]) AS attachments,
  i.expires_at,
  i.host AS instance_host,
  i.port AS instance_port,
  i.docker_id
FROM challenges c
CROSS JOIN tid
LEFT JOIN team_challenges s ON s.chall_id = c.id
LEFT JOIN team_first_blood fb ON fb.chall_id = c.id
LEFT JOIN v_challenge_stats cs ON cs.chall_id = c.id
LEFT JOIN v_challenge_attachments ca ON ca.chall_id = c.id
LEFT JOIN instances i ON i.chall_id = c.id AND i.team_id = tid.team_id
ORDER BY
  CASE WHEN NOT (SELECT fixed FROM fixed_order) THEN c.hidden END ASC,
  CASE WHEN NOT (SELECT fixed FROM fixed_order) THEN cs.points END ASC,
  CASE WHEN NOT (SELECT fixed FROM fixed_order) THEN cs.solves END DESC,
  c.sort_order ASC,
  c.id ASC;


SELECT
  t.id,
  t.name,
  t.country,
  ts.score,
  COALESCE(tb.badges, ARRAY[]::TEXT[]) AS badges,
  ls.last_solve
FROM teams t
LEFT JOIN v_team_scores ts ON ts.team_id = t.id
LEFT JOIN v_badges tb ON tb.team_id = t.id
LEFT JOIN v_last_solves ls ON ls.team_id = t.id
WHERE COALESCE(ts.score, 0) > 0
ORDER BY
  ts.score DESC,
  ls.last_solve ASC
OFFSET sqlc.arg('offset')
LIMIT sqlc.narg('limit');

