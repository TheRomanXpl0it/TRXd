package categories_update

import (
	"context"
	"database/sql"
	"trxd/db"
	"trxd/db/sqlc"
)

func CategoryExists(ctx context.Context, name string) (bool, error) {
	exists, err := db.Sql.CategoryExists(ctx, name)
	if err != nil {
		if err == sql.ErrNoRows {
			return false, nil
		}
		return false, err
	}

	return exists, nil
}

func UpdateChallengesCategory(ctx context.Context, oldName string, newName string) error {
	err := db.Sql.UpdateChallengesCategory(ctx, sqlc.UpdateChallengesCategoryParams{
		OldCategory: oldName,
		NewCategory: newName,
	})
	if err != nil {
		return err
	}

	return nil
}
