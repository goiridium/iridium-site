//go:generate go run github.com/goiridium/iridium/cmd/alias -group=resource -type=Shipment
package shipments

import (
	"fmt"
	"math/rand/v2"
	"strconv"
	"sync"
	"time"
)

// Shipment is the model behind the demo table. The data is generated and kept
// in memory, in the visitor's browser.
type Shipment struct {
	ID          string
	Ref         string
	Customer    string
	Origin      string
	Destination string
	Carrier     string
	Status      string
	Priority    string
	Weight      float64
	Packages    int
	ETA         time.Time
	Notes       string
}

func (s Shipment) GetID() string    { return s.ID }
func (s *Shipment) SetID(id string) { s.ID = id }

const (
	Pending   = "pending"
	InTransit = "in_transit"
	Delayed   = "delayed"
	OnHold    = "on_hold"
	Delivered = "delivered"
)

var statusLabels = map[string]string{
	Pending:   "Pending",
	InTransit: "In transit",
	Delayed:   "Delayed",
	OnHold:    "On hold",
	Delivered: "Delivered",
}

var statusColors = map[string]string{
	Pending:   "#94a3b8",
	InTransit: "#3b82f6",
	Delayed:   "#f59e0b",
	OnHold:    "#a855f7",
	Delivered: "#22c55e",
}

var carriers = []string{"Northwind", "Bluejay", "Polar", "Meridian"}

var cities = []string{
	"Toronto", "Montréal", "Vancouver", "Calgary", "Halifax", "Winnipeg", "Ottawa",
	"Chicago", "Seattle", "Boston", "Denver", "Austin", "Rotterdam", "Hamburg", "Lyon",
}

var customers = []string{
	"Acme Tools", "Birch & Co", "Copperline", "Dovetail Foods", "Evergreen Labs", "Fieldstone",
	"Granite Supply", "Harbourview", "Ironwood", "Juniper Health", "Kestrel Outdoor", "Lumen Optics",
	"Maple Freight", "Northstar Pharma", "Oakridge Home", "Pinecrest", "Quarry Works", "Riverside Print",
	"Silverline", "Tamarack Coffee", "Upland Farms", "Vireo Audio", "Westmount Books", "Yarrow Textiles",
}

var priorities = []string{"low", "normal", "normal", "normal", "high"}

// Rows is how many shipments the demo starts with.
const Rows = 2400

var (
	mu   sync.RWMutex
	data []Shipment
	next int
)

// Reset replaces the data with the same generated set the demo starts with.
func Reset() {
	mu.Lock()
	defer mu.Unlock()
	r := rand.New(rand.NewPCG(77, 192))
	base := time.Date(2026, 10, 6, 9, 0, 0, 0, time.UTC)
	data = make([]Shipment, 0, Rows)
	for i := 0; i < Rows; i++ {
		from := cities[r.IntN(len(cities))]
		to := cities[r.IntN(len(cities))]
		for to == from {
			to = cities[r.IntN(len(cities))]
		}
		status := []string{Pending, InTransit, InTransit, InTransit, Delayed, OnHold, Delivered, Delivered}[r.IntN(8)]
		data = append(data, Shipment{
			ID:          strconv.Itoa(i + 1),
			Ref:         fmt.Sprintf("SHP-%05d", 10000+i*7%90000),
			Customer:    customers[r.IntN(len(customers))],
			Origin:      from,
			Destination: to,
			Carrier:     carriers[r.IntN(len(carriers))],
			Status:      status,
			Priority:    priorities[r.IntN(len(priorities))],
			Weight:      float64(r.IntN(48000)+200) / 100,
			Packages:    r.IntN(24) + 1,
			ETA:         base.Add(time.Duration(r.IntN(14*24)-48) * time.Hour),
		})
	}
	next = Rows + 1
}

func init() { Reset() }

// nextRef is a reference no generated shipment uses, for the create form.
func nextRef() string {
	mu.RLock()
	defer mu.RUnlock()
	return fmt.Sprintf("SHP-9%04d", next%10000)
}

func newID() string {
	mu.Lock()
	defer mu.Unlock()
	id := strconv.Itoa(next)
	next++
	return id
}
