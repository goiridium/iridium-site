// Package runner interprets a visitor's form and table with Yaegi and mounts
// them in fixed, precompiled Iridium pages: a list page for the table and
// create/edit pages for the form.
package runner

import (
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/goiridium/iridium-icons/icon/icons"
	iridiumconfig "github.com/goiridium/iridium/config"
	"github.com/goiridium/iridium/core/asset"
	"github.com/goiridium/iridium/core/iridium"
	"github.com/goiridium/iridium/core/panel"
	"github.com/goiridium/iridium/network/middleware"
	"github.com/traefik/yaegi/interp"

	"github.com/goiridium/iridium-site/playground/customers"
	"github.com/goiridium/iridium-site/playground/stdsym"
	"github.com/goiridium/iridium-site/playground/symbols"
)

// prelude goes before the visitor's files, which then read like files
// in the customers package itself: the generated aliases (Form, TextColumn…) are
// in scope unqualified, as they are next to a real model. The blank uses keep
// unused imports from failing the build.
const prelude = `package main

import (
	"fmt"
	"strings"
	"time"

	"github.com/goiridium/iridium-icons/icon"
	"github.com/goiridium/iridium-icons/icon/icons"
	"github.com/goiridium/iridium/core/notification"

	. "github.com/goiridium/iridium-site/playground/customers"
)

var _, _, _, _, _ = fmt.Sprint, strings.ToUpper, time.Now, icons.Mail, notification.New
var _ *icon.Icon
`

var preludeLines = strings.Count(prelude, "\n")

// Files are the visitor's two files.
type Files struct{ Form, Table string }

// Error is a build failure, with its file and position when the interpreter
// gave them.
type Error struct {
	File      string // "form" or "table"
	Line, Col int
	Msg       string
}

func (e *Error) Error() string {
	if e.Line > 0 {
		return fmt.Sprintf("%s:%d:%d: %s", e.File, e.Line, e.Col, e.Msg)
	}
	return e.Msg
}

var posRe = regexp.MustCompile(`^(?:[^:\s]*:)?(\d+):(\d+): ?`)

// Iridium's context types, as the visitor writes them, and the aliases in
// package customers that stand for them: interpreted code can't instantiate a
// compiled generic type itself, so the runner swaps them before interpreting.
var contexts = map[string]string{
	"ctxform.Field":           "FieldContext",
	"ctxform.FormSubmit":      "SubmitContext",
	"ctxdriver.TableCell":     "TableCellContext",
	"ctxdriver.Column":        "ColumnContext",
	"ctxdriver.Table":         "TableDataContext",
	"ctxtable.Table":          "TableContext",
	"ctxtable.TableRowAction": "RowActionContext",
}

var contextRe = regexp.MustCompile(`\*[ \t]*(ctx(?:form|driver|table)\.\w+)(?:\[(?:customers\.)?Customer\])?`)

// unalias writes the visitor's full context types as the aliases.
func unalias(src string) string {
	return contextRe.ReplaceAllStringFunc(src, func(m string) string {
		if a, ok := contexts[contextRe.FindStringSubmatch(m)[1]]; ok {
			return a
		}
		return m
	})
}

// tidy writes the types in an interpreter message the way the visitor does.
var tidy = strings.NewReplacer(
	"github.com/goiridium/iridium-site/playground/customers.", "",
	"github.com/goiridium/iridium/core/context/", "",
	"github.com/goiridium/iridium/core/", "",
	"FieldContext", "*ctxform.Field[Customer]",
	"SubmitContext", "*ctxform.FormSubmit[Customer]",
	"TableCellContext", "*ctxdriver.TableCell[Customer]",
	"ColumnContext", "*ctxdriver.Column",
	"TableDataContext", "*ctxdriver.Table",
	"RowActionContext", "*ctxtable.TableRowAction[Customer]",
	"TableContext", "*ctxtable.Table[Customer]",
)

// toError places an interpreter error in the visitor's files: the source it
// read was the prelude, then the form, then the table.
func toError(formLines int, err error) *Error {
	msg := tidy.Replace(err.Error())
	m := posRe.FindStringSubmatch(msg)
	if m == nil {
		return &Error{Msg: msg}
	}
	line, _ := strconv.Atoi(m[1])
	col, _ := strconv.Atoi(m[2])
	e := &Error{Line: line - preludeLines, Col: col, Msg: msg[len(m[0]):]}
	switch {
	case e.Line <= 0:
		e.Line, e.Col = 0, 0
	case e.Line <= formLines:
		e.File = "form"
	default:
		e.File, e.Line = "table", e.Line-formLines
	}
	return e
}

// Timings reports where a build spent its time.
type Timings struct{ Interp, Eval, Mount time.Duration }

