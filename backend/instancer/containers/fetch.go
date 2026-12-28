package containers

import (
	"context"
	"fmt"

	"github.com/moby/moby/client"
)

func FetchContainerByName(ctx context.Context, name string) (string, error) {
	res, err := Cli.ContainerList(ctx, client.ContainerListOptions{
		All:     true, // TODO: verify this
		Filters: make(client.Filters).Add("name", name),
	})
	if err != nil {
		return "", err
	}
	if len(res.Items) != 1 {
		return "", fmt.Errorf("container not found (%s)", name)
	}

	return res.Items[0].ID, nil
}
