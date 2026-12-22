-- name: CategoryExists :one
-- check if a category exists
SELECT EXISTS(SELECT 1 FROM categories WHERE name = $1);

-- name: UpdateChallengesCategory :exec
-- update category name in challenges table
UPDATE challenges SET category = sqlc.arg(new_category) WHERE category = sqlc.arg(old_category);