// Build interprets the two files, which declare GetCustomerForm() *CustomerForm
// and GetCustomerTable() *CustomerTable, and returns a handler serving the pages.
func Build(f Files) (h http.Handler, t Timings, berr *Error) {
	defer func() {
		if r := recover(); r != nil {
			h, berr = nil, &Error{Msg: fmt.Sprintf("panic: %v", r)}
		}
	}()
	t0 := time.Now()
	i := interp.New(interp.Options{})
	if err := i.Use(stdsym.Symbols); err != nil {
		return nil, t, toError(0, err)
	}
	if err := i.Use(symbols.Symbols); err != nil {
		return nil, t, toError(0, err)
	}
	t1 := time.Now()
	t.Interp = t1.Sub(t0)
	// One source, as Yaegi scopes imports per evaluation: the prelude, the
	// form, then the table (which may use the form, in a modal say).
	form := strings.TrimSuffix(f.Form, "\n") + "\n"
	if _, err := i.Eval(prelude + unalias(form+f.Table)); err != nil {
		return nil, t, toError(strings.Count(form, "\n"), err)
	}
	getForm, berr := entry[func() *customers.CustomerForm](i, "form", "GetCustomerForm", "func GetCustomerForm() *CustomerForm")
	if berr != nil {
		return nil, t, berr
	}
	getTable, berr := entry[func() *customers.CustomerTable](i, "table", "GetCustomerTable", "func GetCustomerTable() *CustomerTable")
	if berr != nil {
		return nil, t, berr
	}
	fd, td := getForm(), getTable()
	if fd == nil || td == nil {
		return nil, t, &Error{Msg: "GetCustomerForm and GetCustomerTable must not return nil"}
	}
	t2 := time.Now()
	t.Eval = t2.Sub(t1)
	h, err := mount(fd, td)
	if err != nil {
		return nil, t, &Error{Msg: err.Error()}
	}
	t.Mount = time.Since(t2)
	return h, t, nil
}

func entry[F any](i *interp.Interpreter, file, name, want string) (F, *Error) {
	var zero F
	v, err := i.Eval("main." + name)
	if err != nil {
		return zero, &Error{File: file, Msg: "declare " + want + ": the playground's pages use it"}
	}
	fn, ok := v.Interface().(F)
	if !ok {
		return zero, &Error{File: file, Msg: fmt.Sprintf("%s must be %s, not %s", name, want, v.Type())}
	}
	return fn, nil
}

// The site's accent and the framing for the embed, added the way an app adds
// its own theme.
var theme sync.Once

// mount builds the fixed pages around the visitor's form and table.
func mount(f *customers.CustomerForm, t *customers.CustomerTable) (http.Handler, error) {
	theme.Do(func() { asset.Register(asset.CSSURL("playground-theme", "/playground/rt/theme.css")) })
	cfg := iridiumconfig.New()
	cfg.AppName = "Playground"
	cfg.InternalLogLevel = iridiumconfig.LogLevelError
	// Everything runs in the visitor's browser, so these keys guard nothing.
	cfg.AppKey = "aXJpZGl1bS1zaXRlLXNhbmRib3gtbm90LWEtc2VjcmV0"
	cfg.AppEncryptionKey = "aXJpZGl1bS1zaXRlLXNhbmRib3gtbm90LXNlY3JldCE="
	insecure := false
	cfg.CookieSecure = &insecure

	r := customers.Resource("Customers").NavIcon(icons.Users)
	r.Pages(
		customers.ListPage(t).Title("Customers").Description(""),
		customers.CreatePage(f).Title("New customer").Description(""),
		customers.EditPage(f).Title("Edit customer").Description(""),
	)
	app, err := iridium.NewApp(cfg)
	if err != nil {
		return nil, err
	}
	mux := http.NewServeMux()
	app.RegisterPanels(panel.New(mux).
		ID("playground").
		Path("playground").
		PanelItems(r).
		HideTopBar().
		// the modern sidebar, as in the site's demo: a rail of icons
		// that opens on hover, with navigation and the theme switcher
		SidebarStyle(panel.SidebarModern).
		PanelMiddleware(middleware.Spa)).
		Initialize(mux)
	// what the form last saved, for the page's "what your Go code received" pane
	mux.HandleFunc("GET /playground/_last", func(w http.ResponseWriter, _ *http.Request) {
		n, lit, ok := customers.Last()
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"count": n, "go": lit, "ok": ok})
	})
	// put back the sample customers
	mux.HandleFunc("POST /playground/_reset", func(w http.ResponseWriter, _ *http.Request) {
		customers.Reset()
		w.WriteHeader(http.StatusNoContent)
	})
	// The service worker serves the mux itself rather than through
	// app.Serve, so give every request the app (its config, broker and
	// callback errors).
	return app.Middleware(mux), nil
}
