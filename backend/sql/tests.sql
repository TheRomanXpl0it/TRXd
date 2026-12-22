CREATE OR REPLACE FUNCTION assert(compare_result BOOLEAN, msg TEXT DEFAULT NULL)
RETURNS VOID AS $$
BEGIN
  IF compare_result IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Assertion failed%Got: %',
      CASE WHEN msg IS NOT NULL THEN E':\n' || msg || E':\n' ELSE E'\n' END,
      compare_result;
  END IF;
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION delete_all()
RETURNS VOID AS $$
BEGIN
  DELETE FROM submissions;
  DELETE FROM instances;
  DELETE FROM flags;
  DELETE FROM attachments;
  DELETE FROM challenges;
  DELETE FROM categories;
  DELETE FROM users;
  DELETE FROM teams;
  DELETE FROM configs;
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION insert_benchmark_data(
  num_categories INTEGER DEFAULT 100,
  num_challenges INTEGER DEFAULT 10000,
  num_teams      INTEGER DEFAULT 10000,
  num_users      INTEGER DEFAULT 50000,
  num_solves     INTEGER DEFAULT 50000
)
RETURNS VOID AS $$
DECLARE
  chall_ids BIGINT[];
  team_ids  BIGINT[];
  user_ids  BIGINT[];
BEGIN
  INSERT INTO categories (name)
  SELECT 'cat-' || i
  FROM GENERATE_SERIES(1, num_categories) AS s(i);

  WITH inserted_challs AS (
    INSERT INTO challenges (name, category, max_points, score_type, hidden)
    SELECT
      'chall-' || i,
      'cat-' || (1 + ((i - 1) % num_categories)),
      (ARRAY[100, 200, 300, 400, 500])[1 + (i % 5)],
      (CASE WHEN i % 2 = 0 THEN 'Dynamic' ELSE 'Static' END)::score_type,
      FALSE
    FROM GENERATE_SERIES(1, num_challenges) AS s(i)
    RETURNING id
  )
  SELECT ARRAY_AGG(id) INTO chall_ids FROM inserted_challs;

  WITH inserted_teams AS (
    INSERT INTO teams (name, password_hash, password_salt)
    SELECT
      'team-' || i,
      '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', 
      '1a5e93869fa3c2ee04139db8834f8808'
    FROM GENERATE_SERIES(1, num_teams) AS s(i)
    RETURNING id
  )
  SELECT ARRAY_AGG(id) INTO team_ids FROM inserted_teams;
  
  WITH inserted_users AS (
    INSERT INTO users (name, email, password_hash, password_salt, team_id)
    SELECT
      'user-' || i,
      'user-' || i || '@temp.com',
      '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', 
      '1a5e93869fa3c2ee04139db8834f8808',
      team_ids[1 + ((i - 1) % num_teams)]
    FROM GENERATE_SERIES(1, num_users) AS s(i)
    RETURNING id
  )
  SELECT ARRAY_AGG(id) INTO user_ids FROM inserted_users;
  
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag)
  SELECT
    chall_ids[1 + FLOOR(RANDOM() * num_challenges)::INT],
    team_ids[1 + ((u_idx - 1) % num_teams)],
    user_ids[u_idx],
    'Correct',
    'flag'
  FROM (
    SELECT 1 + FLOOR(RANDOM() * num_users)::INT AS u_idx
    FROM GENERATE_SERIES(1, num_solves)
  ) AS rand_picks
  ON CONFLICT (team_id, chall_id) WHERE status = 'Correct'
  DO NOTHING;
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION insert_mock_configs()
RETURNS VOID AS $$
BEGIN
  INSERT INTO configs (key, type, value, name, sort_order) VALUES ('chall-min-points', 'int', '100', 'Minimum Points', 1);
  INSERT INTO configs (key, type, value, name, sort_order) VALUES ('chall-points-decay', 'int', '5', 'Points Decay', 2);
  INSERT INTO configs (key, type, value, name, sort_order) VALUES ('max-instances', 'int', '2', 'Max Instances', 3);
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION insert_mock_data()
RETURNS VOID AS $$
BEGIN
  /*
  categories:
    cat-1: chall-1, chall-3, chall-4
    cat-2: chall-2, chall-5
  teams:
    A: a (player), b (player), e (admin)
    B: c (player)
    C: f (author)
    no-team: d (player)
  */
  INSERT INTO categories (name) VALUES ('cat-1');
  INSERT INTO categories (name) VALUES ('cat-2');
  INSERT INTO challenges (name, category, description, authors, tags, author_tags, max_points, host, port, hidden) VALUES ('chall-1', 'cat-1', 'TEST chall-1 DESC', ARRAY['author1', 'author2'], ARRAY['tag-1', 'test-tag'], ARRAY['author-tag-1'], 500, 'ctf.theromanxpl0.it', 1234, false);
  INSERT INTO challenges (name, category, description, authors, tags, author_tags, max_points, hidden) VALUES ('chall-2', 'cat-2', 'TEST chall-2 DESC', ARRAY['author1', 'author2', 'author3'], ARRAY['tag-2'], ARRAY['author-tag-2'], 500, false);
  INSERT INTO challenges (name, category, description, authors, tags, author_tags, instance_type, max_points, host, port, conn_type, hidden) VALUES ('chall-3', 'cat-1', 'TEST chall-3 DESC', ARRAY['author1'], ARRAY['tag-3'], ARRAY['author-tag-3'], 'Container', 500, 'chall-3.test.com', 1337, 'HTTP', false);
  INSERT INTO challenges (name, category, description, authors, tags, author_tags, instance_type, max_points, conn_type, hidden) VALUES ('chall-4', 'cat-1', 'TEST chall-4 DESC', ARRAY['author2'], ARRAY['tag-4'], ARRAY['author-tag-4'], 'Compose', 500, 'HTTP', false);
  INSERT INTO challenges (name, category, description, authors, tags, author_tags, max_points, score_type) VALUES ('chall-5', 'cat-2', 'TEST chall-5 DESC', ARRAY['author3'], ARRAY['tag-5'], ARRAY['author-tag-5'], 500, 'Static');
  UPDATE challenges SET image='echo-server:latest', renewable=TRUE, hash_domain=TRUE WHERE name='chall-3';
  UPDATE challenges SET compose='
