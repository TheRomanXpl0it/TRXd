package validator

import (
	"strconv"
	"unicode"

	"github.com/go-playground/validator/v10"
)

const MaxCPU = 1_000_000

func validCountry(fl validator.FieldLevel) bool {
	value := fl.Field().String()
	if value == "" {
		return true
	}
	err := validate.Var(value, "iso3166_1_alpha3")
	return err == nil
}

func validCPU(fl validator.FieldLevel) bool {
	value := fl.Field().String()
	res, err := strconv.ParseFloat(value, 32)
	if err != nil {
		return false
	}

	return 0.0 <= res && res <= MaxCPU
}

func validString(fl validator.FieldLevel) bool {
	value := fl.Field().String()

	for _, r := range value {
		switch {
		case r == ' ':
			continue
		case unicode.IsControl(r):
			return false
		case unicode.In(r, unicode.Cf, unicode.Zl, unicode.Zp):
			return false
		case unicode.IsSpace(r):
			return false
		}
	}

	return true
}
