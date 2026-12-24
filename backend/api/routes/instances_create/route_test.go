package instances_create_test

import (
	"math"
	"net/http"
	"strings"
	"testing"
	"trxd/api"
	"trxd/db/sqlc"
	"trxd/instancer/instancer_errors"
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

func Bool(val any) bool {
	return val.(bool)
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

	var challID1, challID2, challID3, challID4, challID5 int32
	for _, chall := range List(body) {
		switch Json(chall)["name"] {
		case "chall-1":
			challID1 = Int32(Json(chall)["id"])
		case "chall-2":
			challID2 = Int32(Json(chall)["id"])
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
	session.Post("/instances", nil, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.InvalidJSON))

	session.Post("/instances", JSON{}, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.MissingRequiredFields))

	session.Post("/instances", JSON{"chall_id": -1}, http.StatusBadRequest)
	session.CheckResponse(errorf(test_utils.Format(consts.MinError, "ChallID", 0)))

	session.Post("/instances", JSON{"chall_id": 99999}, http.StatusNotFound)
	session.CheckResponse(errorf(consts.ChallengeNotFound))

	session.Post("/instances", JSON{"chall_id": math.MaxInt32 + 1}, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.InvalidJSON))

	session.Post("/instances", JSON{"chall_id": challID5}, http.StatusNotFound)
	session.CheckResponse(errorf(consts.ChallengeNotFound))

	session.Post("/instances", JSON{"chall_id": challID1}, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.ChallengeNotInstanciable))

	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusOK)
	body = session.Body()
	if host, ok := Json(body)["host"]; !ok {
		t.Fatalf("Expected host to be present in response: %+v", body)
	} else {
		if !strings.HasSuffix(host.(string), ".chall-3.test.com") {
			t.Fatalf("Expected host to end with .chall-3.test.com: %s", host)
		}
	}
	if _, ok := Json(body)["port"]; ok {
		t.Fatalf("Expected port to not be present in response: %+v", body)
	}
	if _, ok := Json(body)["timeout"]; !ok {
		t.Fatalf("Expected timeout to be present in response: %+v", body)
	}
	if hashDomain, ok := Json(body)["hash_domain"]; !ok {
		t.Fatalf("Expected hash_domain to be present in response: %+v", body)
	} else if !Bool(hashDomain) {
		t.Fatalf("Expected hash_domain to be true in response: %+v", body)
	}

	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusConflict)
	session.CheckResponse(errorf(consts.AlreadyAnActiveInstance))

	session.Delete("/instances", JSON{"chall_id": challID3}, http.StatusOK)
	session.Delete("/instances", JSON{"chall_id": challID3}, http.StatusNotFound)
	session.CheckResponse(errorf(consts.InstanceNotFound))

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Patch("/challenges", JSON{"chall_id": challID3, "hash_domain": false}, http.StatusOK)
	session.CheckResponse(nil)

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "test@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusOK)
	body = session.Body()
	if host, ok := Json(body)["host"]; !ok {
		t.Fatalf("Expected host to be present in response: %+v", body)
	} else {
		if host.(string) != "chall-3.test.com" {
			t.Fatalf("Expected host to be chall-3.test.com: %s", host)
		}
	}
	if _, ok := Json(body)["port"]; !ok {
		t.Fatalf("Expected port to be present in response: %+v", body)
	}
	if _, ok := Json(body)["timeout"]; !ok {
		t.Fatalf("Expected timeout to be present in response: %+v", body)
	}
	if hashDomain, ok := Json(body)["hash_domain"]; !ok {
		t.Fatalf("Expected hash_domain to be present in response: %+v", body)
	} else if Bool(hashDomain) {
		t.Fatalf("Expected hash_domain to be false in response: %+v", body)
	}
	session.Delete("/instances", JSON{"chall_id": challID3}, http.StatusOK)

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Patch("/challenges", JSON{"chall_id": challID3, "host": "", "hash_domain": true}, http.StatusOK)
	session.CheckResponse(nil)

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "test@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusOK)
	body = session.Body()
	if host, ok := Json(body)["host"]; !ok {
		t.Fatalf("Expected host to be present in response: %+v", body)
	} else {
		if !strings.HasSuffix(host.(string), ".test.com") || strings.HasSuffix(host.(string), ".chall-3.test.com") {
			t.Fatalf("Expected host to end with .test.com: %s", host)
		}
	}
	if _, ok := Json(body)["port"]; ok {
		t.Fatalf("Expected port to not be present in response: %+v", body)
	}
	if _, ok := Json(body)["timeout"]; !ok {
		t.Fatalf("Expected timeout to be present in response: %+v", body)
	}
	if hashDomain, ok := Json(body)["hash_domain"]; !ok {
		t.Fatalf("Expected hash_domain to be present in response: %+v", body)
	} else if !Bool(hashDomain) {
		t.Fatalf("Expected hash_domain to be true in response: %+v", body)
	}
	session.Delete("/instances", JSON{"chall_id": challID3}, http.StatusOK)

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Patch("/challenges", JSON{"chall_id": challID3, "instance_type": "Compose"}, http.StatusOK)
	session.CheckResponse(nil)

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "test@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusInternalServerError)
	session.CheckResponse(errorf(instancer_errors.NewInvalidInstanceError(consts.MissingComposeFile).Error()))

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Patch("/challenges", JSON{"chall_id": challID3, "instance_type": "Container"}, http.StatusOK)
	session.CheckResponse(nil)

	session.Patch("/challenges", JSON{"chall_id": challID2, "instance_type": "Container"}, http.StatusOK)
	session.CheckResponse(nil)

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "test@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/instances", JSON{"chall_id": challID2}, http.StatusInternalServerError)
	session.CheckResponse(errorf(instancer_errors.NewInvalidInstanceError(consts.MissingContainerImage).Error()))

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Patch("/challenges", JSON{"chall_id": challID2, "image": "aaaa"}, http.StatusOK)
	session.CheckResponse(nil)

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "test@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/instances", JSON{"chall_id": challID2}, http.StatusInternalServerError)
	session.CheckResponse(errorf(instancer_errors.NewInvalidInstanceError(consts.MissingInternalPort).Error()))

	session.Post("/instances", JSON{"chall_id": challID4}, http.StatusOK)
	body = session.Body()
	if _, ok := Json(body)["host"]; !ok {
		t.Fatalf("Expected host to be present in response: %+v", body)
	}
	if _, ok := Json(body)["port"]; ok {
		t.Fatalf("Expected port to not be present in response: %+v", body)
	}
	if _, ok := Json(body)["timeout"]; !ok {
		t.Fatalf("Expected timeout to be present in response: %+v", body)
	}
	if hashDomain, ok := Json(body)["hash_domain"]; !ok {
		t.Fatalf("Expected hash_domain to be present in response: %+v", body)
	} else if !Bool(hashDomain) {
		t.Fatalf("Expected hash_domain to be true in response: %+v", body)
	}

	test_utils.UpdateConfig(t, "max-instances", "1")
	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusConflict)
	session.CheckResponse(errorf(consts.MaxInstancesReached))

	test_utils.UpdateConfig(t, "max-instances", "2")
	session.Post("/instances", JSON{"chall_id": challID3}, http.StatusOK)
	body = session.Body()
	if _, ok := Json(body)["host"]; !ok {
		t.Fatalf("Expected host to be present in response: %+v", body)
	}
	if _, ok := Json(body)["port"]; ok {
		t.Fatalf("Expected port to not be present in response: %+v", body)
	}
	if _, ok := Json(body)["timeout"]; !ok {
		t.Fatalf("Expected timeout to be present in response: %+v", body)
	}
	if hashDomain, ok := Json(body)["hash_domain"]; !ok {
		t.Fatalf("Expected hash_domain to be present in response: %+v", body)
	} else if !Bool(hashDomain) {
		t.Fatalf("Expected hash_domain to be true in response: %+v", body)
	}
}
