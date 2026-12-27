package guards

import (
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

func ChallengeExists(c *fiber.Ctx, challID int32) (bool, error) {
	exists, err := dbChallengeExists(c.Context(), challID)
	if err != nil {
		return false, utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingChallenge, err)
	}

	if !exists {
		return false, utils.Error(c, fiber.StatusNotFound, consts.ChallengeNotFound)
	}

	return true, nil
}
