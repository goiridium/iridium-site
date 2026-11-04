// Command sandbox is the Iridium app behind the live table on goiridium.dev.
// Built for GOOS=js GOARCH=wasm it runs inside a service worker in the
// visitor's browser (bridge_js.go); built natively it is a plain HTTP server
// for working on the demo (serve.go).
package main

import (
	"net/http"

	"github.com/iridiumgo/iridium-icons/icon/icons"
	iridiumconfig "github.com/iridiumgo/iridium/config"
	"github.com/iridiumgo/iridium/core/asset"
	"github.com/iridiumgo/iridium/core/enum"
	"github.com/iridiumgo/iridium/core/iridium"
	"github.com/iridiumgo/iridium/core/panel"
	"github.com/iridiumgo/iridium/network/middleware"

	"github.com/goiridium/iridium-site/sandbox/shipments"
)

func newHandler() http.Handler {
	cfg := iridiumconfig.NewIridiumConfig()
	cfg.AppName = "Iridium"
	cfg.InternalLogLevel = "error"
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

	// The site's cobalt accent, added the way an app adds its own theme.
	asset.Register(asset.CSSURL("site-theme", "/sandbox/rt/theme.css"))

	mux := http.NewServeMux()
	iridium.NewIridiumApp(cfg).
		RegisterPanels(panel.NewPanel(mux).
			ID("sandbox").
			Path("sandbox").
			PanelItems(
				shipments.PanelTablePage("shipments", shipments.GetShipmentsTable()).
					NavigationLabel("Shipments").
					NavigationIcon(icons.Truck).
					Title("").
					Description("").
					NoVerticalPadding().
					ContentSize(enum.PageSize12Xl),
			).
			HideTopBar().
			PanelMiddleware(middleware.Spa)).
		Initialize(mux)
	return mux
}

func main() { serve(newHandler()) }
