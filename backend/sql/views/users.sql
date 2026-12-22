CREATE OR REPLACE VIEW v_user_scores AS
SELECT
  u.id AS user_id,
  u.name,
  u.team_id,
  COALESCE(SUM(cstat.points), 0)::INTEGER AS score,
  COUNT(csol.submission_id)::INTEGER AS solves
FROM users u
LEFT JOIN v_challenge_solves csol ON csol.user_id = u.id
LEFT JOIN v_challenge_stats cstat ON cstat.chall_id = csol.chall_id
GROUP BY u.id, u.name, u.team_id;


CREATE OR REPLACE VIEW v_users AS
SELECT
  u.*,
  COALESCE(us.score, 0) AS score,
  COALESCE(us.solves, 0) AS solves
FROM users u
LEFT JOIN v_user_scores us ON us.user_id = u.id;
