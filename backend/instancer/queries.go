package instancer

import (
	"context"
	"database/sql"
	"time"
	"trxd/db"
	"trxd/db/sqlc"
	"trxd/instancer/instancer_errors"
	"trxd/utils/consts"

	"github.com/lib/pq"
)

func GetInstance(ctx context.Context, challID, teamID int32) (*sqlc.Instance, error) {
	instance, err := db.Sql.GetInstance(ctx, sqlc.GetInstanceParams{
		ChallID: challID,
		TeamID:  teamID,
	})
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}

	return &instance, nil
}

func dbCreateInstance(ctx context.Context, teamID, challID int32,
	expiresAt time.Time, hashDomain bool) (*sqlc.CreateInstanceRow, error) {

	info, err := db.Sql.CreateInstance(ctx, sqlc.CreateInstanceParams{
		TeamID:     teamID,
		ChallID:    challID,
		ExpiresAt:  expiresAt,
		HashDomain: hashDomain,
	})
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			switch pqErr.Code {
			case consts.PGUniqueViolation:
				if pqErr.Constraint == "instances_port_key" {
					// TODO: maybe use a trigger instead of the pg_xact_lock for port conflict
					return nil, instancer_errors.NewPortConflictError()
				}
			case "P0001":
				if pqErr.Message == "Team has reached the maximum number of instances" {
					return nil, instancer_errors.NewMaxInstancesError()
				}
			}
			return nil, nil
		}
		return nil, err
	}

	return &info, nil
}

func dbUpdateInstanceDockerID(ctx context.Context, teamID, challID int32, dockerID string) error {
	err := db.Sql.UpdateInstanceDockerID(ctx, sqlc.UpdateInstanceDockerIDParams{
		TeamID:   teamID,
		ChallID:  challID,
		DockerID: sql.NullString{String: dockerID, Valid: dockerID != ""},
	})
	if err != nil {
		return err
	}

	return nil
}

func UpdateInstanceExpire(ctx context.Context, tid int32, challID int32, expiresAt time.Time) error {
	err := db.Sql.UpdateInstanceExpire(ctx, sqlc.UpdateInstanceExpireParams{
		TeamID:    tid,
		ChallID:   challID,
		ExpiresAt: expiresAt,
	})
	if err != nil {
		return err
	}

	return nil
}

func dbDeleteInstance(ctx context.Context, tid int32, challID int32, sqlTx ...*sqlc.Queries) error {
	var err error

	params := sqlc.DeleteInstanceParams{
		TeamID:  tid,
		ChallID: challID,
	}

	if len(sqlTx) > 0 && sqlTx[0] != nil {
		err = sqlTx[0].DeleteInstance(ctx, params)
	} else {
		err = db.Sql.DeleteInstance(ctx, params)
	}

	if err != nil {
		return err
	}

	return nil
}
