package challenges_delete

import (
	"context"
	"strings"
	"trxd/db"
	"trxd/utils/consts"

	"github.com/lib/pq"
)

func DeleteChallenge(ctx context.Context, tx *db.Tx, challID int32) (string, error) {
	err := tx.Queries.DeleteChallenge(ctx, challID)
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok {
			if pqErr.Code == consts.PGForeignKeyViolation {
				msg := pqErr.Message
				switch {
				case strings.Contains(msg, "attachments"):
					return consts.ErrorChallengeHasAttachmentsLeft, nil
				case strings.Contains(msg, "instances"):
					return consts.ErrorChallengeHasActiveInstances, nil
				}
			}
		}
		return "", err
	}

	return "", nil
}
