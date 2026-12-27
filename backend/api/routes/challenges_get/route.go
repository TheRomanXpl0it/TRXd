package challenges_get

import (
	"trxd/api/middlewares/guards"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

// @Summary [Author+] Gets challenge details
// @Description Retrieves all challenge details.
// @Tags challenges
// @Produce json
// @Param id path int true "Challenge ID"
// @Success 200 {object} Chall "all the challenge details are included except the solves"
// @Failure 400 {object} models.Error "Possible errors: `Invalid challenge ID, must be non negative` | `id must be at least 0`"
// @Failure 404 {object} models.Error "Possible errors: `Challenge not found`"
// @Failure 500 {object} models.Error "Possible errors: `Error fetching challenge`"
// @Router /api/challenges/:id [get]
func Route(c *fiber.Ctx) error {
	challID, ok, err := guards.IDParamAndValidate(c, consts.InvalidChallengeID)
	if !ok {
		return err
	}

	challenge, err := GetChallenge(c.Context(), challID)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingChallenge, err)
	}
	if challenge == nil {
		return utils.Error(c, fiber.StatusNotFound, consts.ChallengeNotFound)
	}

	return c.Status(fiber.StatusOK).JSON(challenge)
}
