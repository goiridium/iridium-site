package shipments

import (
	"fmt"
	"slices"
	"strings"

	"github.com/goiridium/iridium-icons/icon"
	"github.com/goiridium/iridium-icons/icon/icons"
	"github.com/goiridium/iridium/core/collections"
	"github.com/goiridium/iridium/core/context/ctxbase"
	"github.com/goiridium/iridium/core/context/ctxdriver"
	"github.com/goiridium/iridium/core/context/ctxtable"
	"github.com/goiridium/iridium/core/driver"
	"github.com/goiridium/iridium/core/driver/slicedriver"
	"github.com/goiridium/iridium/core/notification"
	"github.com/goiridium/iridium/core/table/config"
	"github.com/goiridium/iridium/network/sse"
)

const FEID = "shipments"

func getDriver() driver.IDriver[Shipment] {
	return slicedriver.New(&data, &mu).
		WithFilter("Carrier", func(s *Shipment, f driver.Filter) bool {
			return slices.Contains(f.GetAll(), s.Carrier)
		}).
		WithFilter("Status", func(s *Shipment, f driver.Filter) bool {
			return slices.Contains(f.GetAll(), s.Status)
		}).
		WithFilter("Urgent", func(s *Shipment, _ driver.Filter) bool {
			return s.Priority == "high"
		}).
		WithSearch("Route", func(s *Shipment, q driver.Search) bool {
			v := strings.ToLower(q.Value)
			return strings.Contains(strings.ToLower(s.Origin), v) || strings.Contains(strings.ToLower(s.Destination), v)
		}).
		WithSort("Route", func(a, b *Shipment, o driver.Sort) bool {
			if o.Direction.Asc() {
				return a.Origin < b.Origin
			}
			return a.Origin > b.Origin
		})
}

