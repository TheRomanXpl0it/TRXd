package middlewares

import (
	"context"
	"database/sql"
	"trxd/db"
	"trxd/db/sqlc"
)

func GetUserAuthInfo(ctx context.Context, userID int32) (*sqlc.GetUserAuthInfoRow, error) {
	user, err := db.Sql.GetUserAuthInfo(ctx, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}

	return &user, nil
}

func GetHiddenAndAttachments(ctx context.Context, challengeID int32) (*sqlc.GetHiddenAndAttachmentsRow, error) {
	res, err := db.Sql.GetHiddenAndAttachments(ctx, challengeID)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}

	return &res, nil
}
