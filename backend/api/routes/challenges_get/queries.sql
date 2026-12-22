-- name: GetFlagsByChallenge :many
-- Retrieve all flags associated with a challenge
SELECT flag, regex FROM flags WHERE chall_id = $1 ORDER BY flag ASC;

-- name: GetChallAttachments :one
-- Retrieve the attachments list associated with a challenge
SELECT a.attachments FROM v_attachments a WHERE chall_id = $1;
