package instancer

import (
	"context"
	"database/sql"
	"trxd/db"
	"trxd/instancer/composes"
	"trxd/instancer/containers"

	"trxd/utils/log"
)

// if tx is nil, it will create a new transaction and commit it at the end
func DeleteInstance(ctx context.Context, tid int32, challID int32, dockerID sql.NullString, tx *db.Tx) error {
	log.Info("Deleting instance:", "chall", challID, "team", tid)

	var err error
	innerTransaction := false
	if tx == nil {
		innerTransaction = true
		tx, err = db.BeginTx(ctx)
		if err != nil {
			return err
		}
		defer tx.Rollback()
	}

	err = dbDeleteInstance(ctx, tid, challID, tx)
	if err != nil {
		return err
	}

	if dockerID.Valid {
		if len(dockerID.String) == 64 {
			err = containers.KillContainer(ctx, dockerID.String)
		} else {
			err = composes.KillCompose(ctx, dockerID.String)
		}
		if err != nil {
			return err
		}
	}

	if innerTransaction {
		err = tx.Commit()
		if err != nil {
			return err
		}
	}

	return nil
}

func DeleteAllChallengeInstances(ctx context.Context, tx *db.Tx, challID int32) error {
	instances, err := GetAllChallengeInstances(ctx, tx, challID)
	if err != nil {
		return err
	}

	for _, instance := range instances {
		err = DeleteInstance(ctx, instance.TeamID, challID, instance.DockerID, tx)
		if err != nil {
			return err
		}
	}

	return nil
}
