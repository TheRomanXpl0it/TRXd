package challenges_delete

import (
	"trxd/api/middlewares/guards"
	"trxd/api/routes/attachments_delete"
	"trxd/db"
	"trxd/instancer"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

type Data struct {
	ChallID *int32 `json:"chall_id" validate:"required,id"`
}

// @Summary [Author+] Deletes a challenge
// @Description Requires **Author** privileges or higher.
// @Description Deletes a challenge with the provided ID.
// @Tags challenges
// @Accept json
// @Produce json
// @Param data body Data true "all fields are required"
// @Success 200
// @Failure 400 {object} models.Error "Possible errors: `Invalid JSON format` | `Missing required fields` | `ChallID must be at least 0`"
// @Failure 409 {object} models.Error "Possible errors: `Error deleting challenge: challenge has attachments left` | `Error deleting challenge: challenge has active instances`"
// @Failure 500 {object} models.Error "Possible errors: `Error deleting instances` | `Error deleting attachments` | `Error deleting challenge`"
// @Router /api/challenges [delete]
func Route(c *fiber.Ctx) error {
	var data Data
	valid, err := guards.BodyParserAndValidate(c, &data)
	if !valid {
		return err
	}

	ctx := c.Context()
	challID := *data.ChallID

	tx, err := db.BeginTx(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	err = instancer.DeleteAllChallengeInstances(ctx, tx, challID)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorDeletingInstances, err)
	}

	err = attachments_delete.DeleteAllAttachments(ctx, tx, challID)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorDeletingAttachments, err)
	}

	deleteErr, err := DeleteChallenge(ctx, tx, challID)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorDeletingChallenge, err)
	}
	if deleteErr != "" {
		return utils.Error(c, fiber.StatusConflict, deleteErr)
	}

	err = tx.Commit()
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorDeletingChallenge, err)
	}

	return c.SendStatus(fiber.StatusOK)
}
