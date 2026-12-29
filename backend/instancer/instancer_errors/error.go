package instancer_errors

import "fmt"

func IsInstanceError(err error) bool {
	switch err.(type) {
	case *InvalidInstanceError, *RaceConditionError, *MaxInstancesError:
		return true
	default:
		return false
	}
}

// InvalidInstanceError represents an error that occurs when an instance is invalid.

type InvalidInstanceError struct {
	Message string
}

func (e *InvalidInstanceError) Error() string {
	return fmt.Sprintf("invalid instance: %s", e.Message)
}

func NewInvalidInstanceError(message string) *InvalidInstanceError {
	return &InvalidInstanceError{Message: message}
}

func IsInvalidInstanceError(err error) bool {
	_, ok := err.(*InvalidInstanceError)
	return ok
}

// RaceConditionError represents an error that occurs when a race condition is detected.

type RaceConditionError struct{}

func (e *RaceConditionError) Error() string {
	return "race condition"
}

func NewRaceConditionError() *RaceConditionError {
	return &RaceConditionError{}
}

func IsRaceConditionError(err error) bool {
	_, ok := err.(*RaceConditionError)
	return ok
}

// MaxInstancesError represents an error that occurs when the maximum number of instances is reached.

type MaxInstancesError struct{}

func (e *MaxInstancesError) Error() string {
	return "maximum instances reached"
}

func NewMaxInstancesError() *MaxInstancesError {
	return &MaxInstancesError{}
}

func IsMaxInstancesError(err error) bool {
	_, ok := err.(*MaxInstancesError)
	return ok
}
