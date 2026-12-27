package users_get

import (
	"trxd/api/middlewares/auth"
	"trxd/api/middlewares/guards"
	"trxd/db/sqlc"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

// @Summary [No Auth] Gets all user details by ID
// @Description Requires no privileges.
// @Description Retrieves all user details by ID.
// @Tags users
// @Produce json
// @Param id path int true "User ID"
// @Success 200 {object} UserData "Gets all user details by ID, the nullable fileds are only returned if the user is itself, if you are an admin"
// @Failure 400 {object} models.Error "Possible errors: `Invalid user ID, must be non negative` | `id must be at least 0`"
// @Failure 404 {object} models.Error "Possible errors: `User not found`"
// @Failure 500 {object} models.Error "Possible errors: `Error fetching user`"
// @Router /api/users/:id [get]
func Route(c *fiber.Ctx) error {
	userID, ok, err := guards.IDParamAndValidate(c, consts.InvalidUserID)
	if !ok {
		return err
	}

	allData := false
	if uid := c.Locals("uid"); uid != nil {
		allData = uid.(int32) == int32(userID)
	}
	if role := c.Locals("role"); !allData && role != nil {
		allData = auth.IsAdmin(role.(sqlc.UserRole))
	}

	userData, err := GetUser(c.Context(), int32(userID), allData)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingUser, err)
	}
	if userData == nil {
		return utils.Error(c, fiber.StatusNotFound, consts.UserNotFound)
	}

	return c.Status(fiber.StatusOK).JSON(userData)
}
