//go:build !(js && wasm)

package main

import (
	"flag"
	"log"
	"net/http"
)

// serve runs the demo as a normal server: go run . -addr :8790
func serve(h http.Handler) {
	addr := flag.String("addr", "127.0.0.1:8790", "listen address")
	flag.Parse()
	log.Printf("demo on http://%s/sandbox/shipments", *addr)
	log.Fatal(http.ListenAndServe(*addr, h))
}
