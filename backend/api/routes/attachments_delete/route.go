package attachments_delete

import (
	"context"
	"errors"
	"fmt"
	"os"
	"trxd/api/middlewares/guards"
	"trxd/db"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

type Data struct {
	ChallID *int32    `json:"chall_id" validate:"required,id"`
	Names   *[]string `json:"names" validate:"required,attachments"`
}

// @Summary [Author+] Deletes attachments for a challenge
// @Description Requires **Author** privileges or higher.
// @Description Deletes attachments for an existing challenge with the provided names.
// @Tags attachments
// @Accept json
// @Produce json
// @Param data body Data true "all fields are required"
// @Success 200
// @Failure 400 {object} models.Error "Possible errors: `Invalid JSON format` | `Missing required fields` | `ChallID must be at least 0` | `Names[i] must not exceed 128`"
// @Failure 404 {object} models.Error "Possible errors: `Attachment not found`"
// @Failure 500 {object} models.Error "Possible errors: `Error fetching attachment` | `Error deleting attachments`"
// @Router /api/attachments [delete]
func Route(c *fiber.Ctx) error {
	var data Data
	valid, err := guards.BodyParserAndValidate(c, &data)
	if !valid {
		return err
	}

	challID := *data.ChallID

	hashes := make([]string, 0, len(*data.Names))
	for _, name := range *data.Names {
		hash, err := GetAttachmentHash(c.Context(), challID, name)
		if err != nil {
			return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingAttachment, err)
		}
		if hash == "" {
			return utils.Error(c, fiber.StatusNotFound, consts.AttachmentNotFound)
		}

		hashes = append(hashes, hash)
	}

	err = DeleteAttachments(c.Context(), challID, *data.Names, hashes)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorDeletingAttachments, err)
	}

	return c.SendStatus(fiber.StatusOK)
}

func DeleteAttachments(ctx context.Context, challID int32, names []string, hashes []string) error {
	if len(names) != len(hashes) {
		return errors.New("names and hashes must have the same length")
	}

	for i, name := range names {
		tx, err := db.BeginTx(ctx)
		if err != nil {
			return err
		}
		defer tx.Rollback()

		err = DBDeleteAttachment(ctx, challID, name)
		if err != nil {
			return err
		}

		err = os.RemoveAll(fmt.Sprintf("attachments/%d/%s", challID, hashes[i]))
		if err != nil {
			return err
		}

		err = tx.Commit()
		if err != nil {
			return err
		}
	}

	return nil
}

func DeleteAllAttachments(ctx context.Context, tx *db.Tx, challID int32) error {
	err := DeleteAllChallengeAttachments(ctx, tx, challID)
	if err != nil {
		return err
	}

	err = os.RemoveAll(fmt.Sprintf("attachments/%d", challID))
	if err != nil {
		return err
	}

	return nil
}
