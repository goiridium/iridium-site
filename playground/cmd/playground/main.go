// Command playground runs in a service worker: it interprets the visitor's
// resource with Yaegi (runner) and serves the resulting Iridium panel.
package main

import (
	"fmt"
	"net/http"
	"sync/atomic"

	"github.com/goiridium/iridium-site/playground/runner"
)

var current atomic.Pointer[http.Handler]

// run builds src and, if it compiles, makes it the live panel. A failed
// build leaves the last good one serving.
func run(f runner.Files) (runner.Timings, *runner.Error) {
	h, t, err := runner.Build(f)
	if err == nil {
		current.Store(&h)
	}
	return t, err
}

func handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := current.Load()
		if h == nil {
			http.Error(w, "no code has run yet", http.StatusServiceUnavailable)
			return
		}
		// Outside net/http.Server nothing recovers a handler's panic, and an
		// uncaught one ends the Go program: the whole playground. Visitor code
		// panics easily (nil map, index out of range), so answer 500 instead.
		defer func() {
			if p := recover(); p != nil {
				http.Error(w, fmt.Sprintf("your code panicked: %v", p), http.StatusInternalServerError)
			}
		}()
		(*h).ServeHTTP(w, r)
	})
}

func main() {
	// the page sends the first step's code once Iridium is up
	serve(handler())
}
