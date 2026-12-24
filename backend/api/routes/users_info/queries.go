package users_info

import (
	"context"
	"database/sql"
	"trxd/db"
	"trxd/db/sqlc"
)

func GetUserInfo(ctx context.Context, userID int32) (*sqlc.GetUserInfoRow, error) {
	user, err := db.Sql.GetUserInfo(ctx, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}

	return &user, nil
}
