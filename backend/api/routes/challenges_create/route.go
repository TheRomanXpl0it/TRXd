package challenges_create

import (
	"trxd/utils"
	"trxd/utils/consts"
	"trxd/validator"

	"github.com/gofiber/fiber/v2"
	"github.com/lib/pq"
)

type Data struct {
	Name      string `json:"name" validate:"required,challenge_name"`
	Category  string `json:"category" validate:"required,category_name"`
	MaxPoints int32  `json:"max_points" validate:"required,challenge_max_points"`
}

// @Summary [Author+] Creates a new challenge
// @Description Requires **Author** privileges or higher.
// @Description Creates a new challenge with the provided details.
// @Tags challenges
// @Accept json
// @Produce json
// @Param data body Data true "all fields are required except **description**"
// @Success 200
// @Failure 400 {object} models.Error "Possible errors: `Invalid JSON format` | `Missing required fields` | `Name must not exceed 32` | `Category must not exceed 32` | `MaxPoints must be at least 0`"
// @Failure 404 {object} models.Error "Possible errors: `Category not found`"
// @Failure 409 {object} models.Error "Possible errors: `Challenge already exists`"
// @Failure 500 {object} models.Error "Possible errors: `Error creating challenge`"
// @Router /api/challenges [post]
func Route(c *fiber.Ctx) error {
	var data Data
	if err := c.BodyParser(&data); err != nil {
		return utils.Error(c, fiber.StatusBadRequest, consts.InvalidJSON)
	}

	valid, err := validator.Struct(c, data)
	if err != nil || !valid {
		return err
	}

	_, err = CreateChallenge(c.Context(), data.Name, data.Category, data.MaxPoints)
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			switch pqErr.Code {
			case consts.PGForeignKeyViolation:
				return utils.Error(c, fiber.StatusNotFound, consts.CategoryNotFound)
			case consts.PGUniqueViolation:
				return utils.Error(c, fiber.StatusConflict, consts.ChallengeAlreadyExists)
			}
		}
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorCreatingChallenge, err)
	}

	return c.SendStatus(fiber.StatusOK)
}
