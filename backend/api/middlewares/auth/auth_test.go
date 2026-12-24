package auth_test

import (
	"net/http"
	"testing"
	"trxd/api"
	"trxd/db/sqlc"
	"trxd/utils/test_utils"
)

type JSON map[string]any

func TestMain(m *testing.M) {
	test_utils.Main(m)
}

var testAuthMiddlewares = []struct {
	method           string
	endpoint         string
	expectedStatuses []int
}{
	{
		method:           http.MethodPost,
		endpoint:         "/login",
		expectedStatuses: []int{http.StatusBadRequest, http.StatusForbidden, http.StatusForbidden, http.StatusForbidden, http.StatusForbidden, http.StatusForbidden},
	},
	{
		method:           http.MethodGet,
		endpoint:         "/info",
		expectedStatuses: []int{http.StatusOK, http.StatusOK, http.StatusOK, http.StatusOK, http.StatusOK, http.StatusOK},
	},
	{
		method:           http.MethodGet,
		endpoint:         "/challenges",
		expectedStatuses: []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusOK, http.StatusOK, http.StatusOK, http.StatusOK},
	},
	{
		method:           http.MethodPost,
		endpoint:         "/teams/register",
		expectedStatuses: []int{http.StatusUnauthorized, http.StatusBadRequest, http.StatusBadRequest, http.StatusBadRequest, http.StatusBadRequest, http.StatusBadRequest},
	},
	{
		method:           http.MethodPost,
		endpoint:         "/submissions",
		expectedStatuses: []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusBadRequest, http.StatusForbidden, http.StatusForbidden, http.StatusBadRequest},
	},
	{
		method:           http.MethodPost,
		endpoint:         "/categories",
		expectedStatuses: []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusForbidden, http.StatusBadRequest, http.StatusBadRequest, http.StatusBadRequest},
	},
	{
		method:           http.MethodPatch,
		endpoint:         "/configs",
		expectedStatuses: []int{http.StatusUnauthorized, http.StatusForbidden, http.StatusForbidden, http.StatusForbidden, http.StatusBadRequest, http.StatusBadRequest},
	},
}

func TestAuthMiddlewares(t *testing.T) {
	app := api.SetupApp(t.Context())
	defer api.Shutdown(app)

	users := [6]*sqlc.User{}
	users[1] = test_utils.RegisterUser(t, "player", "player@test.test", "testpass", sqlc.UserRolePlayer)
	users[2] = test_utils.RegisterUser(t, "team_player", "team_player@test.test", "testpass", sqlc.UserRolePlayer)
	test_utils.RegisterTeam(t, "team_player", "testpass", users[2].ID)
	users[3] = test_utils.RegisterUser(t, "author", "author@test.test", "testpass", sqlc.UserRoleAuthor)
	users[4] = test_utils.RegisterUser(t, "admin", "admin@test.test", "testpass", sqlc.UserRoleAdmin)
	users[5] = test_utils.RegisterUser(t, "team_admin", "team_admin@test.test", "testpass", sqlc.UserRoleAdmin)
	test_utils.RegisterTeam(t, "team_admin", "testpass", users[5].ID)

	for _, test := range testAuthMiddlewares {
		for j, user := range users {
			session := test_utils.NewApiTestSession(t, app)
			if user != nil {
				session.Post("/login", JSON{"email": user.Email, "password": "testpass"}, http.StatusOK)
			}
			session.Request(test.method, test.endpoint, nil, test.expectedStatuses[j])
		}
	}
}
