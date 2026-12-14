// Package customers is the precompiled model the playground's interpreted
// code builds on. Go can't instantiate a compiled generic with a type that
// only exists in the interpreter, so the model and every Iridium generic it
// needs (customer_iridium.go) are compiled ahead of time.
//
//go:generate go run github.com/goiridium/iridium/cmd/alias -group=resource -type=Customer
package customers

import (
	"fmt"
	"reflect"
	"strings"
	"sync"
	"time"

	"github.com/goiridium/iridium/core/context/ctxdriver"
	"github.com/goiridium/iridium/core/context/ctxform"
	"github.com/goiridium/iridium/core/context/ctxtable"
	"github.com/goiridium/iridium/core/driver"
	"github.com/goiridium/iridium/core/driver/slicedriver"
)

// Customer is what the playground's form edits and its table lists.
type Customer struct {
	ID           string
	Name         string
	Email        string
	Plan         string
	Invoiced     bool
	BillingEmail string
	Country      string
	SignedUpAt   time.Time
	Seats        int
	Notes        string
}

func (c Customer) GetID() string    { return c.ID }
func (c *Customer) SetID(id string) { c.ID = id }

// Context aliases the alias generator doesn't emit: interpreted code can't
// write *ctxform.FormSubmit[Customer] itself. The runner rewrites the full
// types the visitor writes to these.
type (
	SubmitContext    = *ctxform.FormSubmit[Customer]
	ColumnContext    = *ctxdriver.Column
	TableDataContext = *ctxdriver.Table
	TableContext     = *ctxtable.Table[Customer]
	RowActionContext = *ctxtable.TableRowAction[Customer]
)

var (
	mu   sync.RWMutex
	data []Customer
)

// Seed is how many sample customers the table starts with.
const Seed = 6

// Reset puts back the sample customers.
func Reset() {
	mu.Lock()
	defer mu.Unlock()
	on := func(y, m, d int) time.Time { return time.Date(y, time.Month(m), d, 9, 30, 0, 0, time.UTC) }
	data = []Customer{
		{ID: "1", Name: "Gopher Supply Co", Email: "ada@gophersupply.example", Plan: "team", Country: "Canada", SignedUpAt: on(2026, 3, 14), Seats: 12},
		{ID: "2", Name: "Northwind Labs", Email: "grace@northwind.example", Plan: "enterprise", Invoiced: true, BillingEmail: "ap@northwind.example", Country: "Germany", SignedUpAt: on(2025, 11, 2), Seats: 240},
		{ID: "3", Name: "Pixel & Pine", Email: "linus@pixelpine.example", Plan: "free", Country: "Finland", SignedUpAt: on(2026, 9, 27), Seats: 2},
		{ID: "4", Name: "Harbour Analytics", Email: "ken@harbour.example", Plan: "team", Invoiced: true, BillingEmail: "billing@harbour.example", Country: "Australia", SignedUpAt: on(2026, 1, 8), Seats: 35},
		{ID: "5", Name: "Tinker Studio", Email: "rob@tinker.example", Plan: "free", Country: "Japan", SignedUpAt: on(2026, 10, 21), Seats: 1},
		{ID: "6", Name: "Acme Robotics", Email: "barbara@acme.example", Plan: "enterprise", Invoiced: true, BillingEmail: "finance@acme.example", Country: "United States", SignedUpAt: on(2024, 6, 30), Seats: 600},
	}
}

func init() { Reset() }

// CustomerStore is the in-memory slice driver the form and table share.
func CustomerStore() driver.IDriver[Customer] {
	return slicedriver.New(&data, &mu)
}

// Plans are the options for Plan.
func Plans() []Pair {
	return []Pair{{Key: "free", Value: "Free"}, {Key: "team", Value: "Team"}, {Key: "enterprise", Value: "Enterprise"}}
}

// PlanColor is the badge colour for a plan.
func PlanColor(plan string) string {
	switch plan {
	case "team":
		return "#00add8"
	case "enterprise":
		return "#7c3aed"
	}
	return "#64748b"
}

// Last describes the most recently saved customer as a Go literal, for the
// page to show what the handler received. ok is false until something is saved.
func Last() (n int, lit string, ok bool) {
	mu.RLock()
	defer mu.RUnlock()
	if len(data) <= Seed {
		return 0, "", false
	}
	c := data[len(data)-1]
	var b strings.Builder
	b.WriteString("customers.Customer{\n")
	v, t := reflect.ValueOf(c), reflect.TypeOf(c)
	for i := 0; i < t.NumField(); i++ {
		f := v.Field(i)
		if f.IsZero() && t.Field(i).Name != "ID" {
			continue
		}
		var s string
		switch x := f.Interface().(type) {
		case time.Time:
			s = fmt.Sprintf("time.Date(%d, %d, %d, %d, %d, 0, 0, time.UTC)", x.Year(), x.Month(), x.Day(), x.Hour(), x.Minute())
		default:
			s = fmt.Sprintf("%#v", x)
		}
		fmt.Fprintf(&b, "\t%s: %s,\n", t.Field(i).Name, s)
	}
	b.WriteString("}")
	return len(data) - Seed, b.String(), true
}
