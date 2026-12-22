package challenges_create

import (
	"context"
	"trxd/db"
	"trxd/db/sqlc"
)

func CreateChallenge(ctx context.Context, name string, category string, maxPoints int32) (*sqlc.Challenge, error) {
	id, err := db.Sql.CreateChallenge(ctx, sqlc.CreateChallengeParams{
		Name:      name,
		Category:  category,
		MaxPoints: maxPoints,
	})
	if err != nil {
		return nil, err
	}

	return &sqlc.Challenge{
		ID:        id,
		Name:      name,
		Category:  category,
		MaxPoints: maxPoints,
	}, nil
}
