package db

import (
	"context"
	"database/sql"
	"trxd/db/sqlc"
	"trxd/utils/log"
)

type Tx struct {
	Queries *sqlc.Queries
	sqlTx   *sql.Tx
}

func BeginTx(ctx context.Context) (*Tx, error) {
	tx := &Tx{}

	var err error
	tx.sqlTx, err = db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}

	tx.Queries = Sql.WithTx(tx.sqlTx)

	return tx, nil
}

func (tx *Tx) Rollback() {
	if err := tx.sqlTx.Rollback(); err != nil && err != sql.ErrTxDone {
		log.Error("Failed to rollback transaction", "err", err)
	}
}

func (tx *Tx) Commit() error {
	if err := tx.sqlTx.Commit(); err != nil {
		return err
	}

	return nil
}
