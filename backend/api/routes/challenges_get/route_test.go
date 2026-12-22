package challenges_get_test

import (
	"fmt"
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

	test_utils.RegisterUser(t, "test2", "test3@test.test", "testpass", sqlc.UserRoleAuthor)
	session := test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "test3@test.test", "password": "testpass"}, http.StatusOK)
	session.Post("/teams/register", JSON{"name": "test-team-2", "password": "testpass"}, http.StatusOK)

	session.Get("/challenges", nil, http.StatusOK)
	body := session.Body()
	var id1, id3, id5 int32
	for _, chall := range List(body) {
		switch Json(chall)["name"] {
		case "chall-1":
			id1 = Int32(Json(chall)["id"])
		case "chall-3":
			id3 = Int32(Json(chall)["id"])
		case "chall-5":
			id5 = Int32(Json(chall)["id"])
		}
	}

	session.Get("/challenges/AAA", nil, http.StatusBadRequest)
	session.CheckResponse(errorf(consts.InvalidChallengeID))

	session.Get(fmt.Sprintf("/challenges/%d", -1), nil, http.StatusBadRequest)
	session.CheckResponse(errorf(test_utils.Format(consts.MinError, "id", 0)))

	session.Get(fmt.Sprintf("/challenges/%d", 99999), nil, http.StatusNotFound)
	session.CheckResponse(errorf(consts.ChallengeNotFound))

	session.Get(fmt.Sprintf("/challenges/%d", math.MaxInt32+1), nil, http.StatusBadRequest)
	session.CheckResponse(errorf(test_utils.Format(consts.MinError, "id", 0)))

	expected := JSON{
		"attachments": []string{},
		"author_tags": []string{
			"author-tag-1",
		},
		"authors": []string{
			"author1",
			"author2",
		},
		"category":    "cat-1",
		"compose":     "",
		"conn_type":   "TCP",
		"description": "TEST chall-1 DESC",
		"envs":        JSON{},
		"flags": []JSON{
			{
				"flag":  "flag\\{test-[a-z]{2}\\}",
				"regex": true,
			},
			{
				"flag":  "flag{test-1}",
				"regex": false,
			},
		},
		"hash_domain":   false,
		"hidden":        false,
		"host":          "ctf.theromanxpl0.it",
		"image":         "",
		"instance_type": "Static",
		"lifetime":      consts.DefaultConfigs["instance-lifetime"].Value.(int),
		"max_cpu":       fmt.Sprint(consts.DefaultConfigs["instance-max-cpu"].Value),
		"max_memory":    consts.DefaultConfigs["instance-max-memory"].Value.(int),
		"max_points":    500,
		"name":          "chall-1",
		"port":          1234,
		"renewable":     false,
		"score_type":    "Dynamic",
		"tags": []string{
			"tag-1",
			"test-tag",
		},
	}

	session.Get(fmt.Sprintf("/challenges/%d", id1), nil, http.StatusOK)
	session.CheckFilteredResponse(expected, "id", "timestamp")

	expectedHidden := JSON{
		"attachments": []string{},
		"author_tags": []string{
			"author-tag-5",
		},
		"authors": []string{
			"author3",
		},
		"category":    "cat-2",
		"compose":     "",
		"conn_type":   "TCP",
		"description": "TEST chall-5 DESC",
		"envs":        JSON{},
		"flags": []JSON{
			{
				"flag":  "flag{test-5}",
				"regex": false,
			},
		},
		"hash_domain":   false,
		"hidden":        true,
		"host":          "",
		"image":         "",
		"instance_type": "Static",
		"lifetime":      consts.DefaultConfigs["instance-lifetime"].Value.(int),
		"max_cpu":       fmt.Sprint(consts.DefaultConfigs["instance-max-cpu"].Value),
		"max_memory":    consts.DefaultConfigs["instance-max-memory"].Value.(int),
		"max_points":    500,
		"name":          "chall-5",
		"port":          0,
		"renewable":     false,
		"score_type":    "Static",
		"tags": []string{
			"tag-5",
		},
	}

	session.Get(fmt.Sprintf("/challenges/%d", id5), nil, http.StatusOK)
	session.CheckFilteredResponse(expectedHidden, "id", "timestamp")

	expectedDocker := JSON{
		"attachments": []string{},
		"author_tags": []string{
			"author-tag-3",
		},
		"authors": []string{
			"author1",
		},
		"category":    "cat-1",
		"compose":     "",
		"conn_type":   "HTTP",
		"description": "TEST chall-3 DESC",
		"envs":        JSON{},
		"flags": []JSON{
			{
				"flag":  "flag{test-3}",
				"regex": false,
			},
		},
		"hash_domain":   true,
		"hidden":        false,
		"host":          "chall-3.test.com",
		"image":         "echo-server:latest",
		"instance_type": "Container",
		"lifetime":      consts.DefaultConfigs["instance-lifetime"].Value.(int),
		"max_cpu":       fmt.Sprint(consts.DefaultConfigs["instance-max-cpu"].Value),
		"max_memory":    consts.DefaultConfigs["instance-max-memory"].Value.(int),
		"max_points":    500,
		"name":          "chall-3",
		"port":          1337,
		"renewable":     true,
		"score_type":    "Dynamic",
		"tags": []string{
			"tag-3",
		},
	}

	session.Get(fmt.Sprintf("/challenges/%d", id3), nil, http.StatusOK)
	session.CheckFilteredResponse(expectedDocker, "id", "timestamp")

	session.Post("/instances", JSON{"chall_id": id3}, http.StatusOK)
	body = session.Body()
	if body == nil {
		t.Fatal("Expected instance, got nil")
	}

	expectedInstance := JSON{
		"attachments": []string{},
		"author_tags": []string{
			"author-tag-3",
		},
		"authors": []string{
			"author1",
		},
		"category":    "cat-1",
		"compose":     "",
		"conn_type":   "HTTP",
		"description": "TEST chall-3 DESC",
		"envs":        JSON{},
		"flags": []JSON{
			{
				"flag":  "flag{test-3}",
				"regex": false,
			},
		},
		"hash_domain":   true,
		"hidden":        false,
		"host":          "chall-3.test.com",
		"image":         "echo-server:latest",
		"instance_type": "Container",
		"lifetime":      consts.DefaultConfigs["instance-lifetime"].Value.(int),
		"max_cpu":       fmt.Sprint(consts.DefaultConfigs["instance-max-cpu"].Value),
		"max_memory":    consts.DefaultConfigs["instance-max-memory"].Value.(int),
		"max_points":    500,
		"name":          "chall-3",
		"port":          1337,
		"renewable":     true,
		"score_type":    "Dynamic",
		"tags": []string{
			"tag-3",
		},
	}

	session.Get(fmt.Sprintf("/challenges/%d", id3), nil, http.StatusOK)
	session.CheckFilteredResponse(expectedInstance, "id", "timestamp", "timeout")
}
