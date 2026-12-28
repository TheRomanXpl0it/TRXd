package containers

import (
	"github.com/moby/moby/client"
)

var Cli *client.Client

func InitCli() error {
	var err error

	Cli, err = client.New(client.FromEnv)
	if err != nil {
		return err
	}

	return nil
}

func CloseCli() error {
	if Cli == nil {
		return nil
	}

	return Cli.Close()
}
