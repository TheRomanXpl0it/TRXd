package test_utils

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"trxd/api/routes/challenges_create"
	"trxd/api/routes/challenges_update"
	"trxd/api/routes/teams_join"
	"trxd/api/routes/teams_register"
	"trxd/api/routes/users_register"
	"trxd/db"
	"trxd/db/sqlc"
	"trxd/utils"
	"trxd/utils/consts"
	"trxd/utils/crypto_utils"

	"github.com/lib/pq"
)

const PROJECT_DIR = "backend"

func fatalf(format string, a ...any) {
	fmt.Printf(format, a...)
	os.Exit(1)
}

func Main(m *testing.M) {
	ctx := context.Background()

	dir, err := os.Getwd()
	if err != nil {
		fatalf("Failed to get current directory: %v\n", err)
	}

	parts := strings.Split(dir, string(os.PathSeparator))
	depth := -1
	for i, part := range parts {
		if part == PROJECT_DIR {
			depth = len(parts) - (i + 1)
			break
		}
	}

	if depth < 0 {
		fatalf("Failed to determine depth from directory: %s\n", dir)
	}

	err = os.Chdir(strings.Repeat("../", depth))
	if err != nil {
		fatalf("Failed to change directory: %v\n", err)
	}

	name := filepath.Base(dir)
	err = db.OpenTestDB("test_" + name)
	if err != nil {
		fatalf("Failed to open test database: %v\n", err)
	}
	defer func() {
		err := db.CloseTestDB()
		if err != nil {
			fatalf("Failed to close test database: %v\n", err)
		}
	}()

	err = db.DeleteAll(ctx)
	if err != nil {
		fatalf("Failed to delete all data: %v\n", err)
	}

	err = db.InitConfigs()
	if err != nil {
		fatalf("Failed to initialize configs: %v\n", err)
	}

	err = db.InsertMockData(ctx)
	if err != nil {
		fatalf("Failed to insert mock data: %v\n", err)
	}

	err = consts.UpdateDefaultConfigValue("allow-register", true)
	if err != nil {
		fatalf("Failed to update default config value: %v\n", err)
	}
	err = db.UpdateConfig(ctx, "allow-register", "true")
	if err != nil {
		fatalf("Failed to update config: %v\n", err)
	}

	err = consts.UpdateDefaultConfigValue("jwt-secret", "414243")
	if err != nil {
		fatalf("Failed to update default config value: %v\n", err)
	}
	err = db.UpdateConfig(ctx, "jwt-secret", "414243")
	if err != nil {
		fatalf("Failed to update config: %v\n", err)
	}

	exitCode := m.Run()
	os.Exit(exitCode)
}

func Fatalf(t *testing.T, msg string, a ...any) {
	_, file, line, _ := runtime.Caller(2)
	t.Fatalf("%s:%d: %s", file, line, fmt.Sprintf(msg, a...))
}

func UpdateConfig(t *testing.T, name string, value string) {
	err := db.UpdateConfig(t.Context(), name, value)
	if err != nil {
		Fatalf(t, "Failed to update config %s: %v", name, err)
	}
}

func RegisterUser(t *testing.T, name, email, password string, role sqlc.UserRole) *sqlc.User {
	tx, err := db.BeginTx(t.Context())
	if err != nil {
		Fatalf(t, "Failed to begin transaction: %v", err)
	}
	defer tx.Rollback()

	user, err := users_register.DBRegisterUser(t.Context(), tx, name, email, password, role)
	if err != nil {
		Fatalf(t, "Failed to register user %s: %v", name, err)
	}
	if user == nil {
		Fatalf(t, "Registered user '%s' is nil", name)
	}

	err = tx.Commit()
	if err != nil {
		Fatalf(t, "Failed to commit transaction: %v", err)
	}

	return user
}

func RegisterTeam(t *testing.T, name, password string, userID int32) *sqlc.Team {
	tx, err := db.BeginTx(t.Context())
	if err != nil {
		Fatalf(t, "Failed to begin transaction: %v", err)
	}
	defer tx.Rollback()

	team, err := teams_register.RegisterTeam(t.Context(), tx, name, password, userID)
	if err != nil {
		Fatalf(t, "Failed to register team %s: %v", name, err)
	}
	if team == nil {
		Fatalf(t, "Registered team '%s' is nil", name)
	}

	err = tx.Commit()
	if err != nil {
		Fatalf(t, "Failed to commit transaction: %v", err)
	}

	return team
}

