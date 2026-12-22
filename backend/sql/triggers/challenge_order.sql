-- tr_lock_challenge_order

CREATE OR REPLACE FUNCTION fn_lock_challenge_order()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(40001);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_lock_challenge_order
BEFORE UPDATE OR DELETE ON challenges
FOR EACH STATEMENT
EXECUTE FUNCTION fn_lock_challenge_order();


-- tr_sort_order_create_challenge

CREATE OR REPLACE FUNCTION fn_sort_order_create_challenge()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(40001);
  NEW.sort_order = (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM challenges);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_sort_order_create_challenge
BEFORE INSERT ON challenges
FOR EACH ROW
EXECUTE FUNCTION fn_sort_order_create_challenge();


-- tr_sort_order_delete_challenge

CREATE OR REPLACE FUNCTION fn_sort_order_delete_challenge()
RETURNS TRIGGER AS $$
BEGIN
  WITH ranked AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
          ORDER BY sort_order, id
        )::INTEGER AS new_order
      FROM challenges
  )
  UPDATE challenges c
    SET sort_order = r.new_order
    FROM ranked r
    WHERE c.id = r.id
      AND c.sort_order IS DISTINCT FROM r.new_order;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_sort_order_delete_challenge
AFTER DELETE ON challenges
FOR EACH STATEMENT
EXECUTE FUNCTION fn_sort_order_delete_challenge();


-- tr_sort_order_update_challenge_category

CREATE OR REPLACE FUNCTION fn_sort_order_update_challenge_category()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM old_rows o
      JOIN new_rows n USING (id)
      WHERE o.category IS DISTINCT FROM n.category
  ) THEN
    RETURN NULL;
  END IF;

  WITH
    moved AS MATERIALIZED (
      SELECT
        n.id,
        o.sort_order AS old_sort_order
      FROM old_rows o
      JOIN new_rows n USING (id)
      WHERE o.category IS DISTINCT FROM n.category
    ),
    ranked AS (
      SELECT
        c.id,
        ROW_NUMBER() OVER (
          ORDER BY
            (m.id IS NOT NULL),
            CASE
              WHEN m.id IS NOT NULL THEN m.old_sort_order
              ELSE c.sort_order
            END,
            c.id
        )::INTEGER AS new_order
      FROM challenges c
      LEFT JOIN moved m ON m.id = c.id
  )
  UPDATE challenges c
    SET sort_order = r.new_order
    FROM ranked r
    WHERE c.id = r.id
      AND c.sort_order IS DISTINCT FROM r.new_order;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_sort_order_update_challenge_category
AFTER UPDATE ON challenges
REFERENCING
    OLD TABLE AS old_rows
    NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION fn_sort_order_update_challenge_category();
