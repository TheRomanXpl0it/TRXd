package consts

import (
	"trxd/db/sqlc"
)

const Name = "TRXd"

const NetworkExternal = "trxd-shared-external"
const NetworkInternal = "trxd-shared-internal"

var Roles = []sqlc.UserRole{sqlc.UserRolePlayer, sqlc.UserRoleAuthor, sqlc.UserRoleAdmin}
var RolesStr = []string{string(sqlc.UserRolePlayer), string(sqlc.UserRoleAuthor), string(sqlc.UserRoleAdmin)}
var InstanceTypes = []sqlc.InstanceType{sqlc.InstanceTypeStatic, sqlc.InstanceTypeContainer, sqlc.InstanceTypeCompose}
var InstanceTypesStr = []string{string(sqlc.InstanceTypeStatic), string(sqlc.InstanceTypeContainer), string(sqlc.InstanceTypeCompose)}
var ScoreTypes = []sqlc.ScoreType{sqlc.ScoreTypeStatic, sqlc.ScoreTypeDynamic}
var ScoreTypesStr = []string{string(sqlc.ScoreTypeStatic), string(sqlc.ScoreTypeDynamic)}
var ConnTypes = []sqlc.ConnType{sqlc.ConnTypeTCP, sqlc.ConnTypeHTTP, sqlc.ConnTypeHTTPS}
var ConnTypesStr = []string{string(sqlc.ConnTypeTCP), string(sqlc.ConnTypeHTTP), string(sqlc.ConnTypeHTTPS)}

const (
	PGForeignKeyViolation          = "23503"
	PGUniqueViolation              = "23505"
	PGObjectAlreadyExists          = "42710"
	PGDatabaseAccessedByOtherUsers = "55006"

	PGCustomCode                = "P0001"
	PGCustomMaxInstancesReached = "Team has reached the maximum number of instances"
)

const (
	MaxAttachmentNameLen = 128
	MaxBioLen            = 10240
	MaxCategoryLen       = 32
	MaxChallDescLen      = 10240
	MaxChallNameLen      = 128
	MaxEmailLen          = 256
	MaxFlagLen           = 256
	MaxImageLen          = 1024
	MaxUserNameLen       = 64
	MaxTeamNameLen       = 64
	MaxPasswordLen       = 64
	MaxPort              = 65535
	MaxAuthorNameLen     = 64
	MaxTagNameLen        = 32
	MinPasswordLen       = 8
	MinPort              = 0
)

