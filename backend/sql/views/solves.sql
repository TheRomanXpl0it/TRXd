CREATE OR REPLACE VIEW v_first_bloods AS
SELECT DISTINCT ON (s.chall_id)
  s.*
FROM v_challenge_solves s
ORDER BY s.chall_id, s.timestamp, s.submission_id;


CREATE OR REPLACE VIEW v_last_solves AS
SELECT
  cs.team_id,
  MAX(cs.timestamp) AS last_solve
FROM v_challenge_solves cs
GROUP BY cs.team_id;


CREATE OR REPLACE VIEW v_submissions AS
SELECT
  s.*,
  COALESCE(fb.submission_id IS NOT NULL, FALSE) AS first_blood
FROM submissions s
LEFT JOIN v_first_bloods fb ON fb.submission_id = s.id;


CREATE OR REPLACE VIEW v_solves AS
SELECT
  cs.*,
  COALESCE(fb.submission_id IS NOT NULL, FALSE) AS first_blood
FROM v_challenge_solves cs
LEFT JOIN v_first_bloods fb ON fb.submission_id = cs.submission_id;

