package categories_delete

import (
	"trxd/api/middlewares/guards"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

type Data struct {
	Name string `json:"name" validate:"required,category_name"`
}

// @Summary [Author+] Deletes a category
// @Description Requires **Author** privileges or higher.
// @Description Deletes an existing category with the provided name.
// @Tags categories
// @Accept json
// @Produce json
// @Param data body Data true "all fields are required"
// @Success 200
// @Failure 400 {object} models.Error "Possible errors: `Invalid JSON format` | `Missing required fields` | `Name must not exceed 32`"
// @Failure 500 {object} models.Error "Possible errors: `Error deleting category`"
// @Router /api/categories [delete]
func Route(c *fiber.Ctx) error {
	var data Data
	valid, err := guards.BodyParserAndValidate(c, &data)
	if !valid {
		return err
	}

	err = DeleteCategory(c.Context(), data.Name)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorDeletingCategory, err)
	}

	return c.SendStatus(fiber.StatusOK)
}
