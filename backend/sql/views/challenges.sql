CREATE OR REPLACE VIEW v_challenge_solves AS
SELECT
  s.chall_id,
  s.team_id,
  s.user_id,
  s.id AS submission_id,
  s.timestamp
FROM submissions s
INNER JOIN users u ON u.id = s.user_id
WHERE status = 'Correct'
  AND u.role = 'Player';


CREATE OR REPLACE VIEW v_challenge_stats AS
WITH cfg AS (
  SELECT
    (MAX(value) FILTER (WHERE key = 'chall-min-points'))::INTEGER AS min_points,
    (MAX(value) FILTER (WHERE key = 'chall-points-decay'))::INTEGER AS decay
  FROM configs
), solves AS (
  SELECT cs.chall_id, COUNT(*)::INTEGER AS solves
  FROM v_challenge_solves cs
  GROUP BY cs.chall_id
)
SELECT
  c.id AS chall_id,
  COALESCE(s.solves, 0)::INTEGER AS solves,
  fn_compute_chall_points(
    c.score_type,
    cfg.min_points,
    c.max_points,
    cfg.decay,
    COALESCE(s.solves, 0)
  )::INTEGER AS points
FROM challenges c
CROSS JOIN cfg
LEFT JOIN solves s ON s.chall_id = c.id;


CREATE OR REPLACE VIEW v_attachments AS
SELECT
  a.chall_id,
  (ARRAY_AGG('/' || a.hash || '/' || a.name ORDER BY a.name)
    FILTER (WHERE a.name IS NOT NULL))::TEXT[] AS attachments
FROM attachments a
GROUP BY a.chall_id;


CREATE OR REPLACE VIEW v_challenges AS
SELECT
  c.*,
  COALESCE(cs.points, c.max_points) AS points,
  COALESCE(cs.solves, 0) AS solves
FROM challenges c
LEFT JOIN v_challenge_stats cs ON cs.chall_id = c.id;


CREATE OR REPLACE VIEW v_categories AS
WITH v_visible_challenges AS (
  SELECT id, category
  FROM challenges
  WHERE hidden = FALSE
),
category_totals AS (
  SELECT category, COUNT(*) AS total
  FROM v_visible_challenges
  GROUP BY category
)
SELECT
  c.name,
  COALESCE(ct.total, 0) AS visible_challenges
FROM categories c
LEFT JOIN category_totals ct ON ct.category = c.name;

