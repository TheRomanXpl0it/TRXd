-- tr_team_instance_limit

CREATE OR REPLACE FUNCTION fn_team_instance_limit()
RETURNS TRIGGER AS $$
DECLARE
  max_instances INTEGER;
  instance_count INTEGER;
BEGIN
  PERFORM 1
    FROM teams
    WHERE id = NEW.team_id
    FOR UPDATE;

  max_instances := (SELECT value from configs WHERE key = 'max-instances')::INTEGER;

  IF max_instances < 0 THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO instance_count
    FROM instances
    WHERE team_id = NEW.team_id;

  IF instance_count >= max_instances THEN
    RAISE EXCEPTION 'Team has reached the maximum number of instances'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_team_instance_limit
BEFORE INSERT ON instances
FOR EACH ROW
EXECUTE FUNCTION fn_team_instance_limit();
