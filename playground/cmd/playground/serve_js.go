//go:build js && wasm

package main

import (
	"log"
	"net/http"
	"syscall/js"

	"github.com/goiridium/iridium-site/playground/runner"
	"github.com/goiridium/iridium-wasm/wasm"
)

// serve answers the service worker (public/playground/sw.js), which calls irRun
// with the visitor's code.
func serve(h http.Handler) {
	// irRun({form, table}) -> Promise<{ok, error, file, line, col, interpMs, evalMs, mountMs}>
	js.Global().Set("irRun", js.FuncOf(func(_ js.Value, args []js.Value) any {
		src := runner.Files{Form: args[0].Get("form").String(), Table: args[0].Get("table").String()}
		return js.Global().Get("Promise").New(js.FuncOf(func(_ js.Value, p []js.Value) any {
			go func() {
				t, err := run(src)
				out := js.Global().Get("Object").New()
				out.Set("ok", err == nil)
				if err != nil {
					out.Set("error", err.Msg)
					out.Set("file", err.File)
					out.Set("line", err.Line)
					out.Set("col", err.Col)
				}
				out.Set("interpMs", t.Interp.Seconds()*1000)
				out.Set("evalMs", t.Eval.Seconds()*1000)
				out.Set("mountMs", t.Mount.Seconds()*1000)
				p[0].Invoke(out)
			}()
			return nil
		}))
	}))
	log.Fatal(wasm.Serve("", h))
}
