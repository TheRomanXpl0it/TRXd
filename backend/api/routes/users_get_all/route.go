package users_get_all

import (
	"trxd/api/middlewares/auth"
	"trxd/api/middlewares/guards"
	"trxd/db/sqlc"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

type Response struct {
	Total int64      `json:"total"`
	Users []UserData `json:"users"`
}

// @Summary [No Auth] Gets all users
// @Description Requires no privileges.
// @Description Retrieves a list of all users, can be paginated by using the `offset` and `limit` query parameters.
// @Tags users
// @Produce json
// @Param offset query int false "Number of items to skip before starting to collect the result set. Default is 0."
// @Param limit query int false "Number of items to return. Default is 0, which means no limit."
// @Success 200 {object} Response "List of users"
// @Failure 400 {object} models.Error "Possible errors: `Invalid parameter`"
// @Failure 500 {object} models.Error "Possible errors: `Error fetching users`"
// @Router /api/users [get]
func Route(c *fiber.Ctx) error {
	offset, limit, valid, err := guards.QueryPaginationParams(c)
	if !valid {
		return err
	}

	allData := false
	if role := c.Locals("role"); role != nil {
		allData = auth.IsAuthor(role.(sqlc.UserRole))
	}
	totalUsers, usersData, err := GetUsers(c.Context(), allData, int32(offset), int32(limit))
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingUsers, err)
	}

	return c.Status(fiber.StatusOK).JSON(Response{
		Total: totalUsers,
		Users: usersData,
	})
}
