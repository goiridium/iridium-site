// Command sandbox is the Iridium app behind the live table on goiridium.dev.
// Built for GOOS=js GOARCH=wasm it runs inside a service worker in the
// visitor's browser (bridge_js.go); built natively it is a plain HTTP server
// for working on the demo (serve.go).
package main

import (
	"log"
	"net/http"

	"github.com/goiridium/iridium-icons/icon/icons"
	iridiumconfig "github.com/goiridium/iridium/config"
	"github.com/goiridium/iridium/core/asset"
	"github.com/goiridium/iridium/core/enum"
	"github.com/goiridium/iridium/core/iridium"
	"github.com/goiridium/iridium/core/panel"
	"github.com/goiridium/iridium/network/middleware"

	"github.com/goiridium/iridium-site/sandbox/importpage"
	"github.com/goiridium/iridium-site/sandbox/shipments"
)

func newHandler() (http.Handler, error) {
	cfg := iridiumconfig.New()
	cfg.AppName = "Iridium"
	cfg.InternalLogLevel = iridiumconfig.LogLevelError
	// Everything runs in the visitor's browser, so these keys guard nothing.
	// They're fixed because the browser restarts idle service workers, and a
	// form rendered before a restart must still verify after it.
	cfg.AppKey = "aXJpZGl1bS1zaXRlLXNhbmRib3gtbm90LWEtc2VjcmV0"
	cfg.AppEncryptionKey = "aXJpZGl1bS1zaXRlLXNhbmRib3gtbm90LXNlY3JldCE="
	// Production settings (AppEnv unset) make every cookie Secure, but these
	// cookies never reach the browser: the bridge keeps them in a Go cookie
	// jar, which withholds Secure cookies from http:// URLs such as the local
	// dev server's. Secure buys nothing there, so leave it off.
	insecure := false
	cfg.CookieSecure = &insecure
	// The live-update stream runs through the service worker, and its first
	// connection can drop while the worker finishes starting. There's no
	// network to lose here, so the "connection lost / restored" toasts only
	// confuse.
	cfg.HideConnectionNotifications = true

	// The site's accent, added the way an app adds its own theme.
	asset.Register(asset.CSSURL("site-theme", "/sandbox/rt/theme.css"))

	app, err := iridium.NewApp(cfg)
	if err != nil {
		return nil, err
	}
	mux := http.NewServeMux()
	app.RegisterPanels(panel.New(mux).
		ID("sandbox").
		Path("sandbox").
		PanelItems(
			shipments.PanelTablePage("shipments", shipments.GetShipmentsTable()).
				NavLabel("Shipments").
				NavIcon(icons.Truck).
				Title("").
				Description("").
				NoVerticalPadding().
				ContentSize(enum.PageSize12Xl),
			// The CSV import from the blog post on events and custom routes.
			importpage.NewImportPage(),
		).
		HideTopBar().
		PanelMiddleware(middleware.Spa)).
		Initialize(mux)
	// The bridge serves the mux itself rather than through app.Serve, so give
	// every request the app (its config, broker and callback errors).
	return app.Middleware(mux), nil
}

func main() {
	h, err := newHandler()
	if err != nil {
		log.Fatal(err)
	}
	serve(h)
}
