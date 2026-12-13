//go:generate go run github.com/goiridium/iridium/cmd/alias -group=resource -type=Host

// Package inventory is the import page from the Fleet monitor demo, cut down
// for the blog: upload a CSV of hosts, fix them in the table beneath, then add
// them. The table and the status badges above it update from events the
// server sends after every change.
package inventory

import (
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"net/netip"
	"regexp"
	"slices"
	"strings"
	"sync"
)

// Host is one line of an inventory file.
type Host struct {
	ID      uint
	Name    string
	Role    string
	Rack    string
	Address string
	Status  string
	Note    string
}

// Host statuses.
const (
	Ready   = "ready"
	Skipped = "skipped"
)

// MaxHosts bounds an inventory file.
const MaxHosts = 64

var (
	Roles  = []string{"web", "api", "db", "cache", "gpu", "storage"}
	Racks  = []string{"A1", "A2", "B1", "B2"}
	subnet = netip.MustParsePrefix("10.20.0.0/16")
	nameRe = regexp.MustCompile(`^[a-z][a-z0-9-]{0,30}$`)
)

// The sandbox runs in one visitor's browser, so there's one draft and one
// fleet. Mu guards both; the table's slice driver takes it too.
var (
	Mu       sync.RWMutex
	FileName string
	Lines    []Host
	// fleet holds the hosts already running: names and addresses an import
	// can't reuse.
	fleet = map[string]bool{
		"web-01": true, "web-02": true, "api-01": true, "db-01": true,
		"10.20.1.10": true, "10.20.1.11": true, "10.20.2.10": true, "10.20.3.10": true,
	}
)

// Snapshot copies the draft.
func Snapshot() (string, []Host) {
	Mu.RLock()
	defer Mu.RUnlock()
	return FileName, slices.Clone(Lines)
}

// Store parses an inventory file into the draft and checks every host.
func Store(name string, data []byte) error {
	lines, err := parse(data)
	if err != nil {
		return err
	}
	Mu.Lock()
	FileName, Lines = name, lines
	Mu.Unlock()
	Recheck()
	return nil
}

// LoadSample fills the draft with the sample, as an upload would.
func LoadSample() { _ = Store("sample.csv", []byte(SampleCSV)) }

// Recheck runs every host's checks again, against the fleet and the lines
// above it. Call it after any edit.
func Recheck() {
	Mu.Lock()
	defer Mu.Unlock()
	taken := map[string]bool{}
	for k := range fleet {
		taken[k] = true
	}
	for i := range Lines {
		h := &Lines[i]
		h.Status, h.Note = Ready, ""
		if problem := check(h, taken); problem != "" {
			h.Status, h.Note = Skipped, problem
			continue
		}
		taken[h.Name], taken[h.Address] = true, true
	}
}

func check(h *Host, taken map[string]bool) string {
	addr, err := netip.ParseAddr(h.Address)
	switch {
	case !nameRe.MatchString(h.Name):
		return "Names use lowercase letters, digits and dashes, and start with a letter"
	case taken[h.Name]:
		return h.Name + " is already in the fleet"
	case !slices.Contains(Roles, h.Role):
		return fmt.Sprintf("Unknown role %q", h.Role)
	case !slices.Contains(Racks, h.Rack):
		return fmt.Sprintf("Unknown rack %q", h.Rack)
	case err != nil || !addr.Is4():
		return "The address isn't an IPv4 address"
	case !subnet.Contains(addr):
		return "The address is outside the server room's network, " + subnet.String()
	case taken[h.Address]:
		return h.Address + " is already in use"
	}
	return ""
}

// Counts the draft's ready and skipped hosts.
func Counts(lines []Host) (ready, skipped int) {
	for _, h := range lines {
		if h.Status == Ready {
			ready++
		} else {
			skipped++
		}
	}
	return
}

// AddReady moves the ready hosts into the fleet and empties the draft.
func AddReady() int {
	Mu.Lock()
	defer Mu.Unlock()
	n := 0
	for _, h := range Lines {
		if h.Status == Ready {
			fleet[h.Name], fleet[h.Address] = true, true
			n++
		}
	}
	FileName, Lines = "", nil
	return n
}

// Plural counts hosts in words: "1 host", "3 hosts".
func Plural(n int) string {
	if n == 1 {
		return "1 host"
	}
	return fmt.Sprintf("%d hosts", n)
}

// parse reads an inventory CSV with name, role, rack and address columns, in
// any order.
func parse(data []byte) ([]Host, error) {
	r := csv.NewReader(strings.NewReader(strings.TrimPrefix(string(data), "\ufeff")))
	r.FieldsPerRecord = -1
	r.TrimLeadingSpace = true
	header, err := r.Read()
	if err != nil {
		return nil, errors.New("the file is empty or isn't a CSV")
	}
	index := map[string]int{}
	for i, h := range header {
		index[strings.ToLower(strings.TrimSpace(h))] = i
	}
	for _, c := range []string{"name", "role", "rack", "address"} {
		if _, ok := index[c]; !ok {
			return nil, fmt.Errorf("the header needs name, role, rack and address columns (missing %s)", c)
		}
	}
	var lines []Host
	for {
		rec, err := r.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("line %d: %v", len(lines)+2, err)
		}
		if len(lines) == MaxHosts {
			return nil, fmt.Errorf("an inventory can list at most %d hosts", MaxHosts)
		}
		get := func(col string) string {
			if j := index[col]; j < len(rec) {
				return strings.TrimSpace(rec[j])
			}
			return ""
		}
		if get("name")+get("address") == "" {
			continue
		}
		lines = append(lines, Host{
			ID:      uint(len(lines) + 1),
			Name:    strings.ToLower(get("name")),
			Role:    strings.ToLower(get("role")),
			Rack:    strings.ToUpper(get("rack")),
			Address: get("address"),
		})
	}
	if len(lines) == 0 {
		return nil, errors.New("the file has a header but no hosts")
	}
	return lines, nil
}

// SampleCSV is the sample inventory. Three of its hosts need fixing.
const SampleCSV = `name,role,rack,address
web-05,web,A1,10.20.1.40
web-06,web,A1,10.20.1.41
api-04,api,B1,10.20.3.42
db-04,db,A2,10.20.2.43
cache-02,cache,A1,10.20.1.44
gpu-04,gpu,B1,10.20.3.45
web-01,web,A2,10.20.2.46
stor-03,storage,A2,192.168.4.47
edge-01,edge,B1,10.20.3.48
`
