// smoke builds each version named on the command line (a form file and a
// table file, joined by a comma) with the playground's runner, natively, and
// fetches the pages it serves.
package main

import (
	"fmt"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"

	"github.com/goiridium/iridium-site/playground/runner"
)

func read(p string) string {
	b, err := os.ReadFile(p)
	if err != nil {
		panic(err)
	}
	return string(b)
}

func main() {
	failed := 0
	for _, arg := range os.Args[1:] {
		form, table, _ := strings.Cut(arg, ",")
		name := strings.TrimSuffix(filepath.Base(form), ".form.go")
		h, t, berr := runner.Build(runner.Files{Form: read(form), Table: read(table)})
		expectErr := strings.HasPrefix(name, "expect-error")
		if berr != nil || expectErr {
			fmt.Printf("%-24s build error: %v\n", name, berr)
			if (berr != nil) != expectErr {
				failed++
			}
			continue
		}
		fmt.Printf("%-24s ok in %-9v", name, (t.Interp + t.Eval + t.Mount).Round(1000))
		for _, p := range []string{"/playground/customers", "/playground/customers/create", "/playground/customers/1/edit"} {
			w := httptest.NewRecorder()
			h.ServeHTTP(w, httptest.NewRequest("GET", p, nil))
			body, _ := io.ReadAll(w.Result().Body)
			if d := os.Getenv("DUMP"); d != "" {
				os.WriteFile(filepath.Join(d, name+strings.ReplaceAll(p, "/", "_")+".html"), body, 0o644)
			}
			fmt.Printf(" %s %d", strings.TrimPrefix(p, "/playground/customers"), w.Code)
			if w.Code != 200 {
				failed++
			}
		}
		fmt.Println()
	}
	os.Exit(failed)
}
