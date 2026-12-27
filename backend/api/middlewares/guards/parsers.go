package guards

import (
	"math"
	"trxd/utils"
	"trxd/utils/consts"
	"trxd/validator"

	"github.com/gofiber/fiber/v2"
)

func BodyParserAndValidate(c *fiber.Ctx, data any) (bool, error) {
	if err := c.BodyParser(data); err != nil {
		return false, utils.Error(c, fiber.StatusBadRequest, consts.InvalidJSON)
	}

	valid, err := validator.Struct(c, data)
	if !valid {
		return false, err
	}

	return true, nil
}

func IDParamAndValidate(c *fiber.Ctx, errorMsg string) (int32, bool, error) {
	IDInt, err := c.ParamsInt("id")
	if err != nil {
		return 0, false, utils.Error(c, fiber.StatusBadRequest, errorMsg)
	}

	id := int32(IDInt)

	valid, err := validator.Var(c, id, "id")
	if !valid {
		return 0, false, err
	}

	return id, true, nil
}

func QueryPaginationParams(c *fiber.Ctx) (int32, int32, bool, error) {
	offset := c.QueryInt("offset", 0)
	if offset < 0 || offset > math.MaxInt32 {
		return 0, 0, false, utils.Error(c, fiber.StatusBadRequest, consts.InvalidParam)
	}

	limit := c.QueryInt("limit", 0)
	if limit < 0 || limit > math.MaxInt32 {
		return 0, 0, false, utils.Error(c, fiber.StatusBadRequest, consts.InvalidParam)
	}

	return int32(offset), int32(limit), true, nil
}
