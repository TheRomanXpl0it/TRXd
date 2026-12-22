CREATE OR REPLACE FUNCTION submit(
  chall_id INTEGER,
  team_id INTEGER,
  user_id INTEGER,
  status submission_status,
  flag TEXT
)
RETURNS BOOLEAN VOLATILE AS $$
DECLARE
  sub_id INTEGER;
BEGIN
  PERFORM 1
    FROM challenges
    WHERE id = chall_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Challenge % not found', chall_id;
  END IF;

  INSERT INTO submissions (chall_id, team_id, user_id, status, flag)
    VALUES (chall_id, team_id, user_id, status, flag)
    RETURNING id INTO sub_id;

  RETURN (SELECT EXISTS (SELECT 1 FROM v_first_bloods fb WHERE fb.submission_id = sub_id));
END;
$$ LANGUAGE plpgsql;

