package submissions_create

import (
	"context"
	"trxd/db"
	"trxd/db/sqlc"
	"trxd/utils/consts"

	"github.com/lib/pq"
)

type SubmitResult struct {
	Status        sqlc.SubmissionStatus
	FirstBlood    bool
	AlreadySolved bool
}

func SubmitFlag(ctx context.Context, challID, teamID, userID int32, flag string) (SubmitResult, error) {
	res := SubmitResult{
		Status:        sqlc.SubmissionStatusWrong,
		FirstBlood:    false,
		AlreadySolved: false,
	}

	valid, err := db.Sql.CheckFlags(ctx, sqlc.CheckFlagsParams{
		Flag:    flag,
		ChallID: challID,
	})
	if err != nil {
		return res, err
	}

	if valid {
		res.Status = sqlc.SubmissionStatusCorrect
	}

	isFirstBlood, err := db.Sql.Submit(ctx, sqlc.SubmitParams{
		ChallID: challID,
		TeamID:  teamID,
		UserID:  userID,
		Status:  res.Status,
		Flag:    flag,
	})
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			if pqErr.Code == consts.PGUniqueViolation {
				res.AlreadySolved = true
				return res, nil
			}
		}
		return res, err
	}

	res.FirstBlood = isFirstBlood
	return res, nil
}
