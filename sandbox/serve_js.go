//go:build js && wasm

package main

import (
	"log"
	"net/http"

	"github.com/goiridium/iridium-wasm/wasm"
)

// serve answers the service worker (public/sandbox/sw.js).
func serve(h http.Handler) {
	log.Fatal(wasm.Serve("", h))
}
