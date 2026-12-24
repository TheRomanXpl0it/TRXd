package attachments

import (
	"strconv"
	"strings"
	"trxd/api/middlewares/auth"
	"trxd/db/sqlc"
	"trxd/utils"
	"trxd/utils/consts"
	"trxd/validator"

	"github.com/gofiber/fiber/v2"
)

func Middleware(c *fiber.Ctx) error {
	path := strings.Split(c.Path(), "/")
	if len(path) != 5 || // "" + "attachments" + "{chall_id}" + "{file_hash}" + "{file_name}"
		len(path[2]) == 0 || // chall_id
		len(path[3]) == 0 || // file_hash
		len(path[4]) == 0 { // file_name
		return utils.Error(c, fiber.StatusNotFound, consts.NotFound)
	}

	challID, err := strconv.Atoi(path[2])
	if err != nil {
		return utils.Error(c, fiber.StatusNotFound, consts.NotFound)
	}

	valid, err := validator.Var(c, challID, "id")
	if err != nil || !valid {
		return utils.Error(c, fiber.StatusNotFound, consts.NotFound)
	}

	completePath := "/" + path[3] + "/" + path[4]
	role := c.Locals("role").(sqlc.UserRole)

	res, err := GetHiddenAndAttachments(c.Context(), int32(challID))
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.InternalServerError, err)
	}
	if res == nil || // challenge not found
		(res.Hidden && !auth.IsAuthor(role)) || // hidden challenge and not author/admin
		!utils.In(completePath, res.Attachments) { // attachment not found in the attachments list
		return utils.Error(c, fiber.StatusNotFound, consts.NotFound)
	}

	return c.Next()
}
