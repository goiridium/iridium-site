package shipments

import (
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/goiridium/iridium-icons/icon/icons"
	"github.com/goiridium/iridium/core/context/ctxform"
	"github.com/goiridium/iridium/core/formstate"
	"github.com/goiridium/iridium/core/notification"
)

// baseForm is the schema the edit and create modals share. The create modal
// starts filled in, so a visitor (often on a phone) can submit it as it is.
func baseForm(create bool) *ShipmentForm {
	ref := FormInput("Ref").
		Label("Reference").
		PrefixIcon(icons.Hash).
		Required().
		MaxLength(12)
	customer := FormSelect("Customer").
		Searchable().
		Required().
		Options(pairs(customers))
	origin := FormSelect("Origin").
		Searchable().
		Required().
		Options(pairs(cities))
	destination := FormSelect("Destination").
		Searchable().
		Required().
		Options(pairs(cities))
	carrier := FormSelect("Carrier").
		Required().
		Options(carrierOptions())
	status := FormSelect("Status").
		Required().
		Options(statusOptions())
	priority := FormRadio("Priority").
		Required().
		Options(pairs([]string{"low", "normal", "high"}))
	packages := FormInput("Packages").
		Integer().
		Required().
		MinValue(1).
		MaxValue(500)
	eta := FormTime("ETA").
		Label("Estimated arrival").
		ShowTime().
		Time24Hr().
		Required().
		ColumnSpanFull()
	if create {
		ref.DefaultValueFn(func(*ctxform.Field[Shipment]) (string, error) { return nextRef(), nil })
		customer.DefaultValue("Acme Tools")
		origin.DefaultValue("Toronto")
		destination.DefaultValue("Chicago")
		carrier.DefaultValue("Northwind")
		status.DefaultValue(Pending)
		priority.DefaultValue("normal")
		packages.DefaultValueAs(4)
		eta.DefaultValueFn(func(*ctxform.Field[Shipment]) (time.Time, error) {
			d := time.Now().AddDate(0, 0, 3)
			return time.Date(d.Year(), d.Month(), d.Day(), 9, 0, 0, 0, time.UTC), nil
		})
	}
	return Form(getDriver()).
		SchemaColumns(map[string]int{"default": 1, "md": 2}).
		Schema(
			ref, customer, origin, destination, carrier, status, priority, packages, eta,
			FormTextArea("Notes").
				MaxLength(500).
				ColumnSpanFull(),
		)
}

func GetShipmentForm() *ShipmentForm {
	return baseForm(false).
		SubmitLabel("Save").
		Action(func(ctx *ctxform.FormSubmit[Shipment]) error {
			m, err := ctx.Save()
			if err != nil {
				return err
			}
			notification.New("Saved").Description(m.Ref + " was updated.").Success().Send(ctx)
			return nil
		})
}

func GetCreateForm() *ShipmentForm {
	return baseForm(true).
		SubmitLabel("Create").
		Action(func(ctx *ctxform.FormSubmit[Shipment]) error {
			m, err := ctx.FormModel()
			if err != nil {
				return err
			}
			m.ID = newID()
			mu.Lock()
			data = append([]Shipment{*m}, data...)
			mu.Unlock()
			notification.New("Shipment created").Description(m.Ref + " is at the top of the table.").Success().Send(ctx)
			changed(ctx)
			return nil
		})
}

// GetReassignForm opens from the bulk action with the selected rows' IDs.
func GetReassignForm() *ShipmentForm {
	return Form().
		MutateStateBeforeFill(func(ctx *ctxform.FormSubmit[Shipment]) error {
			if err := ctx.Request.ParseForm(); err != nil {
				return err
			}
			ids := selectedIDs(ctx.Request.Form["ids"])
			if len(ids) == 0 {
				return errors.New("select some shipments first")
			}
			return ctx.SetStateValue("IDs", formstate.PresentValues(ids))
		}).
		DisableSuccessNotification().
		SubmitLabel("Move shipments").
		Schema(
			FormSelect("Carrier").
				Label("New carrier").
				Required().
				Options(carrierOptions()),
			FormSelect("IDs").
				Label("Shipments").
				Multiple().
				ReadOnly().
				NoImplicitRules().
				OptionsFn(func(ctx *ctxform.Field[Shipment]) ([]Pair, error) {
					ids, _ := ctx.GetAs[[]string]("IDs")
					return refOptions(ids), nil
				}),
		).
		Action(func(ctx *ctxform.FormSubmit[Shipment]) error {
			v := ctx.FormValues()
			carrier, ids := v.Get("Carrier"), v["IDs"]
			for _, id := range ids {
				_ = updateByID(id, func(s *Shipment) { s.Carrier = carrier })
			}
			notification.New(plural(len(ids)) + " moved").Description("Now shipping with " + carrier + ".").Icon(icons.Check).Success().Send(ctx)
			changed(ctx)
			return nil
		})
}

// selectedIDs reads the table selection, sent as a JSON array or a comma list.
func selectedIDs(values []string) []string {
	var out []string
	for _, v := range values {
		parts := strings.Split(v, ",")
		if strings.HasPrefix(strings.TrimSpace(v), "[") {
			_ = json.Unmarshal([]byte(v), &parts)
		}
		for _, p := range parts {
			if p = strings.TrimSpace(p); p != "" {
				out = append(out, p)
			}
		}
	}
	return out
}

// refOptions labels the selected IDs with their shipment references.
func refOptions(ids []string) []Pair {
	want := map[string]bool{}
	for _, id := range ids {
		want[id] = true
	}
	mu.RLock()
	defer mu.RUnlock()
	var out []Pair
	for _, s := range data {
		if want[s.ID] {
			out = append(out, Pair{Key: s.ID, Value: s.Ref})
		}
	}
	return out
}

func pairs(values []string) []Pair {
	out := make([]Pair, len(values))
	for i, v := range values {
		out[i] = Pair{Key: v, Value: v}
	}
	return out
}
