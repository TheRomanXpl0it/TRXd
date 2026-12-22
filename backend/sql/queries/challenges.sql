-- name: ChallengeExists :one
-- Checks if a challenge exists by its ID
SELECT EXISTS(SELECT 1 FROM challenges WHERE id = $1);


-- name: GetChallengeByID :one
-- Retrieve a challenge by its ID
SELECT
  id,
  name,
  category,
  description,
  authors,
  tags,
  author_tags,
  instance_type,
  hidden,

  max_points,
  score_type,

  host,
  port,
  conn_type,
  hash_domain,

  image,
  compose,
  COALESCE(NULLIF(lifetime, 0), (SELECT value::INTEGER FROM configs WHERE key='instance-lifetime'))::INTEGER AS lifetime,
  renewable,
  envs,
  COALESCE(NULLIF(max_memory, 0), (SELECT value::INTEGER FROM configs WHERE key='instance-max-memory'))::INTEGER AS max_memory,
  COALESCE(NULLIF(max_cpu, 0), (SELECT value::NUMERIC FROM configs WHERE key='instance-max-cpu'))::NUMERIC AS max_cpu
FROM challenges
WHERE id = $1;

-- name: GetHiddenAndAttachments :one
-- Checks if a challenge is hidden and retrieves its attachments
SELECT
  c.hidden,
  COALESCE(a.attachments, ARRAY[]::TEXT[])::TEXT[] AS attachments
FROM challenges c
LEFT JOIN v_attachments a ON a.chall_id = c.id
WHERE c.id = $1; -- TODO: move this one to the middlewares

-- name: GetTotalCategoryChallenges :many
-- Retrieve the total number of challenges for each category
SELECT category, COUNT(*)
FROM challenges
WHERE hidden = FALSE
GROUP BY category
ORDER BY category ASC;
