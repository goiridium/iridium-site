package inventory

import (
	"context"
	"fmt"
	"io"
	"strings"

	"github.com/a-h/templ"
	"github.com/goiridium/iridium-icons/icon/icons"
	"github.com/goiridium/iridium/core/collections"
	"github.com/goiridium/iridium/core/context/ctxdriver"
	"github.com/goiridium/iridium/core/context/ctxform"
	"github.com/goiridium/iridium/core/context/ctxtable"
	"github.com/goiridium/iridium/core/driver"
	"github.com/goiridium/iridium/core/driver/slicedriver"
	irtable "github.com/goiridium/iridium/core/table"
)

// Changed is the event the server sends after every change to the draft.
// The status badges listen for it.
const Changed = "fleet-import"

// StatusURL is the import page's custom route that renders Status.
const StatusURL = "/sandbox/import/summary"

// Notify tells the browser the draft changed: the table reloads on
// refresh-table, and the status badges on Changed. Both go out in the
// response's HX-Trigger header.
func Notify(ctx interface{ Trigger(string, any) }) {
	ctx.Trigger("refresh-table", nil)
	ctx.Trigger(Changed, nil)
}

func getDriver() *slicedriver.SliceDriver[Host] {
	return slicedriver.New(&Lines, &Mu).
		WithFilter("Status", func(h *Host, f driver.Filter) bool {
			return f.Get() == "" || h.Status == f.Get()
		})
}

func options(values []string) []collections.Pair[string, string] {
	out := make([]collections.Pair[string, string], len(values))
	for i, v := range values {
		out[i] = collections.Pair[string, string]{Key: v, Value: v}
	}
	return out
}

var statusColours = map[string]string{Ready: "#16a34a", Skipped: "#dc2626"}

// Status is the row of counts in the table's toolbar. Its htmx attributes
// fetch a fresh copy from StatusURL whenever the Changed event reaches the
// page, and swap it in.
func Status() templ.Component {
	return templ.ComponentFunc(func(_ context.Context, w io.Writer) error {
		_, lines := Snapshot()
		ready, skipped := Counts(lines)
		var b strings.Builder
		if len(lines) == 0 {
			b.WriteString(`<span class="sb-badge">No inventory yet</span>`)
		} else {
			fmt.Fprintf(&b, `<span class="sb-badge" style="--c: %s">Ready <b>%d</b></span>`, statusColours[Ready], ready)
			fmt.Fprintf(&b, `<span class="sb-badge" style="--c: %s">Skipped <b>%d</b></span>`, statusColours[Skipped], skipped)
		}
		_, err := fmt.Fprintf(w, `<div class="sb-badges" role="status" hx-get="%s" hx-trigger="%s from:body" hx-swap="outerHTML">%s</div>`,
			StatusURL, Changed, b.String())
		return err
	})
}

// InventoryTable lists the draft. Role and rack are edited in their cells;
// clicking a row edits the rest in a modal. Every edit runs the checks again.
func InventoryTable() *HostTable {
	return Table(getDriver()).
		ID("inventory").
		PerPage(10, 25, 64).
		TitleIcon(icons.ServerCog).
		Title("Inventory").
		TitleDescription("Change role or rack in the cells. Click a host to edit the rest.").
		EmptyMessage("Upload an inventory file or load the sample to list its hosts here.").
		ClickModalForm(hostForm()).
		ClickModalTitleFn(func(ctx *ctxtable.TableRowAction[Host]) (string, error) {
			return "Edit " + ctx.Model.Name, nil
		}).
		ClickModalSubmitLabel("Save host").
		Columns(
			TextColumn("Name").
				Label("Host").
				Searchable(),
			SelectColumn("Role").
				Options(options(Roles)).
				Required().
				AuthorizeUsing(anyone).
				UpdateUsing(func(state string, ctx *ctxtable.InlineEdit[Host]) error {
					ctx.Model.Role = state
					return save(ctx)
				}),
			SelectColumn("Rack").
				Options(options(Racks)).
				Required().
				AuthorizeUsing(anyone).
				UpdateUsing(func(state string, ctx *ctxtable.InlineEdit[Host]) error {
					ctx.Model.Rack = state
					return save(ctx)
				}),
			TextColumn("Address"),
			BadgeColumn("Status").
				StateFn(func(v string, _ *ctxdriver.TableCell[Host]) (string, error) {
					return map[string]string{Ready: "Ready", Skipped: "Skipped"}[v], nil
				}).
				CustomColorFn(func(ctx *ctxdriver.TableCell[Host]) (string, error) {
					return statusColours[ctx.Model.Status], nil
				}),
			TextColumn("Note").
				Placeholder("—"),
		).
		// The counts sit at the start of the table's toolbar.
		ViewHookFn(irtable.HookToolbarStart, func(*ctxdriver.Column) (templ.Component, error) {
			return Status(), nil
		}).
		Filters(
			TabFilter("Status").
				AboveTable().
				Tabs([]collections.Pair[string, string]{
					{Key: Ready, Value: "Ready"},
					{Key: Skipped, Value: "Skipped"},
				}),
		)
}

// anyone may edit: the sandbox has no users, and runs in the visitor's own
// browser.
func anyone(*ctxtable.InlineEdit[Host]) bool { return true }

func save(ctx *ctxtable.InlineEdit[Host]) error {
	if _, err := ctx.Driver.Update(ctx.Request.Context(), ctx.Model); err != nil {
		return err
	}
	Recheck()
	Notify(ctx)
	return nil
}

// hostForm edits one host. Saving runs the checks again, so fixing an
// address moves a skipped host to ready.
func hostForm() *HostForm {
	return Form(getDriver()).
		SchemaColumns(map[string]int{"xs": 1, "sm": 2}).
		Schema(
			FormInput("Name").
				Required().
				MaxLength(31),
			FormInput("Address").
				Required().
				Tooltip("An IPv4 address in 10.20.0.0/16."),
			FormSelect("Role").
				Required().
				Options(options(Roles)),
			FormSelect("Rack").
				Required().
				Options(options(Racks)),
		).
		Action(func(ctx *ctxform.FormSubmit[Host]) error {
			if _, err := ctx.Save(); err != nil {
				return err
			}
			Recheck()
			Notify(ctx)
			return nil
		})
}
