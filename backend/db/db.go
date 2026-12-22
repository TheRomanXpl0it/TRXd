package db

import (
	"context"
	"database/sql"
	"fmt"
	"io"
	"os"
	"strings"
	"time"
	"trxd/db/sqlc"
	"trxd/utils"
	"trxd/utils/consts"
	"trxd/utils/crypto_utils"

	"trxd/utils/log"

	"github.com/lib/pq"
)

var db *sql.DB
var Sql *sqlc.Queries

func init() {
	err := os.Setenv("TZ", "UTC")
	if err != nil {
		log.Fatal("Failed to set timezone:", err)
	}
}

func ConnectDB(info *utils.DBInfo, test ...bool) error {
	var err error
	db, err = sql.Open("postgres", info.ConnectionString())
	if err != nil {
		return err
	}

	initStorage(info.RedisHost, info.RedisPort, info.RedisPassword)

	if info.PgMaxConnections <= 0 {
		log.Fatal("invalid max connections: must be greater than 0")
	} else if info.PgMaxConnections > 100 {
		log.Warn("max connections is set to a high value, hard cap set to 100")
		info.PgMaxConnections = 100
	}

	db.SetMaxOpenConns(info.PgMaxConnections)
	db.SetMaxIdleConns(info.PgMaxConnections)
	db.SetConnMaxIdleTime(time.Hour)

	Sql = sqlc.New(db)

	success, err := initDB(len(test) > 0 && test[0])
	if err != nil {
		return err
	}
	if len(test) > 0 && test[0] && !success {
		return fmt.Errorf("init already executed")
	}

	return nil
}

func CloseDB() error {
	if rdb != nil {
		err := rdb.Close()
		if err != nil {
			return err
		}
	}
	if Sql != nil {
		err := Sql.Close()
		if err != nil {
			return err
		}
	}
	if db != nil {
		err := db.Close()
		if err != nil {
			return err
		}
	}
	return nil
}

func ExecSQLFile(path string) (bool, error) {
	if db == nil {
		return false, fmt.Errorf("database connection is not established")
	}

	if _, err := os.Stat(path); os.IsNotExist(err) {
		return false, err
	}

	file, err := os.Open(path)
	if err != nil {
		return false, err
	}
	defer func() {
		err := file.Close()
		if err != nil {
			log.Error("Error closing file", "err", err)
		}
	}()

	data, err := io.ReadAll(file)
	if err != nil {
		return false, err
	}

	_, err = db.Exec(string(data))
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			if pqErr.Code == consts.PGObjectAlreadyExists {
				return false, nil
			}
		}
		return false, err
	}

	return true, nil
}

func InitConfigs() error {
	if secret, ok := consts.DefaultConfigs["jwt-secret"]; ok && secret.Value == "" {
		value, err := crypto_utils.GeneratePassword()
		if err != nil {
			return fmt.Errorf("failed to generate random secret: %v", err)
		}
		err = consts.UpdateDefaultConfigValue("jwt-secret", value)
		if err != nil {
			return fmt.Errorf("failed to update default config value for jwt-secret: %v", err)
		}
	}

	for key, conf := range consts.DefaultConfigs {
		valid, err := CreateConfig(context.Background(), key, conf)
		if err != nil {
			return fmt.Errorf("failed to create config for key %s=%v: %v", key, conf.Value, err)
		}
		if !valid {
			return fmt.Errorf("failed to create config for key %s=%v: config already exists", key, conf.Value)
		}
	}

	return nil
}

func initDirectory(path string) (bool, error) {
	files, err := os.ReadDir(path)
	if err != nil {
		return false, err
	}

	for _, file := range files {
		if file.IsDir() || !strings.HasSuffix(file.Name(), ".sql") {
			continue
		}

		completePath := path + "/" + file.Name()
		success, err := ExecSQLFile(completePath)
		if err != nil {
			return false, fmt.Errorf("failed to execute SQL file %s: %v", completePath, err)
		}
		if !success {
			return false, nil
		}
	}

	return true, nil
}

func initDB(test ...bool) (bool, error) {
	if db == nil {
		return false, fmt.Errorf("database connection is not established")
	}

	success, err := ExecSQLFile("sql/schema.sql")
	if err != nil || !success {
		return false, err
	}

	err = InitConfigs()
	if err != nil {
		return false, fmt.Errorf("failed to initialize configs: %v", err)
	}

	success, err = initDirectory("sql/triggers")
	if err != nil || !success {
		return false, err
	}

	success, err = initDirectory("sql/functions")
	if err != nil || !success {
		return false, err
	}

	success, err = initDirectory("sql/views")
	if err != nil || !success {
		return false, err
	}

	if len(test) > 0 && test[0] {
		success, err = ExecSQLFile("sql/tests.sql")
		if err != nil || !success {
			return false, err
		}
	}

	return true, nil
}

func BeginTx(ctx context.Context) (*sql.Tx, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}

	return tx, nil
}

func Rollback(tx *sql.Tx) {
	if err := tx.Rollback(); err != nil && err != sql.ErrTxDone {
		log.Error("Failed to rollback transaction", "err", err)
	}
}