services:
  chall:
    image: echo-server:latest
    container_name: ${CONTAINER_NAME}
    ports:
      - "${INSTANCE_PORT}:1337"
    environment:
      - ECHO_MESSAGE=Hello from app
      - INSTANCE_PORT=${INSTANCE_PORT}
      - INSTANCE_DOMAIN=${INSTANCE_DOMAIN}
    ', hash_domain=TRUE WHERE name='chall-4';
  INSERT INTO flags (flag, chall_id) VALUES ('flag{test-1}', (SELECT id FROM challenges WHERE name='chall-1'));
  INSERT INTO flags (flag, chall_id, regex) VALUES ('flag\{test-[a-z]{2}\}', (SELECT id FROM challenges WHERE name='chall-1'), true);
  INSERT INTO flags (flag, chall_id) VALUES ('flag{test-2}', (SELECT id FROM challenges WHERE name='chall-2'));
  INSERT INTO flags (flag, chall_id) VALUES ('flag{test-3}', (SELECT id FROM challenges WHERE name='chall-3'));
  INSERT INTO flags (flag, chall_id) VALUES ('flag{test-4}', (SELECT id FROM challenges WHERE name='chall-4'));
  INSERT INTO flags (flag, chall_id) VALUES ('flag{test-5}', (SELECT id FROM challenges WHERE name='chall-5'));
  -- password:'testpass' 
  INSERT INTO teams (name, password_hash, password_salt) VALUES ('A', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808');
  INSERT INTO teams (name, password_hash, password_salt) VALUES ('B', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808');
  INSERT INTO teams (name, password_hash, password_salt) VALUES ('C', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808');
  INSERT INTO users (name, email, password_hash, password_salt, role, team_id) VALUES ('a', 'a@a.a', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808', 'Player', (SELECT id FROM teams WHERE name='A'));
  INSERT INTO users (name, email, password_hash, password_salt, role, team_id) VALUES ('b', 'b@b.b', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808', 'Player', (SELECT id FROM teams WHERE name='A'));
  INSERT INTO users (name, email, password_hash, password_salt, role, team_id) VALUES ('c', 'c@c.c', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808', 'Player', (SELECT id FROM teams WHERE name='B'));
  INSERT INTO users (name, email, password_hash, password_salt, role) VALUES ('d', 'd@d.d', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808', 'Player');
  INSERT INTO users (name, email, password_hash, password_salt, role, team_id) VALUES ('e', 'admin@email.com', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808', 'Admin', (SELECT id FROM teams WHERE name='A'));
  INSERT INTO users (name, email, password_hash, password_salt, role, team_id) VALUES ('f', 'f@f.f', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808', 'Author', (SELECT id FROM teams WHERE name='C'));
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION insert_mock_submissions()
RETURNS VOID AS $$
BEGIN
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-1'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Wrong', 'flag{1}');
  PERFORM pg_sleep(0.1);
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-1'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag{2}');
  PERFORM pg_sleep(0.1);
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-3'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag{3}');
  PERFORM pg_sleep(0.1);
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-4'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag{4}');
  PERFORM pg_sleep(0.1);
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-4'),
    (SELECT team_id FROM users WHERE name='c'),
    (SELECT id FROM users WHERE name='c'),
    'Correct', 'flag{5}');
  PERFORM pg_sleep(0.1);
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-2'),
    (SELECT team_id FROM users WHERE name='c'),
    (SELECT id FROM users WHERE name='c'),
    'Correct', 'flag{6}');
  PERFORM pg_sleep(0.1);
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-5'),
    (SELECT team_id FROM users WHERE name='f'),
    (SELECT id FROM users WHERE name='f'),
    'Correct', 'flag{7}');
END;
$$ LANGUAGE plpgsql;


CREATE OR REPLACE FUNCTION tests()
RETURNS VOID AS $$
DECLARE
  tmp INTEGER;
BEGIN
  PERFORM delete_all();
  PERFORM insert_mock_configs();
  PERFORM insert_mock_data();

  -- insert a wrong submission from 'a' to 'chal-1'
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-1'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Wrong', 'flag');
  PERFORM assert(COUNT(b)=0, 'wrong_submission_no_badges') FROM v_badges b;
  PERFORM assert(COUNT(s)=1, 'wrong_submission_recorded') FROM submissions s WHERE s.status='Wrong';
  PERFORM assert(c.solves=0, 'wrong_submission_no_solves') FROM v_challenges c WHERE c.name='chall-1';
  PERFORM assert(c.points=c.max_points, 'wrong_submission_points_unchanged') FROM v_challenges c WHERE c.name='chall-1';

  -- insert a valid submission from 'a' to 'chal-1'
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-1'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag');
  PERFORM assert(COUNT(b.badges)=0, 'correct_submission_no_badges_yet') FROM v_badges b;
  PERFORM assert(COUNT(s)=1, 'correct_submission_recorded') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'correct_submission_solves_increment') FROM v_challenges c WHERE c.name='chall-1';
  PERFORM assert(c.points=c.max_points, 'correct_submission_points_full') FROM v_challenges c WHERE c.name='chall-1';

  -- insert a repeated submission from 'a' to 'chal-1'
  BEGIN
    INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
      (SELECT id FROM challenges WHERE name='chall-1'),
      (SELECT team_id FROM users WHERE name='a'),
      (SELECT id FROM users WHERE name='a'),
      'Correct', 'flag');
  EXCEPTION
    WHEN unique_violation THEN NULL;
  END;
  PERFORM assert(COUNT(b.badges)=0, 'repeated_submission_no_badges') FROM v_badges b;
  PERFORM assert(COUNT(s)=1, 'repeated_submission_recorded') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'repeated_submission_same_solves') FROM v_challenges c WHERE c.name='chall-1';
  PERFORM assert(c.points=c.max_points, 'repeated_submission_points_unchanged') FROM v_challenges c WHERE c.name='chall-1';

  -- insert a valid submission from 'a' to 'chal-3'
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-3'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag');
  PERFORM assert(COUNT(b.badges)=0, 'second_correct_no_badges') FROM v_badges b;
  PERFORM assert(COUNT(s)=2, 'total_correct_submissions_2') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'chall3_first_solve') FROM v_challenges c WHERE c.name='chall-3';
  PERFORM assert(c.points=c.max_points, 'chall3_points_full') FROM v_challenges c WHERE c.name='chall-3';

  -- insert a valid submission from 'a' to 'chal-4' (should give also a badge)
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-4'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag');
  PERFORM assert(SUM(CARDINALITY(b.badges))=1, 'third_correct_awards_badge') FROM v_badges b;
  PERFORM assert(COUNT(s)=3, 'total_correct_submissions_3') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'chall4_first_solve') FROM v_challenges c WHERE c.name='chall-4';
  PERFORM assert(c.points=c.max_points, 'chall4_points_full') FROM v_challenges c WHERE c.name='chall-4';

  -- insert a valid submission from 'b' to 'chal-3' but it's already solved by 'a' (its teammate)
  BEGIN
    INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
      (SELECT id FROM challenges WHERE name='chall-3'),
      (SELECT team_id FROM users WHERE name='b'),
      (SELECT id FROM users WHERE name='b'),
      'Correct', 'flag');
  EXCEPTION
    WHEN unique_violation THEN NULL;
  END;
  PERFORM assert(SUM(CARDINALITY(b.badges))=1, 'teammate_repeated_no_badges') FROM v_badges b;
  PERFORM assert(COUNT(s)=3, 'repeated_total_3') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'chall3_solves_still_1') FROM v_challenges c WHERE c.name='chall-3';
  PERFORM assert(c.points=c.max_points, 'chall3_points_unchanged') FROM v_challenges c WHERE c.name='chall-3';

  -- insert a valid submission from 'c' to 'chal-4'
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-4'),
    (SELECT team_id FROM users WHERE name='c'),
    (SELECT id FROM users WHERE name='c'),
    'Correct', 'flag');
  PERFORM assert(SUM(CARDINALITY(b.badges))=1, 'chall4_second_solve_no_badge') FROM v_badges b;
  PERFORM assert(COUNT(s)=4, 'total_correct_submissions_4') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=2, 'chall4_solves_increment') FROM v_challenges c WHERE c.name='chall-4';
  PERFORM assert(c.points<c.max_points, 'chall4_points_decrease') FROM v_challenges c WHERE c.name='chall-4';

  -- insert a valid submission from 'c' to 'chal-2' (should give another badge)
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-2'),
    (SELECT team_id FROM users WHERE name='c'),
    (SELECT id FROM users WHERE name='c'),
    'Correct', 'flag');
  PERFORM assert(SUM(CARDINALITY(b.badges))=2, 'chall2_correct_badge_awarded') FROM v_badges b;
  PERFORM assert(COUNT(s)=5, 'total_correct_submissions_5') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'chall2_first_solve') FROM v_challenges c WHERE c.name='chall-2';
  PERFORM assert(c.points=c.max_points, 'chall2_points_full') FROM v_challenges c WHERE c.name='chall-2';

  -- insert a valid submission from 'f' to 'chal-3' but it's not a normal player so it doesn't add up
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-3'),
    (SELECT team_id FROM users WHERE name='f'),
    (SELECT id FROM users WHERE name='f'),
    'Correct', 'flag');
  PERFORM assert(SUM(CARDINALITY(b.badges))=2, 'non_player_submission_no_badges') FROM v_badges b;
  PERFORM assert(COUNT(s)=6, 'total_correct_submissions_6') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'chall3_solves_still_1_nonplayer') FROM v_challenges c WHERE c.name='chall-3';

  -- deletes all correct submissions from 'a' to 'chall-1' (should also remove the badge)
  DELETE FROM submissions WHERE user_id=(SELECT id FROM users WHERE name='a')
    AND chall_id=(SELECT id FROM challenges WHERE name='chall-1')
    AND status='Correct';
  PERFORM assert(SUM(CARDINALITY(b.badges))=1, 'delete_correct_removes_badge') FROM v_badges b;
  PERFORM assert(COUNT(s)=5, 'total_correct_submissions_5_after_delete') FROM submissions s WHERE s.status='Correct';

  -- insert a valid submission from 'a' to 'chal-1' (should give back the badge)
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-1'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag');
  PERFORM assert(SUM(CARDINALITY(b.badges))=2, 'correct_submission_restores_badge') FROM v_badges b;
  PERFORM assert(COUNT(s)=6, 'total_correct_submissions_6') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=1, 'chall1_solves_after_restore') FROM v_challenges c WHERE c.name='chall-1';

  -- insert a valid submission from 'c' to 'chal-1' (should not give a badge with 2 solves of 3)
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-1'),
    (SELECT team_id FROM users WHERE name='c'),
    (SELECT id FROM users WHERE name='c'),
    'Correct', 'flag');
  PERFORM assert(SUM(CARDINALITY(b.badges))=2, 'chall1_second_solve_no_badge') FROM v_badges b;
  PERFORM assert(COUNT(s)=7, 'total_correct_submissions_7') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(c.solves=2, 'chall1_solves_increment_to_2') FROM v_challenges c WHERE c.name='chall-1';

  -- insert an invalid submission, 'f' is not from the team 'A', should violate the unique constraint
  BEGIN
    INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
      (SELECT id FROM challenges WHERE name='chall-1'),
      (SELECT id FROM teams WHERE name='A'),
      (SELECT id FROM users WHERE name='f'),
      'Correct', 'flag');
  EXCEPTION
    WHEN unique_violation THEN NULL;
  END;

  -- create a temp user & team, then solve a chall, and delete the team, this should work and remove the submission
  INSERT INTO teams (name, password_hash, password_salt) VALUES ('temp', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808');
  INSERT INTO users (name, email, password_hash, password_salt, role, team_id) VALUES ('temp-user', 'temp@temp.temp', '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808', 'Player', (SELECT id FROM teams WHERE name='temp'));
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
      (SELECT id FROM challenges WHERE name='chall-1'),
      (SELECT team_id FROM users WHERE name='temp-user'),
      (SELECT id FROM users WHERE name='temp-user'),
      'Correct', 'flag');
  DELETE FROM teams WHERE name='temp';
  PERFORM assert(SUM(CARDINALITY(b.badges))=2, 'submission_cascade_delete_no_badge_changes') FROM v_badges b;
  PERFORM assert(COUNT(s)=7, 'submission_cascade_delete_no_solve_changes') FROM submissions s WHERE s.status='Correct';
  DELETE FROM users WHERE name='temp-user';

  -- check that the scores are the same
  SELECT score INTO tmp FROM v_teams WHERE name='A';
  PERFORM assert(score=tmp, 'teams_scores_equal') FROM v_teams WHERE name='B';

  -- after recomputing the scores, they should be lower
  UPDATE configs SET value='3' WHERE key='chall-points-decay';
  PERFORM assert(score<tmp, 'decay_lower_scores') FROM v_teams WHERE name='B';

  -- after recomputing the scores, they should be greater
  UPDATE configs SET value='7' WHERE key='chall-points-decay';
  PERFORM assert(score>tmp, 'decay_higher_scores') FROM v_teams WHERE name='B';

  -- after recomputing the scores, they should be all the same as 500
  UPDATE configs SET value='500' WHERE key='chall-min-points';
  PERFORM assert(COUNT(c)=5, 'all_challs_min_points_500') FROM v_challenges c WHERE points=500;

  -- after changing the score to 1000, there should be no challenge left at 500 after recomputing the scores
  UPDATE challenges SET max_points=1000;
  PERFORM assert(COUNT(c)=0, 'no_challs_left_at_500') FROM v_challenges c WHERE points=500;

  -- deletes 'chall-3' (should now give the badge to team 'B' that hadn't solved only that)
  DELETE FROM challenges c WHERE c.name='chall-3';
  PERFORM assert(SUM(CARDINALITY(b.badges))=3, 'delete_chall3_awards_badge_B') FROM v_badges b;
  PERFORM assert(COUNT(s)=5, 'correct_submissions_drop_after_delete') FROM submissions s WHERE s.status='Correct';

  -- inserts back 'chall-3' as hidden (nothing should change)
  INSERT INTO challenges (name, category, description, instance_type, max_points, score_type)
    VALUES ('chall-3', 'cat-1', 'TEST', 'Container', 1000, 'Dynamic');
  PERFORM assert(SUM(CARDINALITY(b.badges))=3, 'reinstated_hidden_chall_no_changes') FROM v_badges b;

  -- makes 'chall-3' visible again, now should remove the badges (previous solves were deleted on the DELETE as cascade)
  UPDATE challenges SET hidden=false WHERE name='chall-3';
  PERFORM assert(SUM(CARDINALITY(b.badges))=1, 'chall3_visible_badges_removed') FROM v_badges b;

  -- inserts again new valid submissions, should give badges and lower the challenge points
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-3'),
    (SELECT team_id FROM users WHERE name='a'),
    (SELECT id FROM users WHERE name='a'),
    'Correct', 'flag');
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-3'),
    (SELECT team_id FROM users WHERE name='c'),
    (SELECT id FROM users WHERE name='c'),
    'Correct', 'flag');
  PERFORM assert(SUM(CARDINALITY(b.badges))=3, 'new_solves_restore_badges') FROM v_badges b;
  PERFORM assert(COUNT(s)=7, 'total_correct_submissions_7_again') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(points!=max_points, 'chall3_dynamic_points_decrease') FROM v_challenges WHERE name='chall-3';

  -- changes 'chall-3' scoring type as static, so the points should reset
  UPDATE challenges SET score_type='Static' WHERE name='chall-3';
  PERFORM assert(points=max_points, 'chall3_static_points_full_reset') FROM v_challenges WHERE name='chall-3';

  -- changes 'chall-3' max_points so the points should change as them
  UPDATE challenges SET max_points=500 WHERE name='chall-3';
  PERFORM assert(points=max_points, 'chall3_maxpoints_update_reflects') FROM v_challenges WHERE name='chall-3';

  -- changes 'chall-3' score type back to dynamic and recomputes the score
  UPDATE configs SET value='50' WHERE key='chall-min-points';
  UPDATE challenges SET score_type='Dynamic' WHERE name='chall-3';
  PERFORM assert(points!=max_points, 'chall3_dynamic_recompute_changes_points') FROM v_challenges WHERE name='chall-3';

  -- removes the user 'c', so all his submissions should be deleted and also badges and team points removed
  DELETE FROM users WHERE name='c';
  PERFORM assert(SUM(CARDINALITY(b.badges))=1, 'delete_user_removes_badges') FROM v_badges b;
  PERFORM assert(COUNT(s)=3, 'delete_user_removes_submissions') FROM submissions s WHERE s.status='Correct';
  PERFORM assert(score=0, 'teamB_score_zero_after_user_delete') FROM v_teams WHERE name='B';

  -- checks for the first bloods does not change on already blooded challs
  PERFORM assert(count(fb)=3, 'first_blood_count_initial') FROM v_first_bloods fb;
  INSERT INTO users (name, email, password_hash, password_salt, role, team_id) VALUES ('c', 'c@c.c',
    '41d65efe433e60755bef957e56ed6466b24c44a86b8ec595df4c9cdfa9c3aca9', '1a5e93869fa3c2ee04139db8834f8808',
    'Player', (SELECT id FROM teams WHERE name='B'));
  INSERT INTO submissions (chall_id, team_id, user_id, status, flag) VALUES (
    (SELECT id FROM challenges WHERE name='chall-1'),
    (SELECT team_id FROM users WHERE name='c'),
    (SELECT id FROM users WHERE name='c'),
    'Correct', 'flag');
  PERFORM assert(count(fb)=3, 'first_blood_not_changed_by_new_user') FROM v_first_bloods fb;
  
  -- checks that the first blood is transferred on delete of the first blood submission
  PERFORM assert(count(fb)=0, 'new_user_has_no_first_blood') FROM v_first_bloods fb WHERE fb.user_id=(SELECT id FROM users WHERE name='c');
  DELETE FROM submissions s WHERE s.id=(SELECT fb.submission_id FROM v_first_bloods fb WHERE fb.chall_id=(SELECT id FROM challenges WHERE name='chall-1'));
  PERFORM assert(count(fb)=3, 'first_blood_transferred_after_delete') FROM v_first_bloods fb;
  PERFORM assert(count(fb)=1, 'new_user_first_blood_count') FROM v_first_bloods fb WHERE fb.user_id=(SELECT id FROM users WHERE name='c');

  -- changes user 'a' role to non-player so the solves should be subtracted and points removed
  PERFORM assert(score>0, 'role_change_team_A_has_score') FROM v_teams WHERE name='A';
  PERFORM assert(solves=1, 'role_change_chall-3_has_one_solve') FROM v_challenges WHERE name='chall-3';
  PERFORM assert(solves=1, 'role_change_chall-4_has_one_solve') FROM v_challenges WHERE name='chall-4';
  PERFORM assert(solves=1, 'role_change_chall-1_has_one_solve') FROM v_challenges WHERE name='chall-1';
  UPDATE users SET role='Author' WHERE id=(SELECT id FROM users WHERE name='a');
  PERFORM assert(score=0, 'role_change_team_A_has_no_score') FROM v_teams WHERE name='A';
  PERFORM assert(solves=0, 'role_change_chall-3_has_no_solves') FROM v_challenges WHERE name='chall-3';
  PERFORM assert(solves=0, 'role_change_chall-4_has_no_solves') FROM v_challenges WHERE name='chall-4';
  PERFORM assert(solves=1, 'role_change_chall-1_has_one_solve') FROM v_challenges WHERE name='chall-1';

  -- if user 'a' goes from a non-player role to another non-player role, nothing should change
  UPDATE users SET role='Admin' WHERE id=(SELECT id FROM users WHERE name='a');
  PERFORM assert(score=0, 'role_change_team_A_has_no_score') FROM v_teams WHERE name='A';
  PERFORM assert(solves=0, 'role_change_chall-3_has_no_solves') FROM v_challenges WHERE name='chall-3';
  PERFORM assert(solves=0, 'role_change_chall-4_has_no_solves') FROM v_challenges WHERE name='chall-4';
  PERFORM assert(solves=1, 'role_change_chall-1_has_one_solve') FROM v_challenges WHERE name='chall-1';

  -- changes user 'a' role back to player, so the solves should be added back and points restored
  UPDATE users SET role='Player' WHERE id=(SELECT id FROM users WHERE name='a');
  PERFORM assert(score>0, 'role_change_team_A_has_score') FROM v_teams WHERE name='A';
  PERFORM assert(solves=1, 'role_change_chall-3_has_one_solve') FROM v_challenges WHERE name='chall-3';
  PERFORM assert(solves=1, 'role_change_chall-4_has_one_solve') FROM v_challenges WHERE name='chall-4';
  PERFORM assert(solves=1, 'role_change_chall-1_has_one_solve') FROM v_challenges WHERE name='chall-1';
  
  -- check sort_order for all challs
  PERFORM assert(sort_order=1, 'cat_1_sort_order_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=2, 'cat_2_sort_order_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=5, 'cat_1_sort_order_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=3, 'cat_1_sort_order_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=4, 'cat_2_sort_order_chall_5') FROM challenges WHERE name='chall-5';

  -- should append the challenge (the sort order should be the last)
  INSERT INTO challenges (name, category, max_points) VALUES ('test-chall', 'cat-1', 500);
  PERFORM assert(sort_order=6, 'sort_order_insert_new_chall') FROM challenges WHERE name='test-chall';

  -- move chall-3 to the other category so test-chall drops 1 postition and the moved is last
  UPDATE challenges SET category='cat-2' WHERE name='chall-3';
  PERFORM assert(sort_order=6, 'sort_order_change_category_chall_3_is_last') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=5, 'sort_order_drop_1_position_test_chall') FROM challenges WHERE name='test-chall';
  
  -- move back chall-3, so now is after test-chall
  UPDATE challenges SET category='cat-1' WHERE name='chall-3';
  PERFORM assert(sort_order=6, 'sort_order_move_back_chall_3') FROM challenges WHERE name='chall-3';

  -- update test-chall category to itself, so it should not change the sort order
  UPDATE challenges SET category='cat-1' WHERE name='test-chall';
  PERFORM assert(sort_order=5, 'sort_order_move_test_chall_same_category') FROM challenges WHERE name='test-chall';
  PERFORM assert(sort_order=6, 'sort_order_move_test_chall_same_category_chall_3') FROM challenges WHERE name='chall-3';

  -- delete test-chall, so chall-3 should drop off one position
  DELETE FROM challenges WHERE name='test-chall';
  PERFORM assert(sort_order=5, 'sort_order_delete_new_chall') FROM challenges WHERE name='chall-3';

  -- move chall-3 below everything, it should be the first then
  PERFORM update_challenge_sort_order((SELECT id FROM challenges WHERE name='chall-3'), 0);
  PERFORM assert(sort_order=2, 'sort_order_move_chall_3_too_low_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=3, 'sort_order_move_chall_3_too_low_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=1, 'sort_order_move_chall_3_too_low_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=4, 'sort_order_move_chall_3_too_low_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=5, 'sort_order_move_chall_3_too_low_chall_5') FROM challenges WHERE name='chall-5';

  -- move chall-3 over everything, it should be the last then
  PERFORM update_challenge_sort_order((SELECT id FROM challenges WHERE name='chall-3'), 1000);
  PERFORM assert(sort_order=1, 'sort_order_move_chall_3_too_high_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=2, 'sort_order_move_chall_3_too_high_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=5, 'sort_order_move_chall_3_too_high_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=3, 'sort_order_move_chall_3_too_high_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=4, 'sort_order_move_chall_3_too_high_chall_5') FROM challenges WHERE name='chall-5';

  -- move chall-3 below chall-2, it should be in the before it but after chall-1
  PERFORM update_challenge_sort_order((SELECT id FROM challenges WHERE name='chall-3'), 2);
  PERFORM assert(sort_order=1, 'sort_order_move_chall_3_down_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=3, 'sort_order_move_chall_3_down_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=2, 'sort_order_move_chall_3_down_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=4, 'sort_order_move_chall_3_down_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=5, 'sort_order_move_chall_3_down_chall_5') FROM challenges WHERE name='chall-5';

  -- move chall-3 in the same place, it should be unchanged
  PERFORM update_challenge_sort_order((SELECT id FROM challenges WHERE name='chall-3'), 2);
  PERFORM assert(sort_order=1, 'sort_order_move_chall_3_same_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=3, 'sort_order_move_chall_3_same_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=2, 'sort_order_move_chall_3_same_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=4, 'sort_order_move_chall_3_same_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=5, 'sort_order_move_chall_3_same_chall_5') FROM challenges WHERE name='chall-5';

  -- move chall-3 over chall-2, they shoud swap
  PERFORM update_challenge_sort_order((SELECT id FROM challenges WHERE name='chall-3'), 3);
  PERFORM assert(sort_order=1, 'sort_order_move_chall_3_up_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=2, 'sort_order_move_chall_3_up_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=3, 'sort_order_move_chall_3_up_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=4, 'sort_order_move_chall_3_up_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=5, 'sort_order_move_chall_3_up_chall_5') FROM challenges WHERE name='chall-5';

  -- change category should put the challs of cat-1 at the end
  INSERT INTO categories (name) VALUES ('cat-test');
  PERFORM assert(category='cat-1', 'pre_category_rename_remains_uncahnged') FROM challenges WHERE name='chall-1';
  UPDATE challenges SET category='cat-test' WHERE category='cat-1';
  PERFORM assert(category='cat-test', 'category_rename_change') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=3, 'sort_order_rename_category_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=1, 'sort_order_rename_category_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=4, 'sort_order_rename_category_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=5, 'sort_order_rename_category_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=2, 'sort_order_rename_category_chall_5') FROM challenges WHERE name='chall-5';

  -- change back category not change nothing
  UPDATE challenges SET category='cat-1' WHERE category='cat-test';
  DELETE FROM categories WHERE name='cat-test';
  PERFORM assert(category='cat-1', 'category_rename_back') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=3, 'sort_order_rename_category_back_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=1, 'sort_order_rename_category_back_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=4, 'sort_order_rename_category_back_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=5, 'sort_order_rename_category_back_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=2, 'sort_order_rename_category_back_chall_5') FROM challenges WHERE name='chall-5';

  -- insert 2 new challs in the middle
  INSERT INTO challenges (name, category, max_points) VALUES ('chall-6', 'cat-2', 500);
  INSERT INTO challenges (name, category, max_points) VALUES ('chall-7', 'cat-2', 500);
  PERFORM update_challenge_sort_order((SELECT id FROM challenges WHERE name='chall-6'), 2);
  PERFORM update_challenge_sort_order((SELECT id FROM challenges WHERE name='chall-7'), 3);
  PERFORM assert(sort_order=5, 'sort_order_insert_2_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=1, 'sort_order_insert_2_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=6, 'sort_order_insert_2_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=7, 'sort_order_insert_2_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=4, 'sort_order_insert_2_chall_5') FROM challenges WHERE name='chall-5';
  PERFORM assert(sort_order=2, 'sort_order_insert_2_chall_6') FROM challenges WHERE name='chall-6';
  PERFORM assert(sort_order=3, 'sort_order_insert_2_chall_7') FROM challenges WHERE name='chall-7';

  -- batch delete the 2 new challs
  DELETE FROM challenges WHERE name IN ('chall-6', 'chall-7');
  PERFORM assert(sort_order=3, 'sort_order_delete_2_chall_1') FROM challenges WHERE name='chall-1';
  PERFORM assert(sort_order=1, 'sort_order_delete_2_chall_2') FROM challenges WHERE name='chall-2';
  PERFORM assert(sort_order=4, 'sort_order_delete_2_chall_3') FROM challenges WHERE name='chall-3';
  PERFORM assert(sort_order=5, 'sort_order_delete_2_chall_4') FROM challenges WHERE name='chall-4';
  PERFORM assert(sort_order=2, 'sort_order_delete_2_chall_5') FROM challenges WHERE name='chall-5';

  -- add a valid instance of chall-1 to team 'A'
  PERFORM assert(COUNT(*)=0, 'max_instances_not_reached_0') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');
  INSERT INTO instances (team_id, chall_id, expires_at, host, port) VALUES (
    (SELECT id FROM teams WHERE name='A'),
    (SELECT id FROM challenges WHERE name='chall-1'),
    (NOW() + INTERVAL '1 hour')::TIMESTAMP,
    '', 1);
  PERFORM assert(COUNT(*)=1, 'max_instances_not_reached_1') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');

  -- add a valid instance of chall-2 to team 'A'
  INSERT INTO instances (team_id, chall_id, expires_at, host, port) VALUES (
    (SELECT id FROM teams WHERE name='A'),
    (SELECT id FROM challenges WHERE name='chall-2'),
    (NOW() + INTERVAL '1 hour')::TIMESTAMP,
    '', 2);
  PERFORM assert(COUNT(*)=2, 'max_instances_not_reached_2') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');

  -- add a valid instance of chall-3 to team 'A', but it exceeds the instances max limit
  BEGIN
    INSERT INTO instances (team_id, chall_id, expires_at, host, port) VALUES (
      (SELECT id FROM teams WHERE name='A'),
      (SELECT id FROM challenges WHERE name='chall-3'),
      (NOW() + INTERVAL '1 hour')::TIMESTAMP,
      '', 3);
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  PERFORM assert(COUNT(*)=2, 'max_instances_reached_2') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');

  -- increase the instances limit to 3, and add a valid instance of chall-3 to team 'A'
  UPDATE configs SET value='3' WHERE key='max-instances';
  INSERT INTO instances (team_id, chall_id, expires_at, host, port) VALUES (
    (SELECT id FROM teams WHERE name='A'),
    (SELECT id FROM challenges WHERE name='chall-3'),
    (NOW() + INTERVAL '1 hour')::TIMESTAMP,
    '', 3);
  PERFORM assert(COUNT(*)=3, 'max_instances_not_reached_3') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');
  
  -- add a valid instance of chall-4 to team 'A', but it exceeds the instances max limit
  BEGIN
    INSERT INTO instances (team_id, chall_id, expires_at, host, port) VALUES (
      (SELECT id FROM teams WHERE name='A'),
      (SELECT id FROM challenges WHERE name='chall-4'),
      (NOW() + INTERVAL '1 hour')::TIMESTAMP,
      '', 4);
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN NULL;
  END;
  PERFORM assert(COUNT(*)=3, 'max_instances_reached_3') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');
  
   -- increase the instances limit to a negative, so the new limit is unlimited, and add a valid instance of chall-4 to team 'A'
  UPDATE configs SET value='-1' WHERE key='max-instances';
  INSERT INTO instances (team_id, chall_id, expires_at, host, port) VALUES (
    (SELECT id FROM teams WHERE name='A'),
    (SELECT id FROM challenges WHERE name='chall-4'),
    (NOW() + INTERVAL '1 hour')::TIMESTAMP,
    '', 4);
  PERFORM assert(COUNT(*)=4, 'max_instances_not_reached_4') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');
  
  -- add a valid instance of chall-5 to team 'A'
  INSERT INTO instances (team_id, chall_id, expires_at, host, port) VALUES (
    (SELECT id FROM teams WHERE name='A'),
    (SELECT id FROM challenges WHERE name='chall-5'),
    (NOW() + INTERVAL '1 hour')::TIMESTAMP,
    '', 5);
  PERFORM assert(COUNT(*)=5, 'max_instances_not_reached_5') FROM instances WHERE team_id=(SELECT id FROM teams WHERE name='A');

END;
$$ LANGUAGE plpgsql;