func GetShipmentsTable() *ShipmentTable {
	return Table(getDriver()).
		ID(FEID).
		Title("Shipments").
		TitleIcon(icons.Truck).
		TitleDescription("400 rows, in memory").
		Live().
		InfiniteScroll().
		PerPage(25, 50, 100).
		InfiniteScrollingBottomBar().
		ClickToSelect().
		DragSelectRows().
		RightClickContextMenu().
		GroupedActionLeft().
		ActiveSortingLabels().
		Reorderable().
		Density(config.TableDensityMini).
		DoubleClickModalTitle("Edit shipment").
		DoubleClickModalForm(GetShipmentForm()).
		DoubleClickModalLG().
		HeaderActions(
			HeaderAction("Create").
				Label("").
				Icon(icons.Plus).
				Tooltip("New shipment").
				ModalTitle("New shipment").
				ModalLG().
				ModalForm(GetCreateForm()),
			HeaderAction("Reset").
				Label("").
				Secondary().
				Icon(icons.RotateCcw).
				Tooltip("Reset the demo data").
				RequiresConfirmation().
				ConfirmationTitle("Reset the demo?").
				ConfirmationMessage("Puts back the 400 generated shipments.").
				Callback(func(ctx *ctxtable.Table[Shipment]) error {
					Reset()
					changed(ctx)
					notification.New("Demo reset").Description("400 shipments, as new.").Success().Send(ctx)
					return nil
				}),
		).
		Columns(
			TextColumn("Ref").
				Label("Ref").
				Searchable().
				Sortable().
				ClickToCopy().
				Resizable(),
			TextColumn("Customer").
				Searchable().
				Sortable().
				Resizable().
				Toggleable(),
			TextColumn("Route").
				Searchable().
				Sortable().
				Resizable().
				Toggleable().
				StateFn(func(_ string, ctx *ctxdriver.TableCell[Shipment]) (string, error) {
					return ctx.Model.Origin + " → " + ctx.Model.Destination, nil
				}),
			SelectColumn("Carrier").
				Options(carrierOptions()).
				Sortable().
				Toggleable().
				// The sandbox has no users or policies, and Iridium's default asks
				// the model's "update" policy, so allow the edit here.
				AuthorizeUsing(func(*ctxtable.InlineEdit[Shipment]) bool { return true }).
				UpdateUsing(func(state string, ctx *ctxtable.InlineEdit[Shipment]) error {
					if err := updateByID(ctx.Model.ID, func(s *Shipment) { s.Carrier = state }); err != nil {
						return err
					}
					notification.New("Carrier changed").Description(ctx.Model.Ref + " now ships with " + state + ".").Success().Send(ctx)
					return nil
				}),
			BadgeColumn("Status").
				Sortable().
				Toggleable().
				CustomColorFn(func(ctx *ctxdriver.TableCell[Shipment]) (string, error) { return statusColors[ctx.Model.Status], nil }).
				StateFn(func(v string, _ *ctxdriver.TableCell[Shipment]) (string, error) { return statusLabels[v], nil }),
			IconColumn("Priority").
				Sortable().
				Toggleable().
				IconFn(func(ctx *ctxdriver.TableCell[Shipment]) (*icon.Icon, error) {
					switch ctx.Model.Priority {
					case "high":
						return icons.ChevronsUp, nil
					case "low":
						return icons.ChevronDown, nil
					}
					return icons.Minus, nil
				}).
				CellTooltipFn(func(ctx *ctxdriver.TableCell[Shipment]) (string, error) { return ctx.Model.Priority + " priority", nil }),
			TextColumn("Packages").
				Label("Pkgs").
				Sortable().
				Toggleable(),
			TextColumn("Weight").
				Sortable().
				Toggleable().
				StateFn(func(_ string, ctx *ctxdriver.TableCell[Shipment]) (string, error) {
					return fmt.Sprintf("%.1f kg", ctx.Model.Weight), nil
				}),
			TextColumn("ETA").
				Sortable().
				Toggleable().
				StateFn(func(_ string, ctx *ctxdriver.TableCell[Shipment]) (string, error) {
					return ctx.Model.ETA.Format("Jan 2 · 15:04"), nil
				}).
				CellTooltipFn(func(ctx *ctxdriver.TableCell[Shipment]) (string, error) {
					return ctx.Model.ETA.Format("Monday, January 2, 2006 at 15:04 MST"), nil
				}),
		).
		Filters(
			TabFilter("Carrier").
				Tabs(carrierOptions()).
				Multiple().
				HideFromActiveFilters().
				AboveTable(),
			SelectFilter("Status").
				PrefixIcon(icons.CircleDot).
				Options(statusOptions()).
				Multiple(),
			SwitchFilter("Urgent").
				Label("High priority only"),
		).
		RowActions(
			RowAction("View").
				Icon(icons.Eye).
				Ghost().
				ModalTitle("Edit shipment").
				ModalLG().
				ModalForm(GetShipmentForm()),
		).
		GroupedActions(
			GroupedActions().
				MenuTitle("Shipment").
				MenuActions(
					MenuAction("Edit").
						GroupName("Shipment").
						Icon(icons.Pencil).
						ModalTitle("Edit shipment").
						ModalLG().
						ModalForm(GetShipmentForm()),
					MenuAction("Hold").
						GroupName("Shipment").
						Icon(icons.Pause).
						HiddenFn(func(ctx *ctxtable.TableRowAction[Shipment]) (bool, error) {
							return ctx.Model.Status == OnHold || ctx.Model.Status == Delivered, nil
						}).
						Callback(func(ctx *ctxtable.TableRowAction[Shipment]) error {
							return setStatus(ctx, []Shipment{*ctx.Model}, OnHold, "held")
						}),
					MenuAction("Release").
						GroupName("Shipment").
						Icon(icons.Play).
						HiddenFn(func(ctx *ctxtable.TableRowAction[Shipment]) (bool, error) { return ctx.Model.Status != OnHold, nil }).
						Callback(func(ctx *ctxtable.TableRowAction[Shipment]) error {
							return setStatus(ctx, []Shipment{*ctx.Model}, InTransit, "released")
						}),
					MenuAction("Delivered").
						Label("Mark delivered").
						GroupName("Shipment").
						Icon(icons.PackageCheck).
						HiddenFn(func(ctx *ctxtable.TableRowAction[Shipment]) (bool, error) { return ctx.Model.Status == Delivered, nil }).
						Callback(func(ctx *ctxtable.TableRowAction[Shipment]) error {
							return setStatus(ctx, []Shipment{*ctx.Model}, Delivered, "marked delivered")
						}),
					MenuAction("Delete").
						GroupName("Danger").
						Icon(icons.Trash2).
						RequiresConfirmation().
						ConfirmationTitle("Delete this shipment?").
						ConfirmationMessage("It goes back when you reset the demo.").
						Callback(func(ctx *ctxtable.TableRowAction[Shipment]) error {
							return remove(ctx, []Shipment{*ctx.Model})
						}),
				),
		).
		BulkActions(
			BulkAction("Hold").
				Icon(icons.Pause).
				Secondary().
				Shortcut("CMD+H").
				RequiresConfirmation().
				ConfirmationTitle("Hold these shipments?").
				ConfirmationMessage("They stay on hold until you release them.").
				Callback(func(ctx *ctxtable.TableBulkAction[Shipment]) error {
					return setStatus(ctx, ctx.Models, OnHold, "held")
				}),
			BulkAction("Release").
				Icon(icons.Play).
				Secondary().
				Callback(func(ctx *ctxtable.TableBulkAction[Shipment]) error {
					return setStatus(ctx, ctx.Models, InTransit, "released")
				}),
			BulkAction("Reassign").
				Label("Change carrier").
				Icon(icons.ArrowLeftRight).
				Secondary().
				Attributes(map[string]any{":hx-vals": "getSelectedRowsJSON()"}).
				ModalTitle("Change carrier").
				ModalDescription("Moves every selected shipment to one carrier.").
				ModalMD().
				ModalForm(GetReassignForm()),
			BulkAction("Delete").
				Icon(icons.Trash2).
				Destructive().
				Shortcut("CMD+SHIFT+D").
				RequiresConfirmation().
				ConfirmationTitle("Delete these shipments?").
				ConfirmationMessage("They come back when you reset the demo.").
				Callback(func(ctx *ctxtable.TableBulkAction[Shipment]) error {
					return remove(ctx, ctx.Models)
				}),
		)
}

