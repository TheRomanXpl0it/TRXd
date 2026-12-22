package configs_get

import (
	"context"
	"trxd/db"
	"trxd/db/sqlc"
)

func GetConfigs(ctx context.Context) ([]sqlc.GetConfigsRow, error) {
	unsortedConfigs, err := db.Sql.GetConfigs(ctx)
	if err != nil {
		return nil, err
	}

	return unsortedConfigs, nil
}
