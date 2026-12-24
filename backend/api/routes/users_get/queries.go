package users_get

import (
	"context"
	"database/sql"
	"time"
	"trxd/api/middlewares"
	"trxd/db"
	"trxd/db/sqlc"
)

type UserData struct {
	ID                      int32                                `json:"id"`
	Name                    string                               `json:"name"`
	Email                   string                               `json:"email,omitempty"`
	Role                    string                               `json:"role,omitempty"`
	Score                   int32                                `json:"score"`
	Country                 string                               `json:"country"`
	TeamID                  *int32                               `json:"team_id"`
	JoinedAt                *time.Time                           `json:"joined_at,omitempty"`
	Solves                  []sqlc.GetUserSolvesRow              `json:"solves,omitempty"`
	TotalCategoryChallenges []sqlc.GetTotalCategoryChallengesRow `json:"total_category_challenges,omitempty"`
}

func GetVUserByID(ctx context.Context, userID int32) (*sqlc.VUser, error) {
	user, err := db.Sql.GetVUserByID(ctx, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}

	return &user, nil
}

func GetUserSolves(ctx context.Context, userID int32) ([]sqlc.GetUserSolvesRow, error) {
	solves, err := db.Sql.GetUserSolves(ctx, userID)
	if err != nil {
		if err == sql.ErrNoRows {
			return []sqlc.GetUserSolvesRow{}, nil
		}
		return nil, err
	}

	return solves, nil
}

func GetUser(ctx context.Context, id int32, admin bool) (*UserData, error) {
	data := UserData{}

	user, err := GetVUserByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if user == nil {
		return nil, nil
	}

	if !admin && middlewares.IsAuthor(user.Role) {
		return nil, nil
	}

	data.ID = user.ID
	data.Name = user.Name
	if admin {
		data.Email = user.Email
		data.Role = string(user.Role)
		data.JoinedAt = &user.CreatedAt
	}
	data.Score = user.Score
	if user.Country.Valid {
		data.Country = user.Country.String
	}

	data.TeamID = nil
	if user.TeamID.Valid {
		data.TeamID = &user.TeamID.Int32
	}

	data.Solves, err = GetUserSolves(ctx, user.ID)
	if err != nil {
		return nil, err
	}

	data.TotalCategoryChallenges, err = db.GetTotalCategoryChallenges(ctx)
	if err != nil {
		return nil, err
	}

	return &data, nil
}
