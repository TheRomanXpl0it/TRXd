package guards

import (
	"context"
	"database/sql"
	"trxd/db"
)

func dbChallengeExists(ctx context.Context, challengeID int32) (bool, error) {
	exists, err := db.Sql.ChallengeExists(ctx, challengeID)
	if err != nil {
		if err == sql.ErrNoRows {
			return false, nil
		}
		return false, err
	}

	return exists, nil
}
