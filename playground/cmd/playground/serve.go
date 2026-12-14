//go:build !(js && wasm)

package main

import (
	"log"
	"net/http"
)

func serve(h http.Handler) {
	log.Println("http://127.0.0.1:8791/playground/tasks")
	log.Fatal(http.ListenAndServe("127.0.0.1:8791", h))
}
