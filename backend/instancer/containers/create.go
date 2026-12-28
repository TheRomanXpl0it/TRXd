package containers

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/netip"
	"strings"
	"trxd/db"
	"trxd/instancer/infos"
	"trxd/instancer/instancer_errors"

	"trxd/utils/consts"
	"trxd/utils/log"

	"github.com/moby/moby/api/types/container"
	"github.com/moby/moby/api/types/network"
	"github.com/moby/moby/api/types/registry"
	"github.com/moby/moby/client"
)

func CreateContainer(ctx context.Context, info *infos.InstanceInfo, image string) (string, error) {
	err := validateInstance(info, image)
	if err != nil {
		return "", err
	}

	if Cli == nil {
		return "", nil
	}

	containerInfo, err := infos.SetupContainerInfo(info, image)
	if err != nil {
		return "", err
	}

	containerConf, hostConf, networkingConfig, err := setupContainerConf(containerInfo)
	if err != nil {
		return "", err
	}

	if log.GetLevel() == log.DebugLevel {
		debugContainer(containerConf, hostConf, networkingConfig)
	}

	err = ensureImage(ctx, containerInfo.Image)
	if err != nil {
		return "", err
	}

	var containerID string
	resp, err := Cli.ContainerCreate(ctx, client.ContainerCreateOptions{
		Config:           containerConf,
		HostConfig:       hostConf,
		NetworkingConfig: networkingConfig,
		Name:             containerInfo.Name,
	})
	if err == nil {
		containerID = resp.ID
	} else {
		if !strings.Contains(err.Error(), "is already in use") {
			return "", err
		}

		containerID, err = FetchContainerByName(ctx, containerInfo.Name)
		if err != nil {
			return "", err
		}

		if info.NetID != "" {
			_, err = Cli.NetworkConnect(ctx, info.NetID, client.NetworkConnectOptions{
				Container: containerID,
			})
			if err != nil {
				if !strings.Contains(err.Error(), "already exists in network") {
					return "", err
				}
			}
		}
	}

	_, err = Cli.ContainerStart(ctx, containerID, client.ContainerStartOptions{})
	if err != nil {
		return "", err
	}

	return containerID, nil
}

func validateInstance(info *infos.InstanceInfo, image string) error {
	if image == "" {
		return instancer_errors.NewInvalidInstanceError(consts.MissingContainerImage)
	}

	if info.ExternalPort != nil && info.InternalPort == nil {
		return instancer_errors.NewInvalidInstanceError(consts.MissingInternalPort)
	}

	return nil
}

func ensureImage(ctx context.Context, img string) error {
	// TODO: more integration tests
	// the image is not from a registry
	if !strings.Contains(img, "/") {
		return nil
	}

	registryAuth, err := genRegistryAuth(ctx)
	if err != nil {
		return err
	}

	reader, err := Cli.ImagePull(ctx, img, client.ImagePullOptions{
		RegistryAuth: registryAuth,
	})
	if err != nil {
		return err
	}
	defer func() {
		err := reader.Close()
		if err != nil {
			log.Error("Failed to close image pull reader:", "err", err)
		}
	}()

	// Discard the output of the pull operation to avoid blocking or corruption
	_, err = io.Copy(io.Discard, reader)
	if err != nil {
		return err
	}

	return nil
}

func genRegistryAuth(ctx context.Context) (string, error) {
	server, err := db.GetConfig(ctx, "registry-server")
	if err != nil {
		return "", err
	}

	username, err := db.GetConfig(ctx, "registry-username")
	if err != nil {
		return "", err
	}

	password, err := db.GetConfig(ctx, "registry-password")
	if err != nil {
		return "", err
	}

	auth, err := wrapRegistryAuth(server, username, password)
	if err != nil {
		return "", err
	}

	return auth, nil
}

func wrapRegistryAuth(server string, username string, password string) (string, error) {
	authConfig := registry.AuthConfig{
		Username:      username,
		Password:      password,
		ServerAddress: server,
	}

	authJSON, err := json.Marshal(authConfig)
	if err != nil {
		return "", err
	}

	registryAuth := base64.URLEncoding.EncodeToString(authJSON)

	return registryAuth, nil
}

func setupContainerConf(info *infos.ContainerInfo) (*container.Config, *container.HostConfig, *network.NetworkingConfig, error) {
	containerConf := &container.Config{
		Hostname:     info.Name,
		Domainname:   info.Domain,
		Env:          info.Env,
		Image:        info.Image,
		Labels:       info.Labels,
		ExposedPorts: network.PortSet{},
	}

	hostConf := &container.HostConfig{
		PortBindings: network.PortMap{},
		RestartPolicy: container.RestartPolicy{
			// TODO: configurable restart policy
			Name: container.RestartPolicyAlways,
		},
		// TODO: configurable storage size
		// StorageOpt: map[string]string{
		// 	"size": "20G",
		// },
		Resources: container.Resources{
			Memory:   int64(info.MaxMemory) * 1024 * 1024,
			NanoCPUs: info.MaxCPUs,
		},
	}

	networkingConfig := &network.NetworkingConfig{
		EndpointsConfig: map[string]*network.EndpointSettings{
			info.NetID: {},
		},
	}

	if info.ExternalPortStr != "" {
		natPort, ok := network.PortFrom(uint16(*info.InternalPort), network.TCP)
		if !ok {
			return nil, nil, nil, instancer_errors.NewInvalidInstanceError("TODO")
		}
		containerConf.ExposedPorts[natPort] = struct{}{}
		hostConf.PortBindings[natPort] = []network.PortBinding{{
			HostIP:   netip.IPv4Unspecified(),
			HostPort: info.ExternalPortStr,
		}}
	}

	return containerConf, hostConf, networkingConfig, nil
}

func debugContainer(containerConf *container.Config, hostConf *container.HostConfig, networkingConfig *network.NetworkingConfig) {
	tmp1, err1 := json.MarshalIndent(containerConf, "", "  ")
	tmp2, err2 := json.MarshalIndent(hostConf, "", "  ")
	tmp3, err3 := json.MarshalIndent(networkingConfig, "", "  ")
	if err1 != nil || err2 != nil || err3 != nil {
		log.Error("Created container:", "err", err1, "err", err2, "err", err3)
	} else {
		log.Debug("Created container:",
			"container", string(tmp1),
			"host", string(tmp2),
			"network", string(tmp3),
		)
	}
}
