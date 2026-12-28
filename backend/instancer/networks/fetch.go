package networks

import (
	"context"
	"trxd/instancer/containers"

	"github.com/moby/moby/api/types/network"
	"github.com/moby/moby/client"
)

func FetchNetwork(ctx context.Context, name string) ([]network.Summary, error) {
	res, err := containers.Cli.NetworkList(ctx, client.NetworkListOptions{
		Filters: make(client.Filters).Add("name", name),
	})
	if err != nil {
		return nil, err
	}

	return res.Items, nil
}
