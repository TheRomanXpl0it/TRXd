CREATE OR REPLACE VIEW v_team_scores AS
SELECT
  t.id AS team_id,
  t.name,
  COALESCE(SUM(cstat.points), 0)::INTEGER AS score,
  COUNT(csol.submission_id)::INTEGER AS solves
FROM teams t
LEFT JOIN v_challenge_solves csol ON csol.team_id = t.id
LEFT JOIN v_challenge_stats cstat ON cstat.chall_id = csol.chall_id
GROUP BY t.id, t.name;


CREATE OR REPLACE VIEW v_badges AS
WITH visible_challenges AS (
  SELECT id, category
  FROM challenges
  WHERE hidden = FALSE
),
category_totals AS (
  SELECT category, COUNT(*) AS total
  FROM visible_challenges
  GROUP BY category
),
team_category_solves AS (
  SELECT
    cs.team_id,
    vc.category,
    COUNT(DISTINCT vc.id) AS solved
  FROM v_challenge_solves cs
  JOIN visible_challenges vc
    ON vc.id = cs.chall_id
  GROUP BY cs.team_id, vc.category
),
completed_categories AS (
  SELECT
    tcs.team_id,
    tcs.category
  FROM team_category_solves tcs
  JOIN category_totals ct
    ON ct.category = tcs.category
  WHERE tcs.solved = ct.total
)
SELECT
  team_id,
  ARRAY_AGG(category ORDER BY category) AS badges
FROM completed_categories
GROUP BY team_id;


CREATE OR REPLACE VIEW v_teams AS
SELECT
  t.*,
  COALESCE(ts.score, 0) AS score,
  COALESCE(ts.solves, 0) AS solves
FROM teams t
LEFT JOIN v_team_scores ts ON ts.team_id = t.id;
