---
title: Why we chose htmx
date: 2026-12-13
author: August Sosick
description: Why Iridium chose htmx, Alpine.js and templ over a JavaScript SPA, and what that means for users who need to break out of the framework.
---

Iridium chose htmx, Alpine.js, and templ intentionally, and part of that was a decision to embrace some of the criticisms using these libraries often carry. Our bet is that a UI framework should be easy for its users to break out of, even if that makes it messier for its maintainers to build.

## Why not an SPA

htmx is often dismissed as a solution for larger applications because users feel it can get messy. Driving interactivity through DOM events, for example, makes issues harder to trace than a JS SPA's centralized state library or reactivity model does. Isolated JS modules that compose behaviour are also easier to refactor and test than inline scripting on elements. I agree with that take for large custom applications developers or agents build themselves. When you own the whole app, you also own its state graph, so a central store can pay for itself. 

A UI framework is different. There, a complex client-side architecture works against users who need to go beyond the behaviour the framework supports. Library maintainers can't delude themselves into believing users need to adhere to their framework's limitations, because we can't anticipate every request, and telling clients they can't have a particular tweak because of some framework-thingy isn't really conducive to long-term business success.

htmx keeps behaviour in inline attributes and DOM events, so users can override the framework's behaviour with simple hooks: the library applies those attributes through the same paths users take to override them. Everything is out in the open, and the language of change is the fundamentals of the web itself, not virtual DOMs or JavaScript abstractions.

Live fields in Iridium (fields that on some event send their nearby form to the server for mutation to then be morphed back) describe their behaviour right on the field itself in clear attributes users understand and can change the same way we set their defaults.

```go
FormInput("Notes").
    Label("Notes").
    Live(),
```

```html
<!-- trimmed to the live attributes -->
<input
  type="text"
  name="Notes"
  data-iridium-live-field="Notes"
  data-iridium-live-policy="replace"
  hx-post="/ops/import/form/live"
  hx-trigger="input changed delay:500ms"
  hx-target="closest form"
  hx-swap="outerMorph"
/>
```

```go
FormInput("Notes").
    Label("Notes").
    Live().
    // Your attributes win over the ones Live adds: send once, when the user leaves the field.
    Attributes(templ.Attributes{"hx-trigger": "change"}),
```

```html
<!-- the one attribute that changes -->
hx-trigger="change"
```

Live fields have no hidden library routes or JSON intermediaries that obscure how behaviour is translated to your client side - the live route sits right there in the field's `hx-post`, and with htmx + Alpine.js, what you see is what you get.

While you can pass props, classes, or styles to a JS component through an attribute-like syntax, you can only change its behaviour through what its author chose to expose. In Iridium the exposed surface is the behaviour itself: the htmx attributes that define it. If Iridium were a JS SPA, overriding behaviour would usually mean swapping the whole component for your own, instead of changing one attribute.

You could fairly point out that an upgrade can still break your overrides if we change our API, and that's true. Headless libraries and copy-in component kits like shadcn/ui avoid the full swap by handing you the component's source, but once your copy diverges, keeping it in step with the original library's fixes and changes becomes your job. Most overrides in Iridium instead change htmx's attributes, like `hx-trigger`, rather than our own components you'd have to read the source of to understand, so we're dependent on a far more mature, stable, and simple API for our behaviour, and so are you when you make changes.

## An example

The live field shows the attributes system, but the events deserve a special mention as well.

