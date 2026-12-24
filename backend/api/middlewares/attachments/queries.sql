-- name: GetHiddenAndAttachments :one
-- Checks if a challenge is hidden and retrieves its attachments
SELECT
  c.hidden,
  COALESCE(a.attachments, ARRAY[]::TEXT[])::TEXT[] AS attachments
FROM challenges c
LEFT JOIN v_attachments a ON a.chall_id = c.id
WHERE c.id = $1;