func carrierOptions() []collections.Pair[string, string] {
	out := make([]collections.Pair[string, string], len(carriers))
	for i, c := range carriers {
		out[i] = collections.Pair[string, string]{Key: c, Value: c}
	}
	return out
}

func statusOptions() []collections.Pair[string, string] {
	out := []collections.Pair[string, string]{}
	for _, k := range []string{Pending, InTransit, Delayed, OnHold, Delivered} {
		out = append(out, collections.Pair[string, string]{Key: k, Value: statusLabels[k]})
	}
	return out
}

func setStatus(ctx ctxbase.CustomContext, rows []Shipment, status, verb string) error {
	for _, r := range rows {
		if err := updateByID(r.ID, func(s *Shipment) { s.Status = status }); err != nil {
			return err
		}
	}
	notification.New(plural(len(rows)) + " " + verb).Icon(icons.Check).Success().Send(ctx)
	changed(ctx)
	return nil
}

func remove(ctx ctxbase.CustomContext, rows []Shipment) error {
	ids := map[string]bool{}
	for _, r := range rows {
		ids[r.ID] = true
	}
	mu.Lock()
	data = slices.DeleteFunc(data, func(s Shipment) bool { return ids[s.ID] })
	mu.Unlock()
	notification.New(plural(len(rows)) + " deleted").Icon(icons.Trash2).Danger().Send(ctx)
	changed(ctx)
	return nil
}

// changed refreshes every open copy of the live table, keeping each one's
// scroll position, search and filters. The broker is the app's, which the
// request carries.
func changed(ctx ctxbase.CustomContext) {
	sse.From(ctxbase.RequestContext(ctx)).UpdateByFEID(FEID)
}

func updateByID(id string, fn func(*Shipment)) error {
	mu.Lock()
	defer mu.Unlock()
	for i := range data {
		if data[i].ID == id {
			fn(&data[i])
			return nil
		}
	}
	return fmt.Errorf("shipment %s no longer exists", id)
}

func plural(n int) string {
	if n == 1 {
		return "1 shipment"
	}
	return fmt.Sprintf("%d shipments", n)
}
