package categories_update_test

import (
	"net/http"
	"strings"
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
		testBody:         JSON{"name": "test"},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(consts.MissingRequiredFields),
	},
	{
		testBody:         JSON{"name": "test", "new_name": ""},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(consts.MissingRequiredFields),
	},
	{
		testBody:         JSON{"name": strings.Repeat("a", consts.MaxCategoryLen+1), "new_name": "AAA"},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(test_utils.Format(consts.MaxError, "Name", consts.MaxCategoryLen)),
	},
	{
		testBody:         JSON{"name": "test", "new_name": strings.Repeat("a", consts.MaxCategoryLen+1)},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(test_utils.Format(consts.MaxError, "NewName", consts.MaxCategoryLen)),
	},
	{
		testBody:         JSON{"name": "test", "new_name": "test"},
		expectedStatus:   http.StatusBadRequest,
		expectedResponse: errorf(test_utils.Format(consts.NeEqualError, "NewName", "Name")),
	},
	{
		testBody:         JSON{"name": "test", "new_name": "AAA"},
		expectedStatus:   http.StatusNotFound,
		expectedResponse: errorf(consts.CategoryNotFound),
	},
	{
		testBody:       JSON{"name": "cat-1", "new_name": "category-1"},
		expectedStatus: http.StatusOK,
	},
	{
		testBody:         JSON{"name": "cat-1", "new_name": "category-1"},
		expectedStatus:   http.StatusNotFound,
		expectedResponse: errorf(consts.CategoryNotFound),
	},
	{
		testBody:       JSON{"name": "category-1", "new_name": "challs-1"},
		expectedStatus: http.StatusOK,
	},
}

func TestRoute(t *testing.T) {
	app := api.SetupApp(t.Context())
	defer api.Shutdown(app)

	test_utils.RegisterUser(t, "author", "author@test.test", "authorpass", sqlc.UserRoleAuthor)

	session := test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Get("/scoreboard", nil, http.StatusOK)
	badges := Json(List(Json(session.Body())["teams"])[0])["badges"]
	cat_1_badge_old := List(badges)[0].(string)

	for _, test := range testData {
		session := test_utils.NewApiTestSession(t, app)
		session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
		session.Patch("/categories", test.testBody, test.expectedStatus)
		session.CheckResponse(test.expectedResponse)
	}

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Get("/scoreboard", nil, http.StatusOK)

	badges = Json(List(Json(session.Body())["teams"])[0])["badges"]
	if len(List(badges)) != 1 {
		t.Fatalf("Unexpected number of badges: expected 1, got %d", len(List(badges)))
	}

	cat_1_badge_new := List(badges)[0].(string)
	if cat_1_badge_old == cat_1_badge_new || cat_1_badge_new != "challs-1" {
		t.Fatalf("Badge name did not update correctly: old: %s, new: %s", cat_1_badge_old, cat_1_badge_new)
	}

	session = test_utils.NewApiTestSession(t, app)
	session.Post("/login", JSON{"email": "author@test.test", "password": "authorpass"}, http.StatusOK)
	session.Get("/challenges", nil, http.StatusOK)
	body := session.Body()

	count_cat_1 := 0
	count_challs_1 := 0
	for _, chall := range List(body) {
		switch Json(chall)["category"] {
		case "cat-1":
			count_cat_1++
		case "challs-1":
			count_challs_1++
		}
	}

	if count_cat_1 != 0 && count_challs_1 != 3 {
		t.Fatalf("Unexpected challenge counts: cat-1: %d, challs-1: %d", count_cat_1, count_challs_1)
	}
}