One of my favourite demonstration pages is the table preview from an uploaded file on our [demo site](https://demo.goiridium.dev). That page is a collage of some of the library's best features: attributes, events, custom routes, and our orthogonal drivers. It shows how easy it is to break out of Iridium, because it tries to keep high-level abstractions that descend down to basic web fundamentals.

Say your PM wants users importing machine configurations to preview their CSV in a table on the same page, edit it, and then submit it. To do this, you need to create a basic form page with a file uploader, and make the uploader live so the server hears about the file as soon as it lands.

```go
func importForm() *ImportForm {
    return Form().
        SubmitLabel("Add hosts").
        Schema(
            FormFileUpload("Files", uploads.Driver()).
                Label("Inventory file (CSV)").
                AllowedExtensions([]string{".csv"}).
                Live().
                AfterStateUpdatedAs(func(state []string, ctx *ctxform.Field[Import]) ([]string, error) {
                    // state holds the upload's ID. Until the form is submitted, uploads belong to
                    // this open form's draft, so read the file from there.
                    data, name, err := uploads.ReadDraft(state[0], "inventories", ctx.State().Identity().DraftID)
                    if err != nil {
                        return state, nil
                    }
                    // Parse the CSV into this user's list of hosts, which the table reads.
                    inventory.Store(userID(ctx), name, data)
                    // Both events go back in the response's HX-Trigger header.
                    ctx.Trigger("refresh-table", nil) // Iridium's table reloads
                    ctx.Trigger("fleet-import", nil)  // our status badges reload
                    return state, nil
                }),
        ).
        Action(addHosts)
}
```

When the upload finishes, the live field posts the form. The `AfterStateUpdatedAs` hook parses the CSV into a slice of Go structs, one draft per user, and sends two events back in the response's `HX-Trigger` header. Nothing has touched the database yet.

The preview is a normal Iridium table under the form. Instead of a database driver it uses the slice driver, so it reads, filters, and edits that in-memory slice directly:

```go
func Driver(userID uint) *slicedriver.SliceDriver[Candidate] {
    d := For(userID) // this user's draft: its own Lines and lock
    return slicedriver.New(&d.Lines, &d.Mu).
        WithFilter("Status", func(c *Candidate, f driver.Filter) bool {
            return f.Get() == "" || c.Status == f.Get()
        })
}

func InventoryTable() *CandidateTable {
    return Table().
        // Each signed-in user has their own draft, so pick it per request.
        DriverFn(func(ctx *ctxdriver.TableResolve) (driver.IDriver[Candidate], error) {
            return Driver(userID(ctx)), nil
        }).
        ClickModalForm(candidateForm()).
        Columns(
            TextColumn("Name").Label("Host"),
            SelectColumn("Rack").
                Options(rackOptions()).
                UpdateUsing(func(state string, ctx *ctxtable.InlineEdit[Candidate]) error {
                    ctx.Model.Rack = state
                    return save(ctx) // re-runs the checks, then sends refresh-table and fleet-import
                }),
            BadgeColumn("Status"),
        ).
        ViewHookFn(irtable.HookToolbarStart, statusHook).
        Filters(TabFilter("Status").AboveTable())
}
```

The table reloads when it hears `refresh-table`. Users fix a host's rack or role in the cell, or click the row to edit the rest in a modal. Each edit re-checks the draft and sends the same two events, and the status tabs move a fixed host out of "Skipped" as soon as the table reloads.

This is where events and custom routes come in. The PM also wants a summary of how many hosts are ready. That isn't an Iridium component. It's a row of badges we wrote by hand and dropped into the table's toolbar through a view hook. It listens for the event with plain htmx and fetches a fresh copy from a custom route on the page:

```go
CustomRoutes(func(mux wrapper.IMux) {
    mux.HandleFunc("GET /summary", summaryRoute)
})
```

```html
<div class="demo-badges" role="status"
     hx-get="/ops/import/summary"
     hx-trigger="fleet-import from:body"
     hx-target="this"
     hx-swap="outerHTML">
  <span class="demo-badge">Ready <b>6</b></span>
  <span class="demo-badge">Skipped <b>3</b></span>
</div>
```

Iridium's own table and our custom badges both respond to events sent from the same server handler. When the user submits, the form's action reads the slice, adds the hosts that passed their checks, and redirects to the hosts page.

None of these pieces needed a special integration point. The upload is a live field, the preview is a table on a different driver, and the summary is HTML with two htmx attributes, placed in the table's toolbar with a view hook. If the PM asks for something we never planned for, there's an obvious place to put it.

> **Try it yourself:** start the live page below, press **Load sample**, then change a host's rack in the table. On the left you'll see each event the server sends and what on the page listens for it, outlined in the page as it fires. On the right are the requests those listeners make. The full app is in [the demo](https://demo.goiridium.dev/ops/import) under **Import hosts**.

<div class="sb-embed" data-path="/sandbox/import" data-label="import hosts" data-events='{"refresh-table": {"label": "the table, inside Alpine.js", "kind": "hidden", "selector": "[x-data=\"global_table\"]"}}'><p>The live page needs JavaScript.</p></div>


## Shortcomings

The biggest cost is the ecosystem. React and Vue have years of component libraries for drag-and-drop, rich text editing, and data grids, and you can't drop those into an Iridium page without a bridge. If you really need one, web components are the escape hatch, but they're meant as an exception, not the library's happy path.

The other shortcoming is some inconsistency where htmx and Alpine.js fight each other a little. Iridium can't rely purely on htmx for certain complex components like tables and select components. To deliver rich experiences there we needed to rely on custom Alpine data components which hide their internals from a user reading their page's HTML. The import table above is one: it listens for `refresh-table` inside its Alpine component, not through an attribute you can see. However, you are still easily able to access the table's [Alpine methods and state](https://docs.goiridium.dev/v1/docs/tables/alpine), but the behaviour isn't in inline attributes, so a little more work is required. You may also need to override the component itself for truly different behaviour, the same full swap we criticized SPAs for above.

We also haven't yet provided as many hooks and integrations for users as we could, or clear guides and docs on this pathway to customization, but we're in alpha, so those will come with time. The intention was still to keep things open through locality of behaviour and plain attributes with exceptions like these rather than accept a model that obscures behaviour as a default.

**JS SPAs are cleaner to build with, but what are library designers optimizing for? Their own library being easy to develop, or their users' apps being easy to build and break out of when we get things wrong or leave out special cases?**

[Try the Import hosts page in the demo](https://demo.goiridium.dev/ops/import)

[Discuss this post on GitHub](https://github.com/goiridium/iridium/discussions/88)
