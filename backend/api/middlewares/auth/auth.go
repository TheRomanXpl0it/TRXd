package auth

import (
	"trxd/db"
	"trxd/db/sqlc"
	"trxd/utils"
	"trxd/utils/consts"

	"github.com/gofiber/fiber/v2"
)

func IsPlayer(role sqlc.UserRole) bool {
	return role == sqlc.UserRolePlayer || role == sqlc.UserRoleAuthor || role == sqlc.UserRoleAdmin
}

func IsAuthor(role sqlc.UserRole) bool {
	return role == sqlc.UserRoleAuthor || role == sqlc.UserRoleAdmin
}

func IsAdmin(role sqlc.UserRole) bool {
	return role == sqlc.UserRoleAdmin
}

func SelfIsPlayer(c *fiber.Ctx) bool {
	role := c.Locals("role")
	if role == nil {
		return false
	}

	castedRole, ok := role.(sqlc.UserRole)
	if !ok {
		return false
	}

	return IsPlayer(castedRole)
}

func SelfIsAuthor(c *fiber.Ctx) bool {
	role := c.Locals("role")
	if role == nil {
		return false
	}

	castedRole, ok := role.(sqlc.UserRole)
	if !ok {
		return false
	}

	return IsAuthor(castedRole)
}

func SelfIsAdmin(c *fiber.Ctx) bool {
	role := c.Locals("role")
	if role == nil {
		return false
	}

	castedRole, ok := role.(sqlc.UserRole)
	if !ok {
		return false
	}

	return IsAdmin(castedRole)
}

func withUser(c *fiber.Ctx, isAllowed func(sqlc.UserRole) bool) error {
	sess, err := db.Store.Get(c)
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingSession, err)
	}

	uid := sess.Get("uid")
	if uid == nil {
		if isAllowed == nil {
			return c.Next()
		}
		return utils.Error(c, fiber.StatusUnauthorized, consts.Unauthorized)
	}

	user, err := GetUserAuthInfo(c.Context(), uid.(int32))
	if err != nil {
		return utils.Error(c, fiber.StatusInternalServerError, consts.ErrorFetchingUser, err)
	}
	if user == nil || (isAllowed != nil && !isAllowed(user.Role)) {
		return utils.Error(c, fiber.StatusForbidden, consts.Forbidden)
	}

	tid := int32(-1)
	if user.TeamID.Valid {
		tid = user.TeamID.Int32
	}

	c.Locals("uid", uid)
	c.Locals("role", user.Role)
	c.Locals("tid", tid)

	return c.Next()
}

func NoAuth(c *fiber.Ctx) error {
	return withUser(c, nil)
}

func Player(c *fiber.Ctx) error {
	return withUser(c, IsPlayer)
}

func Author(c *fiber.Ctx) error {
	return withUser(c, IsAuthor)
}

func Admin(c *fiber.Ctx) error {
	return withUser(c, IsAdmin)
}

func Team(c *fiber.Ctx) error {
	tid := c.Locals("tid")
	role := c.Locals("role")

	if role == nil ||
		(role.(sqlc.UserRole) == sqlc.UserRolePlayer &&
			(tid == nil || tid.(int32) == -1)) {
		return utils.Error(c, fiber.StatusForbidden, consts.Forbidden)
	}

	return c.Next()
}

func TeamStrict(c *fiber.Ctx) error {
	tid := c.Locals("tid")

	if tid == nil || tid.(int32) == -1 {
		return utils.Error(c, fiber.StatusForbidden, consts.Forbidden)
	}

	return c.Next()
}
