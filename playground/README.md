# Playground spike

Spike for a live playground on goiridium.dev: the visitor edits Iridium Go code,
Yaegi interprets it in the browser, and a precompiled Iridium serves the
resulting panel from a service worker into an iframe. Not wired into the home
page; `public/playground-test.html` is a bare test page.

## Layout

The page is `/playground` (unlisted, noindex), built from:

- `site/pages/playground.html`, `site/assets/playground.css`, `site/assets/playground.js`:
  the editor (a transparent textarea over highlighted code), the steps bar, the
  live frame and the "Try" buttons. The look reuses the home page's forge.
- `site/assets/playground-steps.js`: the build it plays (`STEPS`, each the whole
  file at that point) and the one-click changes (`TRIES`, code → code). The page
  types from one version to the next with a line diff, so a step or a try is
  just "the code after".
- `public/playground/sw.js`: serves `/playground/*` from the wasm, takes `run`
  messages, reports download progress and requests.

The Go side (this folder):

- `customers/`: the precompiled model (`Customer`), its slice driver (`CustomerStore`),
  the generated aliases (`event_iridium.go`) and `SubmitContext`.
- `symbols/`, `stdsym/`: `yaegi extract` output (the customers package, a few
  Iridium packages, icons; a small stdlib subset).
- `runner/`: wraps the visitor's code in a hidden prelude (imports, with the
  customers package dot-imported so the code reads like a file next to the model),
  interprets it, calls `Build() *CustomerForm` and mounts it as a panel form page.
  Errors come back with lines in the visitor's code. `/playground/_last`
  returns the last saved Customer as a Go literal for the "what your Go code
  received" pane.
- `cmd/playground`: the wasm entry; `cmd/smoke`: the same build, natively.

Commands:

    npm run playground         # build the wasm into public/playground/rt/
    npm run playground:check   # build every step and try natively against real Iridium
    npm run build              # then the site, as usual

## Findings (2026-12-13, Iridium v0.3.0-alpha.10, Yaegi v0.16.3, Go 1.27.4)

1. **Generics: the visitor can't declare their own model.** `yaegi extract`
   silently drops every generic (`form.New`, `driver.IDriver`,
   `slicedriver.New`, `table.New`...) and emits broken code for some generic
   types (`notification.Action`, removed by hand). Go can't instantiate a
   compiled generic with a type that only exists in the interpreter, so a newer
   Yaegi won't fix this. What works: precompile the model and run
   `cmd/alias` on it. The non-generic wrappers (`Table`, `TextColumn`, `Form`,
   `FormInput`, `Resource`, `ListPage`...) and type aliases (`TaskTable`,
   `TableCellContext`, `Pair`) extract cleanly. Interpreted closures passed to
   compiled Iridium (`StateFn`, action `Callback`) work, and so do composite
   literals of instantiated types (`[]Pair{{Key: .., Value: ..}}`). Gap: a
   callback context the generator doesn't alias (`*ctxtable.Table[Task]`)
   can't be written, so `task/contexts.go` names them by hand.
2. **Bundle size.** The sandbox today is 28 MB raw / 5.8 MB gzip. The
   playground with Yaegi's full stdlib table is 71 MB / 12.8 MB. With the
   stdlib subset it's 49 MB / 8.5 MB gzip (5.7 MB brotli). The icon table adds
   only ~0.1 MB gzip.
3. **Sessions/cookies work.** The sandbox bridge already keeps cookies in a Go
   `cookiejar` inside the wasm. Saving the edit form (session + CSRF) through
   the service worker persisted, so no demo-only session is needed.
4. **Speed.** Boot (8.5 MB from localhost + compile + first interpret) took
   ~0.4 s in headless Chromium. A re-run takes ~15 ms (interp ~10, eval ~5,
   mount <1). Rebuilding the panel on every run is fine: no global
   registration conflicts.
5. **Panics.** Outside `net/http.Server` nothing recovers a handler panic, so a
   nil-map write in a visitor's callback ended the Go program ("Go program has
   already exited"). `cmd/playground` now recovers and answers 500.
6. **Infinite loops can't be stopped in wasm.** `EvalWithContext` stops
   `for {}` natively after the deadline, but under wasm the timer never fires
   because the spinning goroutine never yields to JS. The worker freezes.
   Fix for the real build: run the wasm in a dedicated Worker the page can
   `terminate()` (the service worker forwards requests to it), or patch Yaegi
   to check a wall-clock budget on loop back-edges.

## Form playground (round 2)

- Six-step build, typed in like the hero, each step run by the real Iridium:
  field → label/placeholder/required → select → live switch + VisibleFn →
  two columns, date, number → save. Between steps the page drives the real
  form: submits it empty, opens the select, toggles Online (the server shows
  and hides BillingEmail), fills it in and saves; the saved `customers.Customer` shows below.
- Then the editor is the visitor's: edits rebuild 650 ms after typing stops
  (⌘/Ctrl+Enter at once), Enter keeps the indent, a failed build marks the line
  and leaves the last good form up. Clicking the code during the build skips to
  the end; clicking a step jumps to it.
- Try: email field, MinLength, help text, select → radio, color picker, three
  columns, uppercase via MutateStateBeforeValidation, and a typo.
- A full run takes ~30 s; a rebuild is ~15-25 ms in Go, ~60 ms to the screen.
- Iridium quirk seen: after a create, the form re-renders with fresh server
  state (Online=false) while the browser keeps the visitor's values (switch
  still on), so VisibleFn hides Link under a checked switch. The build reloads
  the form after its save to avoid showing it.
- Generic methods (Go 1.27) such as `ctx.GetAs[bool]` can't be called from
  Yaegi; the examples use `ctx.Get`.

## Form and table, fixed pages, completions (round 3)

- The visitor edits two files, `customer_form.go` (`func GetCustomerForm() *CustomerForm`)
  and `customer_table.go` (`func GetCustomerTable() *CustomerTable`). The runner mounts
  them in fixed pages: `ListPage(table)`, `CreatePage(form)`, `EditPage(form)`.
  The table can use the form (`ClickModalForm(GetCustomerForm())`).
- Both files are evaluated as one source (prelude + form + table): Yaegi scopes
  imports per `Eval`, so a second `Eval` with the prelude's imports fails
  ("redeclared"). Error lines are mapped back to the right file.
- `customers.Reset()` seeds six sample customers; `POST /playground/_reset` puts them
  back (Replay and Reset call it).
- Completions: `cmd/completions` loads package customers and the prelude's imports
  with `go/packages` and writes `public/playground/rt/completions.json`
  (helpers in scope, then each reachable type's methods and fields with
  signature and doc synopsis; generics the interpreter can't call are left out).
  1.1 MB raw, ~117 KB gzipped, mostly the 1743 icons. The editor resolves the
  chain before a dot (`Form(...).Schema(FormInput("Name").` → InputResolvable,
  `ctx.Model.` → Customer via the `ctx FieldContext` parameter), and offers
  Customer's field names inside `FormX("` / `XColumn("` / `XFilter("`.
  Ctrl+Space opens it anywhere.
