package shipments

import (
	"fmt"
	"slices"
	"strings"

	"github.com/iridiumgo/iridium-icons/icon"
	"github.com/iridiumgo/iridium-icons/icon/icons"
	"github.com/iridiumgo/iridium/core/collections"
	"github.com/iridiumgo/iridium/core/context"
	"github.com/iridiumgo/iridium/core/context/ctxDriver"
	"github.com/iridiumgo/iridium/core/context/ctxTable"
	"github.com/iridiumgo/iridium/core/driver"
	"github.com/iridiumgo/iridium/core/driver/slicedriver"
	"github.com/iridiumgo/iridium/core/notification"
	"github.com/iridiumgo/iridium/core/table/config"
	"github.com/iridiumgo/iridium/network/sse"
)

const FEID = "shipments"

func getDriver() driver.IDriver[Shipment] {
	return slicedriver.NewSliceDriver(&data, &mu).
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
		FEID(FEID).
		Title("Shipments").
		TitleIcon(icons.Truck).
		TitleDescription("2,400 rows, in memory").
		Live().
		InfiniteScroll().
		PerPage([]uint{25, 50, 100}).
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
				Label("New shipment").
				Icon(icons.Plus).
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
				ConfirmationMessage("Puts back the 2,400 generated shipments.").
				Callback(func(ctx *ctxTable.Table[Shipment]) error {
					Reset()
					changed()
					notification.New("Demo reset").Description("2,400 shipments, as new.").Success().Send(ctx)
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
				StateFn(func(_ string, ctx *ctxDriver.TableCell[Shipment]) string {
					return ctx.Model.Origin + " → " + ctx.Model.Destination
				}),
			SelectColumn("Carrier").
				Options(carrierOptions()).
				Sortable().
				Toggleable().
				UpdateUsing(func(state string, ctx *ctxTable.InlineEdit[Shipment]) error {
					if err := updateByID(ctx.Model.ID, func(s *Shipment) { s.Carrier = state }); err != nil {
						return err
					}
					notification.New("Carrier changed").Description(ctx.Model.Ref + " now ships with " + state + ".").Success().Send(ctx)
					return nil
				}),
			BadgeColumn("Status").
				Sortable().
				Toggleable().
				CustomColorFn(func(ctx *ctxDriver.TableCell[Shipment]) string { return statusColors[ctx.Model.Status] }).
				StateFn(func(v string, _ *ctxDriver.TableCell[Shipment]) string { return statusLabels[v] }),
			IconColumn("Priority").
				Sortable().
				Toggleable().
				IconFn(func(ctx *ctxDriver.TableCell[Shipment]) *icon.Icon {
					switch ctx.Model.Priority {
					case "high":
						return icons.ChevronsUp
					case "low":
						return icons.ChevronDown
					}
					return icons.Minus
				}).
				CellTooltipFn(func(ctx *ctxDriver.TableCell[Shipment]) string { return ctx.Model.Priority + " priority" }),
			TextColumn("Packages").
				Label("Pkgs").
				Sortable().
				Toggleable(),
			TextColumn("Weight").
				Sortable().
				Toggleable().
				StateFn(func(_ string, ctx *ctxDriver.TableCell[Shipment]) string {
					return fmt.Sprintf("%.1f kg", ctx.Model.Weight)
				}),
			TextColumn("ETA").
				Sortable().
				Toggleable().
				StateFn(func(_ string, ctx *ctxDriver.TableCell[Shipment]) string {
					return ctx.Model.ETA.Format("Jan 2 · 15:04")
				}).
				CellTooltipFn(func(ctx *ctxDriver.TableCell[Shipment]) string {
					return ctx.Model.ETA.Format("Monday, January 2, 2006 at 15:04 MST")
				}),
		).
		Filters(
			TabFilter("Carrier").
				Tabs(carrierOptions()).
				Multiple().
				HideFromActiveFilters().
				Pinned(),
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
						HiddenFn(func(ctx *ctxTable.TableRowAction[Shipment]) bool {
							return ctx.Model.Status == OnHold || ctx.Model.Status == Delivered
						}).
						Callback(func(ctx *ctxTable.TableRowAction[Shipment]) error {
							return setStatus(ctx, []Shipment{*ctx.Model}, OnHold, "held")
						}),
					MenuAction("Release").
						GroupName("Shipment").
						Icon(icons.Play).
						HiddenFn(func(ctx *ctxTable.TableRowAction[Shipment]) bool { return ctx.Model.Status != OnHold }).
						Callback(func(ctx *ctxTable.TableRowAction[Shipment]) error {
							return setStatus(ctx, []Shipment{*ctx.Model}, InTransit, "released")
						}),
					MenuAction("Delivered").
						Label("Mark delivered").
						GroupName("Shipment").
						Icon(icons.PackageCheck).
						HiddenFn(func(ctx *ctxTable.TableRowAction[Shipment]) bool { return ctx.Model.Status == Delivered }).
						Callback(func(ctx *ctxTable.TableRowAction[Shipment]) error {
							return setStatus(ctx, []Shipment{*ctx.Model}, Delivered, "marked delivered")
						}),
					MenuAction("Delete").
						GroupName("Danger").
						Icon(icons.Trash2).
						RequiresConfirmation().
						ConfirmationTitle("Delete this shipment?").
						ConfirmationMessage("It goes back when you reset the demo.").
						Callback(func(ctx *ctxTable.TableRowAction[Shipment]) error {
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
				Callback(func(ctx *ctxTable.TableBulkAction[Shipment]) error {
					return setStatus(ctx, ctx.Models, OnHold, "held")
				}),
			BulkAction("Release").
				Icon(icons.Play).
				Secondary().
				Callback(func(ctx *ctxTable.TableBulkAction[Shipment]) error {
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
				Callback(func(ctx *ctxTable.TableBulkAction[Shipment]) error {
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

func setStatus(ctx context.CustomContext, rows []Shipment, status, verb string) error {
	for _, r := range rows {
		if err := updateByID(r.ID, func(s *Shipment) { s.Status = status }); err != nil {
			return err
		}
	}
	notification.New(plural(len(rows)) + " " + verb).Icon(icons.Check).Success().Send(ctx)
	changed()
	return nil
}

func remove(ctx context.CustomContext, rows []Shipment) error {
	ids := map[string]bool{}
	for _, r := range rows {
		ids[r.ID] = true
	}
	mu.Lock()
	data = slices.DeleteFunc(data, func(s Shipment) bool { return ids[s.ID] })
	mu.Unlock()
	notification.New(plural(len(rows)) + " deleted").Icon(icons.Trash2).Danger().Send(ctx)
	changed()
	return nil
}

// changed refreshes every open copy of the live table, keeping each one's
// scroll position, search and filters.
func changed() { sse.GlobalBroker.UpdateByFEID(FEID) }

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
