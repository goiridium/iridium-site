//go:generate go run github.com/goiridium/iridium/cmd/alias -group=resource -type=Import

// Package importpage is the sandbox's import page: a form that reads a host
// inventory CSV, with the inventory table beneath it.
package importpage

import (
	"io"
	"net/http"

	"github.com/goiridium/iridium-icons/icon/icons"
	"github.com/goiridium/iridium/core/context/ctxform"
	"github.com/goiridium/iridium/core/context/ctxpanel"
	"github.com/goiridium/iridium/core/enum"
	"github.com/goiridium/iridium/core/notification"
	"github.com/goiridium/iridium/core/page"
	"github.com/goiridium/iridium/core/page/pages"
	"github.com/goiridium/iridium/network/wrapper"

	"github.com/goiridium/iridium-site/sandbox/inventory"
	"github.com/goiridium/iridium-site/sandbox/uploads"
)

// Import is the form's model. Files holds the upload's ID.
type Import struct {
	Files []string
}

const uploadPath = "inventories"

// NewImportPage is the upload form with the inventory table beneath it.
func NewImportPage() pages.IPanelPage {
	return PanelFormPage("import", importForm()).
		Route("/import").
		Title("Import hosts").
		NavLabel("Import hosts").
		NavIcon(icons.ServerCog).
		Description("Read hosts from a CSV file, fix them in the table, then add them to the fleet.").
		HeaderActions(loadSample(), downloadSample()).
		CustomRoutes(func(mux wrapper.IMux) {
			// The status badges reload themselves from here.
			mux.HandleFunc("GET /summary", func(w http.ResponseWriter, r *http.Request) {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				w.Header().Set("Cache-Control", "no-store")
				_ = inventory.Status().Render(r.Context(), w)
			})
			mux.HandleFunc("GET /sample.csv", func(w http.ResponseWriter, _ *http.Request) {
				w.Header().Set("Content-Type", "text/csv; charset=utf-8")
				w.Header().Set("Content-Disposition", `attachment; filename="inventory.csv"`)
				_, _ = io.WriteString(w, inventory.SampleCSV)
			})
		}).
		FooterColumns(map[string]int{"xs": 1}).
		FooterWidgets(inventory.TableWidget("inventory", inventory.InventoryTable())).
		ContentSize(enum.PageSize12Xl)
}

func importForm() *ImportForm {
	return Form().
		ID("import-form").
		SubmitLabel("Add hosts").
		DisableSuccessNotification().
		SchemaColumnsFixed(1).
		Schema(
			FormFileUpload("Files", uploads.Driver()).
				Label("Inventory file (CSV)").
				Tooltip("Columns: name, role, rack and address.").
				Path(uploadPath).
				Draggable().
				AllowedExtensions([]string{".csv"}).
				MaxSizeBytes(uploads.MaxFileBytes).
				Live().
				// Parse the file as soon as it's uploaded, then tell the
				// table and the badges.
				AfterStateUpdatedAs(func(state []string, ctx *ctxform.Field[Import]) ([]string, error) {
					if len(state) == 0 {
						return state, nil
					}
					data, name, err := uploads.ReadDraft(state[0], uploadPath, ctx.State().Identity().DraftID)
					if err != nil {
						return state, nil
					}
					if err := inventory.Store(name, data); err != nil {
						ctx.Fail(err.Error())
					}
					inventory.Notify(ctx)
					return state, nil
				}),
		).
		Action(func(ctx *ctxform.FormSubmit[Import]) error {
			_, lines := inventory.Snapshot()
			if ready, _ := inventory.Counts(lines); ready == 0 {
				return ctx.Halt("No host is ready to add. Load an inventory, then fix the skipped hosts in the table.")
			}
			n := inventory.AddReady()
			notification.New("Added " + inventory.Plural(n) + " to the fleet").Success().Send(ctx)
			inventory.Notify(ctx)
			return nil
		}).
		AfterAction(func(ctx *ctxform.FormSubmit[Import]) error {
			return ctx.ClearState("Files")
		})
}

// loadSample fills the draft with the sample, as an upload would.
func loadSample() *page.HeaderAction[Import] {
	return Action("load-sample").
		Label("Load sample").
		Icon(icons.FileUp).
		Callback(func(ctx *ctxpanel.PanelPage) error {
			inventory.LoadSample()
			inventory.Notify(ctx)
			return nil
		})
}

// downloadSample links to the sample file, to edit and upload.
func downloadSample() *page.HeaderAction[Import] {
	return Action("download-sample").
		Label("Download sample").
		Icon(icons.Download).
		Secondary().
		URL("/sandbox/import/sample.csv")
}
