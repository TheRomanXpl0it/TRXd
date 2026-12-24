package teams_register

import (
	"context"
	"database/sql"
	"fmt"
	"trxd/db"
	"trxd/db/sqlc"
	"trxd/utils/consts"
	"trxd/utils/crypto_utils"

	"github.com/lib/pq"
)

func GetTeamFromUser(ctx context.Context, userID int32) (*sqlc.Team, error) {
	team, err := db.Sql.GetTeamFromUser(ctx, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}

	return &team, nil
}

func RegisterTeam(ctx context.Context, tx *sql.Tx, name string, password string, userID int32) (*sqlc.Team, error) {
	hash, salt, err := crypto_utils.Hash(password)
	if err != nil {
		return nil, err
	}

	sqlTx := db.Sql.WithTx(tx)
	err = sqlTx.RegisterTeam(ctx, sqlc.RegisterTeamParams{
		ID:           userID,
		Name:         name,
		PasswordHash: hash,
		PasswordSalt: salt,
	})
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			if pqErr.Code == consts.PGUniqueViolation {
				return nil, nil
			}
		}
		return nil, err
	}

	team, err := sqlTx.GetTeamByName(ctx, name)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("[race condition] team %s not found", name)
		}
		return nil, err
	}

	return &team, nil
}
