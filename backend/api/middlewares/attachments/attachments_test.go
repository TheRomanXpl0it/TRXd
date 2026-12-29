package attachments_test

import (
	"fmt"
	"net/http"
	"testing"
	"trxd/api"
	"trxd/utils/consts"
	"trxd/utils/test_utils"
)

type JSON map[string]any

func errorf(val any) JSON {
	return JSON{"error": val}
}

func Json(val any) map[string]any {
	return val.(map[string]any)
}

func List(val any) []any {
	return val.([]any)
}

func Int32(val any) int32 {
	return int32(val.(float64))
}

func TestMain(m *testing.M) {
	test_utils.Main(m)
}

func TestAttachments(t *testing.T) {
	app := api.SetupApp(t.Context())
	defer api.Shutdown(app)

	FILE_CONTENT := "test-line 1\n"
	dir := test_utils.CreateModuleDir(t)
	test_utils.CreateFile(t, dir+"b.txt", FILE_CONTENT)
	hash := test_utils.HashFile(t, dir, "b.txt")

	session := test_utils.NewApiTestSession(t, app, true)
	session.Get("/attachments/invalid_file", nil, http.StatusUnauthorized)
	session.CheckResponse(errorf(consts.Unauthorized))

	session.Post("/api/login", JSON{"email": "admin@email.com", "password": "testpass"}, http.StatusOK)
	session.Get("/api/challenges", nil, http.StatusOK)
	body := session.Body()
	var challID1, challID5 int32
	for _, chall := range List(body) {
		switch Json(chall)["name"] {
		case "chall-1":
			challID1 = Int32(Json(chall)["id"])
		case "chall-5":
			challID5 = Int32(Json(chall)["id"])
		}
	}

	session.PostMultipart("/api/attachments", JSON{"chall_id": challID1}, []string{dir + "b.txt"}, http.StatusOK)
	session.PostMultipart("/api/attachments", JSON{"chall_id": challID5}, []string{dir + "b.txt"}, http.StatusOK)

	invalids := []string{
		"/invalid_file",
		"/-1",
		"/-1/",
		"/-1/a.txt",
		"/-1/a.txt/",
		"/-1/a.txt/a.txt",
		"/999",
		"/999/",
		"/999/a.txt",
		"/999/a.txt/",
		"/999/a.txt/a.txt",
		"/1",
		"/1/",
		"/1/a.txt",
		"/1/a.txt/",
		"/1/a.txt/a.txt",
		fmt.Sprintf("/%d", challID1),
		fmt.Sprintf("/%d/", challID1),
		fmt.Sprintf("/%d/a.txt", challID1),
		fmt.Sprintf("/%d/a.txt/", challID1),
		fmt.Sprintf("/%d/a.txt/a.txt", challID1),
		fmt.Sprintf("/%d/b.txt/", challID1),
		fmt.Sprintf("/%d/b.txt/b.txt", challID1),
		fmt.Sprintf("/%d", challID5),
		fmt.Sprintf("/%d/", challID5),
		fmt.Sprintf("/%d/a.txt", challID5),
		fmt.Sprintf("/%d/a.txt/", challID5),
		fmt.Sprintf("/%d/a.txt/a.txt", challID5),
		fmt.Sprintf("/%d/b.txt/", challID5),
		fmt.Sprintf("/%d/b.txt/b.txt", challID5),
	}
	for _, url := range invalids {
		session.Get("/attachments"+url, nil, http.StatusNotFound)
		session.CheckResponse(errorf(consts.NotFound))
	}

	session.Get(fmt.Sprintf("/attachments/%d/%s/b.txt", challID1, hash), nil, http.StatusOK)
	session.CheckResponse(FILE_CONTENT)
	session.Get(fmt.Sprintf("/attachments/%d/%s/b.txt", challID5, hash), nil, http.StatusOK)
	session.CheckResponse(FILE_CONTENT)

	session = test_utils.NewApiTestSession(t, app, true)
	session.Post("/api/register", JSON{"name": "test", "email": "user@email.com", "password": "testpass"}, http.StatusOK)
	session.CheckResponse(nil)
	session.Post("/api/teams/register", JSON{"name": "test", "password": "testpass"}, http.StatusOK)
	session.CheckResponse(nil)

	for _, url := range invalids {
		session.Get("/attachments"+url, nil, http.StatusNotFound)
		session.CheckResponse(errorf(consts.NotFound))
	}

	session.Get(fmt.Sprintf("/attachments/%d/%s/b.txt", challID1, hash), nil, http.StatusOK)
	session.CheckResponse(FILE_CONTENT)
	session.Get(fmt.Sprintf("/attachments/%d/%s/b.txt", challID5, hash), nil, http.StatusNotFound)
	session.CheckResponse(errorf(consts.NotFound))
}
