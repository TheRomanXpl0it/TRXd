-- update_challenge_sort_order

CREATE OR REPLACE FUNCTION update_challenge_sort_order(chall_id INTEGER, new_order INTEGER)
RETURNS VOID AS $$
DECLARE
  old_order INTEGER;
  max_order INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(40001);

  SELECT sort_order INTO old_order
    FROM challenges
    WHERE id = chall_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Challenge % not found', chall_id;
  END IF;

  SELECT MAX(sort_order) INTO max_order FROM challenges;
  new_order := GREATEST(1, LEAST(new_order, max_order));

  IF old_order = new_order THEN
    RETURN;
  END IF;

  UPDATE challenges
    SET sort_order = CASE
      WHEN id = chall_id THEN new_order
      WHEN new_order < old_order THEN sort_order + 1
      ELSE sort_order - 1
    END
    WHERE sort_order BETWEEN
      LEAST(old_order, new_order)
      AND GREATEST(old_order, new_order);

END;
$$ LANGUAGE plpgsql;
