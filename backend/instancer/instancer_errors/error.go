package instancer_errors

import "fmt"

func IsInstanceError(err error) bool {
	switch err.(type) {
	case *InvalidInstanceError, *RaceConditionError, *PortConflictError, *MaxInstancesError:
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

// RaceConditionError represents an error that occurs when a race condition is detected.

type RaceConditionError struct{}

func (e *RaceConditionError) Error() string {
	return "race condition"
}

func NewRaceConditionError() *RaceConditionError {
	return &RaceConditionError{}
}

// PortConflictError represents an error that occurs when a port conflict is detected.

type PortConflictError struct{}

func (e *PortConflictError) Error() string {
	return "port conflict"
}

func NewPortConflictError() *PortConflictError {
	return &PortConflictError{}
}

// MaxInstancesError represents an error that occurs when the maximum number of instances is reached.

type MaxInstancesError struct{}

func (e *MaxInstancesError) Error() string {
	return "maximum instances reached"
}

func NewMaxInstancesError() *MaxInstancesError {
	return &MaxInstancesError{}
}