const (
	Unauthorized        = "Unauthorized"
	Forbidden           = "Forbidden"
	NotFound            = "Not Found"
	InternalServerError = "Internal Server Error"

	AlreadyAnActiveInstance = "Already an active instance"
	AlreadyInTeam           = "Already in a team"
	AlreadyLoggedIn         = "Already logged in"
	AlreadyRegistered       = "Already registered"

	ChallengeInstanceNotRenewable = "Challenge instance is not renewable"
	ChallengeNotInstanciable      = "Challenge is not instanciable"

	DisabledRegistrations = "Registrations are disabled"

	ErrorBeginningTransaction        = "Error beginning transaction"
	ErrorChallengeHasActiveInstances = "Error deleting challenge: challenge has active instances"
	ErrorChallengeHasAttachmentsLeft = "Error deleting challenge: challenge has attachments left"
	ErrorChangingUserRole            = "Error changing user role"
	ErrorCommittingTransaction       = "Error committing transaction"
	ErrorCreatingAttachments         = "Error creating attachments"
	ErrorCreatingAttachmentsDir      = "Error creating attachments directory"
	ErrorCreatingCategory            = "Error creating category"
	ErrorCreatingChallenge           = "Error creating challenge"
	ErrorCreatingFlag                = "Error creating flag"
	ErrorCreatingInstance            = "Error creating instance"
	ErrorDeletingAttachments         = "Error deleting attachments"
	ErrorDeletingCategory            = "Error deleting category"
	ErrorDeletingChallenge           = "Error deleting challenge"
	ErrorDeletingFlag                = "Error deleting flag"
	ErrorDeletingInstance            = "Error deleting instance"
	ErrorDeletingInstances           = "Error deleting instances"
	ErrorDestroyingSession           = "Error destroying session"
	ErrorDeletingSubmission          = "Error deleting submission"
	ErrorFetchingAttachment          = "Error fetching attachment"
	ErrorFetchingCategories          = "Error fetching categories"
	ErrorFetchingCategory            = "Error fetching category"
	ErrorFetchingChallenge           = "Error fetching challenge"
	ErrorFetchingChallenges          = "Error fetching challenges"
	ErrorFetchingConfig              = "Error fetching configuration"
	ErrorFetchingConfigs             = "Error fetching configurations"
	ErrorFetchingInstance            = "Error fetching instance"
	ErrorFetchingInstances           = "Error fetching instances"
	ErrorFetchingScoreboard          = "Error fetching scoreboard"
	ErrorFetchingScoreboardGraph     = "Error fetching scoreboard graph"
	ErrorFetchingSession             = "Error fetching session"
	ErrorFetchingStats               = "Error fetching stats"
	ErrorFetchingSubmissions         = "Error fetching submissions"
	ErrorFetchingTeam                = "Error fetching team"
	ErrorFetchingTeams               = "Error fetching teams"
	ErrorFetchingUser                = "Error fetching user"
	ErrorFetchingUsers               = "Error fetching users"
	ErrorGeneratingPassword          = "Error generating random password"
	ErrorHashingFile                 = "Error hashing file"
	ErrorInitializingEmailClient     = "Error initializing email client"
	ErrorJoiningTeam                 = "Error joining team"
	ErrorLoggingIn                   = "Error logging in"
	ErrorParsingTime                 = "Error parsing time"
	ErrorRegeneratingSession         = "Error regenerating session"
	ErrorRegisteringTeam             = "Error registering team"
	ErrorRegisteringUser             = "Error registering user"
	ErrorResettingTeamPassword       = "Error resetting team password"
	ErrorResettingUserPassword       = "Error resetting user password"
	ErrorSavingFile                  = "Error saving file"
	ErrorSavingSession               = "Error saving session"
	ErrorSendingVerificationEmail    = "Error sending verification email"
	ErrorSigningVerificationToken    = "Error signing verification token"
	ErrorSubmittingFlag              = "Error submitting flag"
	ErrorUpdatingCategory            = "Error updating category"
	ErrorUpdatingChallenge           = "Error updating challenge"
	ErrorUpdatingConfig              = "Error updating configuration"
	ErrorUpdatingFlag                = "Error updating flag"
	ErrorUpdatingInstance            = "Error updating instance"
	ErrorUpdatingTeam                = "Error updating team"
	ErrorUpdatingUser                = "Error updating user"

	InvalidCategoryNewName  = "Invalid category new name"
	InvalidChallengeID      = "Invalid challenge ID, must be non negative"
	InvalidCountry          = "Invalid country code, must be ISO3166-1 alpha-3"
	InvalidCredentials      = "Invalid email or password"
	InvalidDomain           = "Invalid domain"
	InvalidEmailExpiration  = "Invalid email expiration"
	InvalidEmail            = "Invalid email format"
	InvalidEnvs             = "Invalid environment variables"
	InvalidFilePath         = "Invalid file path"
	InvalidFormData         = "Invalid form data"
	InvalidHttpUrl          = "Invalid http(s) url"
	InvalidJSON             = "Invalid JSON format"
	InvalidJWT              = "invalid JWT"
	InvalidJWTSecret        = "invalid JWT secret"
	InvalidMaxCpu           = "Invalid Max CPU, must be a non-negative 32-bit float"
	InvalidMultipartForm    = "Invalid multipart form"
	InvalidName             = "Invalid name"
	InvalidParam            = "Invalid parameter"
	InvalidRole             = "Invalid role"
	InvalidSigningAlgorithm = "invalid signing algorithm"
	InvalidSigningMethod    = "invalid signing method"
	InvalidTeamCredentials  = "Invalid name or password"
	InvalidTeamID           = "Invalid team ID, must be non negative"
	InvalidToken            = "invalid token"
	InvalidUserID           = "Invalid user ID, must be non negative"

	MaxError     = "{0} must not exceed {1}"
	MinError     = "{0} must be at least {1}"
	NeEqualError = "{0} must be different from {1}"
	OneOfError   = "{0} must be one of: {1}"
	UniqueError  = "{0} must be unique"

	AttachmentAlreadyExists    = "Attachment already exists"
	CategoryAlreadyExists      = "Category already exists"
	ChallengeAlreadyExists     = "Challenge already exists"
	ChallengeAlreadySolved     = "Challenge already solved"
	ChallengeNameAlreadyExists = "Challenge name already exists"
	FlagAlreadyExists          = "Flag already exists"
	NameAlreadyTaken           = "Name already taken"
	TeamAlreadyExists          = "Team already exists"
	UserAlreadyExists          = "User already exists"

	AttachmentNotFound = "Attachment not found"
	CategoryNotFound   = "Category not found"
	ChallengeNotFound  = "Challenge not found"
	ConfigNotFound     = "Configuration not found"
	InstanceNotFound   = "Instance not found"
	TeamNotFound       = "Team not found"
	UserNotFound       = "User not found"

	MissingLifetime           = "global lifetime is missing"
	MissingRequiredFields     = "Missing required fields"
	MissingComposeFile        = "Missing compose file"
	MissingContainerImage     = "Missing container image"
	MissingInternalPort       = "Missing internal port"
	NoDataToUpdate            = "No data provided to update"
	NotLoggedIn               = "Not logged in"
	NotStartedYet             = "Not started yet"
	AlreadyEnded              = "Already ended"
	EmailClientNotInitialized = "email client is not initialized"

	MaxInstancesReached = "Maximum number of instances reached"

	VerificationAlreadySent = "verification email already sent recently"
)
