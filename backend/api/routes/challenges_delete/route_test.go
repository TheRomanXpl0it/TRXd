package challenges_delete_test

import (
	"fmt"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"testing"
	"trxd/api"
	"trxd/db/sqlc"
	"trxd/utils/consts"
	"trxd/utils/test_utils"
)

type JSON map[string]any

func Json(val any) map[string]any {
	return val.(map[string]any)
}

func List(val any) []any {
	return val.([]any)
}

func Int32(val any) int32 {
	return int32(val.(float64))
}

func errorf(val any) JSON {
	return JSON{"error": val}
}

func TestMain(m *testing.M) {
	test_utils.Main(m)
}

var testData = []struct {
	testBody         any
	expectedStatus   int
	expectedResponse JSON
}{
	{
		testBody:         nil,
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(consts.InvalidJSON),
	},
	{
		testBody:         JSON{},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(consts.MissingRequiredFields),
	},
	{
		testBody:         JSON{"chall_id": -1},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(test_utils.Format(consts.MinError, "ChallID", 0)),
	},
	{
		testBody:       JSON{"chall_id": 99999},
		expectedStatus: http.StatusOK,
	},
	{
		testBody:         JSON{"chall_id": math.MaxInt32 + 1},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(consts.InvalidJSON),
	},
	{
		testBody:       JSON{"chall_id": ""},
		expectedStatus: http.StatusOK,
	},
	{
		testBody:       JSON{"chall_id": ""},
		expectedStatus: http.StatusOK,
	},
}

func TestRoute(t *testing.T) {
	app := api.SetupApp(t.Context())
	defer api.Shutdown(app)

	test_utils.RegisterUser(t, "author", "author@test.test", "testpass", sqlc.UserRoleAuthor)

	session := test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/categories", JSON{"name": "cat"}, http.StatusOK)

	var challID int32
	for _, test := range testData {
		session := test_utils.NewApiTestSession(t, app)
		session.Post("/login", JSON{"email": "author@test.test", "password": "testpass"}, http.StatusOK)

		chall := test_utils.TryCreateChallenge(t, "chall", "cat", 1)
		if chall != nil {
			challID = chall.ID
		}

		if body, ok := test.testBody.(JSON); ok && body != nil {
			if content, ok := body["chall_id"]; ok && content == "" {
				test.testBody.(JSON)["chall_id"] = challID
			}
		}
		session.Delete("/challenges", test.testBody, test.expectedStatus)
		session.CheckResponse(test.expectedResponse)
	}

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/teams/register", JSON{"name": "team1", "password": "testpass"}, http.StatusOK)

	session.Get("/challenges", nil, http.StatusOK)
	body := session.Body()
	for _, chall := range List(body) {
		if Json(chall)["name"] == "chall-3" {
			challID = Int32(Json(chall)["id"])
			break
		}
	}

	name := "tmp.txt"
	module := test_utils.GetModuleName(t)
	dir := "/tmp/" + module + "/"
	test_utils.CreateDir(t, dir)
	test_utils.CreateFile(t, dir+name, "test file\n")
	session.PostMultipart("/attachments", JSON{"chall_id": challID}, []string{dir + name}, http.StatusOK)
	session.Post("/instances", JSON{"chall_id": challID}, http.StatusOK)

	session.Delete("/challenges", JSON{"chall_id": challID}, http.StatusOK)
	session.CheckResponse(nil)

	hash := test_utils.HashFile(t, dir, name)
	path := filepath.Join("./attachments", fmt.Sprint(challID), hash, name)
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("Expected attachment file %s to not exist", path)
	}
}