func CreateChallenge(t *testing.T, name string, category string, maxPoints int32) *sqlc.Challenge {
	chall, err := challenges_create.CreateChallenge(t.Context(), name, category, maxPoints)
	if err != nil {
		Fatalf(t, "Failed to create challenge %s: %v", name, err)
	}
	if chall == nil {
		Fatalf(t, "Challenge creation of '%s' returned nil", name)
	}

	return chall
}

func TryCreateChallenge(t *testing.T, name string, category string, maxPoints int32) *sqlc.Challenge {
	chall, err := challenges_create.CreateChallenge(t.Context(), name, category, maxPoints)
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			if pqErr.Code == consts.PGUniqueViolation {
				return chall
			}
		}
		Fatalf(t, "Failed to create challenge %s: %v", name, err)
	}

	return chall
}

func UnveilChallenge(t *testing.T, id int32) {
	err := challenges_update.UpdateChallenge(t.Context(), &challenges_update.Data{
		ChallID: &id,
		Hidden:  new(false),
	})
	if err != nil {
		Fatalf(t, "Failed to update challenge %d: %v", id, err)
	}
}

func GetTeamByName(t *testing.T, name string) *sqlc.Team {
	team, err := teams_join.GetTeamByName(t.Context(), name)
	if err != nil {
		Fatalf(t, "Failed to get team %s: %v", name, err)
	}
	if team == nil {
		Fatalf(t, "Team %s not found", name)
	}

	return team
}

func Compare(t *testing.T, expected, value any) {
	err := utils.Compare(expected, value)
	if err != nil {
		Fatalf(t, "Failed to compare values: %v", err)
	}
}

// NOTE: this function only works for maps and slices,
// aliases such as `type JSON map\[string\]any`
// will not work with this function.
func DeleteKeys(data any, keys ...string) any {
	switch val := data.(type) {
	case map[string]any:
		for _, key := range keys {
			delete(val, key)
		}
		for k, v := range val {
			val[k] = DeleteKeys(v, keys...)
		}
		return val

	case []any:
		for i, v := range val {
			val[i] = DeleteKeys(v, keys...)
		}
		return val

	default:
		return val
	}
}

func GetModuleName(t *testing.T) string {
	dir, err := os.Getwd()
	if err != nil {
		Fatalf(t, "Failed to get current directory: %v", err)
	}

	return filepath.Base(dir)
}

func CreateDir(t *testing.T, dir string) {
	err := os.MkdirAll(dir, 0755)
	if err != nil {
		Fatalf(t, "Failed to create directory %s: %v", dir, err)
	}
}

func CreateModuleDir(t *testing.T) string {
	module := GetModuleName(t)
	dir := "/tmp/trxd-tests/" + module + "/"
	CreateDir(t, dir)
	return dir
}

func CreateFile(t *testing.T, file string, content string) {
	f, err := os.Create(file)
	if err != nil {
		Fatalf(t, "Failed to create file %s: %v", file, err)
	}
	defer func() {
		err := f.Close()
		if err != nil {
			t.Fatalf("Failed to close file %s: %v", file, err)
		}
	}()

	_, err = f.WriteString(content)
	if err != nil {
		Fatalf(t, "Failed to write content to file %s: %v", file, err)
	}
}

func HashFile(t *testing.T, dir string, file string) string {
	f, err := os.Open(dir + "/" + file)
	if err != nil {
		Fatalf(t, "Failed to open file %s: %v", file, err)
	}
	defer func() {
		err := f.Close()
		if err != nil {
			t.Fatalf("Failed to close file %s: %v", file, err)
		}
	}()

	hash, err := crypto_utils.HashFile(f, file)
	if err != nil {
		Fatalf(t, "Failed to hash file %s: %v", file, err)
	}

	return hash
}

func Format(msg string, a ...any) string {
	res := msg[:]
	for i, v := range a {
		var value string
		if _, ok := v.([]string); ok {
			value = strings.Join(v.([]string), " ")
		} else {
			value = fmt.Sprint(v)
		}

		placeholder := fmt.Sprintf("{%d}", i)
		res = strings.ReplaceAll(res, placeholder, value)
	}
	return res
}
