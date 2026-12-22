-- name: CreateChallenge :one
-- Insert a new challenge
INSERT INTO challenges (name, category, max_points)
  VALUES ($1, $2, $3) RETURNING id;
