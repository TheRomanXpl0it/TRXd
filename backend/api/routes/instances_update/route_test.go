package instances_update_test

import (
	"math"
	"net/http"
	"testing"
	"trxd/api"
	"trxd/db/sqlc"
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

func TestRoute(t *testing.T) {
	app := api.SetupApp(t.Context())
	defer api.Shutdown(app)

	test_utils.RegisterUser(t, "author", "author@test.test", "authorpass", sqlc.UserRoleAuthor)
	test_utils.RegisterUser(t, "test", "test@test.test", "testpass", sqlc.UserRolePlayer)

	session := test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Post("/instances", nil, http.StatusForbidden)
	session.CheckResponse(errorf(consts.Forbidden))

	session.Post("/teams/register", JSON{"name": "author-team", "password": "authorpass"}, http.StatusOK)
	session.Post("/instances", nil, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.InvalidJSON))

	session.Get("/challenges", nil, http.StatusOK)
	body := session.Body()

	var challID1, challID3, challID4, challID5 int32
	for _, chall := range List(body) {
		switch Json(chall)["name"] {
		case "chall-1":
			challID1 = Int32(Json(chall)["id"])
		case "chall-3":
			challID3 = Int32(Json(chall)["id"])
		case "chall-4":
			challID4 = Int32(Json(chall)["id"])
		case "chall-5":
			challID5 = Int32(Json(chall)["id"])
		}
	}

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "test@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/instances", nil, http.StatusForbidden)
	session.CheckResponse(errorf(consts.Forbidden))

	session.Post("/teams/register", JSON{"name": "test-team", "password": "testpass"}, http.StatusOK)
	session.Patch("/instances", nil, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.InvalidJSON))

	session.Patch("/instances", JSON{}, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.MissingRequiredFields))

	session.Patch("/instances", JSON{"chall_id": -1}, http.StatusBadRequest)
	session.CheckResponse(errorf(test_utils.Format(consts.MinError, "ChallID", 0)))

	session.Patch("/instances", JSON{"chall_id": 99999}, http.StatusNotFound)
	session.CheckResponse(errorf(consts.ChallengeNotFound))

	session.Patch("/instances", JSON{"chall_id": math.MaxInt32 + 1}, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.InvalidJSON))

	session.Patch("/instances", JSON{"chall_id": challID5}, http.StatusNotFound)
	session.CheckResponse(errorf(consts.ChallengeNotFound))

	session.Patch("/instances", JSON{"chall_id": challID1}, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.ChallengeNotInstanciable))

	session.Patch("/instances", JSON{"chall_id": challID4}, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.ChallengeInstanceNotRenewable))

	session.Delete("/instances", JSON{"chall_id": challID4}, http.StatusNotFound)
	session.CheckResponse(errorf(consts.InstanceNotFound))

	session.Patch("/instances", JSON{"chall_id": challID3}, http.StatusNotFound)
	session.CheckResponse(errorf(consts.InstanceNotFound))

	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusOK)
	body = session.Body()
	if _, ok := Json(body)["timeout"]; !ok {
		t.Fatalf("Expected timeout to be present in response: %+v", body)
	}

	session.Patch("/instances", JSON{"chall_id": challID3}, http.StatusOK)
	body = session.Body()
	if _, ok := Json(body)["timeout"]; !ok {
		t.Fatalf("Expected timeout to be present in response: %+v", body)
	}
}
