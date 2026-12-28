package containers

import (
	"context"
	"strings"

	"github.com/moby/moby/client"
)

func KillContainer(ctx context.Context, id string) error {
	if Cli == nil {
		return nil
	}

	_, err := Cli.ContainerRemove(ctx, id, client.ContainerRemoveOptions{
		Force: true,
	})
	if err != nil {
		if !strings.Contains(err.Error(), "No such container") {
			return err
		}
	}

	return nil
}
