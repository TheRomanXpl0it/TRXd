CREATE OR REPLACE FUNCTION fn_compute_chall_points(
  score_type score_type,
  min_points INTEGER,
  max_points INTEGER,
  decay INTEGER,
  solves INTEGER
)
RETURNS INTEGER AS $$
DECLARE
  points INTEGER;
BEGIN
  IF score_type = 'Static' OR max_points <= min_points OR decay <= 0 THEN
    RETURN max_points;
  END IF;

  solves := (CASE WHEN solves > 0 THEN POWER(solves-1, 2) ELSE 0 END)::NUMERIC;
  points := CAST((max_points + (min_points - max_points)::NUMERIC / POWER(decay::NUMERIC, 2) * solves) AS INTEGER);

  RETURN GREATEST(min_points, points);
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION fn_compute_chall_points_simple(score_type score_type, max_points INTEGER, solves INTEGER)
RETURNS INTEGER AS $$
DECLARE
  min_points INTEGER;
  decay INTEGER;
BEGIN
  min_points = CAST((SELECT value FROM configs WHERE key = 'chall-min-points') AS INTEGER);
  decay = CAST((SELECT value FROM configs WHERE key = 'chall-points-decay') AS INTEGER);
  RETURN fn_compute_chall_points(score_type, min_points, max_points, decay, solves);
END;
$$ LANGUAGE plpgsql;