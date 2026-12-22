package flags_create

import (
	"context"
	"trxd/db"
	"trxd/db/sqlc"
	"trxd/utils/consts"

	"github.com/lib/pq"
)

func CreateFlag(ctx context.Context, challengeID int32, flag string, regex bool) (*sqlc.Flag, error) {
	err := db.Sql.CreateFlag(ctx, sqlc.CreateFlagParams{
		ChallID: challengeID,
		Flag:    flag,
		Regex:   regex,
	})
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			if pqErr.Code == consts.PGUniqueViolation {
				return nil, nil
			}
		}
		return nil, err
	}

	return &sqlc.Flag{
		ChallID: challengeID,
		Flag:    flag,
		Regex:   regex,
	}, nil
}
