package teams_get

import (
	"trxd/api/middlewares/auth"
	"trxd/api/middlewares/guards"
	"trxd/db/sqlc"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

// @Summary [No Auth] Gets all team details by ID
// @Description Requires no privileges.
// @Description Retrieves all team details by ID.
// @Tags teams
// @Produce json
// @Param id path int true "Team ID"
// @Success 200 {object} TeamData "Gets all team details by ID, the nullable fileds are only returned if the team is the user itself, if you are an admin or if the user is in user-mode (depends on the field)"
// @Failure 400 {object} models.Error "Possible errors: `Invalid team ID, must be non negative` | `id must be at least 0`"
// @Failure 404 {object} models.Error "Possible errors: `Team not found`"
// @Failure 500 {object} models.Error "Possible errors: `Error fetching team`"
// @Router /api/teams/:id [get]
func Route(c *fiber.Ctx) error {
	teamID, ok, err := guards.IDParamAndValidate(c, consts.InvalidTeamID)
	if !ok {
		return err
	}

	allData := false
	if tid := c.Locals("tid"); tid != nil {
		allData = tid.(int32) == int32(teamID)
	}
	if role := c.Locals("role"); !allData && role != nil {
		allData = auth.IsAdmin(role.(sqlc.UserRole))
	}

	teamData, err := GetTeam(c.Context(), int32(teamID), allData)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingTeam, err)
	}
	if teamData == nil {
		return utils.Error(c, fiber.StatusNotFound, consts.TeamNotFound)
	}

	return c.Status(fiber.StatusOK).JSON(teamData)
}
