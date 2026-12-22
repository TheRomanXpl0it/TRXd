package infos

import "encoding/json"

type InstanceInfo struct {
	Name         string
	Domain       string
	UseDomain    bool
	InternalPort *int32
	ExternalPort *int32
	Envs         json.RawMessage
	MaxMemory    int32
	MaxCpu       string
	NetID        string
	Labels       map[string]string
}
