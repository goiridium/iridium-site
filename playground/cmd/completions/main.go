// Command completions writes the playground editor's completion data: every
// helper the visitor's code can call (the generated aliases in package customers,
// the packages the prelude imports), and for each type they return, its
// methods and fields with signatures and doc comments. Chains are followed
// through each method's result type, so the editor can complete
// Form(...).Schema(...) and ctx.Model.Name alike.
//
//	go run ./cmd/completions > ../public/playground/rt/completions.json
package main

import (
	"encoding/json"
	"go/ast"
	"go/doc"
	"go/token"
	"go/types"
	"log"
	"os"
	"sort"
	"strings"

	"golang.org/x/tools/go/packages"
)

const modelPath = "github.com/goiridium/iridium-site/playground/customers"

// the packages the prelude imports, by the name the visitor's code uses
var imported = map[string]string{
	"fmt":          "fmt",
	"strings":      "strings",
	"time":         "time",
	"icons":        "github.com/goiridium/iridium-icons/icon/icons",
	"icon":         "github.com/goiridium/iridium-icons/icon",
	"notification": "github.com/goiridium/iridium/core/notification",
}

// Member is something after a dot (or a bare name at the top level).
type Member struct {
	Name   string `json:"n"`
	Kind   string `json:"k"`           // f func, m method, v field/var, c const, t type
	Sig    string `json:"s,omitempty"` // (label string) *InputResolvable
	Params int    `json:"p,omitempty"` // required parameters (not counting a trailing variadic)
	Doc    string `json:"d,omitempty"`
	Type   string `json:"t,omitempty"` // key into Types for what it returns / is
	Field  bool   `json:"fa,omitempty"`
}

type Out struct {
	Globals []Member            `json:"globals"`
	Pkgs    map[string][]Member `json:"pkgs"`
	Types   map[string][]Member `json:"types"`
	Fields  []Member            `json:"fields"` // Customer's fields, for "Name" in FormInput("Name")
}

var (
	docs  = map[token.Pos]string{} // a declaration's name position -> its doc
	out   = Out{Pkgs: map[string][]Member{}, Types: map[string][]Member{}}
	queue []types.Type
	model types.Type
)

func main() {
	paths := []string{modelPath}
	for _, p := range imported {
		paths = append(paths, p)
	}
	cfg := &packages.Config{Mode: packages.NeedName | packages.NeedTypes | packages.NeedSyntax | packages.NeedDeps | packages.NeedImports | packages.NeedTypesInfo}
	pkgs, err := packages.Load(cfg, paths...)
	if err != nil {
		log.Fatal(err)
	}
	byPath := map[string]*packages.Package{}
	packages.Visit(pkgs, nil, func(p *packages.Package) {
		byPath[p.PkgPath] = p
		for _, f := range p.Syntax {
			for _, d := range f.Decls {
				switch d := d.(type) {
				case *ast.FuncDecl:
					docs[d.Name.Pos()] = d.Doc.Text()
				case *ast.GenDecl:
					for _, s := range d.Specs {
						switch s := s.(type) {
						case *ast.TypeSpec:
							docs[s.Name.Pos()] = pick(s.Doc, d.Doc)
						case *ast.ValueSpec:
							for _, n := range s.Names {
								docs[n.Pos()] = pick(s.Doc, d.Doc, s.Comment)
							}
						}
					}
				case nil:
				}
			}
			ast.Inspect(f, func(n ast.Node) bool {
				if st, ok := n.(*ast.StructType); ok {
					for _, fl := range st.Fields.List {
						for _, nm := range fl.Names {
							docs[nm.Pos()] = pick(fl.Doc, fl.Comment)
						}
					}
				}
				return true
			})
		}
	})
	ev := byPath[modelPath]
	if ev == nil || len(ev.Errors) > 0 {
		log.Fatalf("loading %s: %v", modelPath, ev.Errors)
	}
	model = ev.Types.Scope().Lookup("Customer").Type()

	// top level: everything package customers exports (dot-imported)
	scope := ev.Types.Scope()
	for _, name := range scope.Names() {
		obj := scope.Lookup(name)
		if !obj.Exported() || hidden[name] {
			continue
		}
		out.Globals = append(out.Globals, member(obj, false))
	}
	for name, path := range imported {
		p := byPath[path]
		var ms []Member
		for _, n := range p.Types.Scope().Names() {
			if obj := p.Types.Scope().Lookup(n); obj.Exported() {
				ms = append(ms, member(obj, false))
			}
		}
		out.Pkgs[name] = ms
		out.Globals = append(out.Globals, Member{Name: name, Kind: "p", Doc: "package " + path})
	}
	// Customer's fields
	st := model.Underlying().(*types.Struct)
	for i := 0; i < st.NumFields(); i++ {
		out.Fields = append(out.Fields, member(st.Field(i), true))
	}
	for len(queue) > 0 {
		t := queue[0]
		queue = queue[1:]
		k := key(t)
		if _, done := out.Types[k]; done || k == "" {
			continue
		}
		out.Types[k] = nil // mark before recursing
		out.Types[k] = members(t)
	}
	enc := json.NewEncoder(os.Stdout)
	if err := enc.Encode(out); err != nil {
		log.Fatal(err)
	}
}

func pick(gs ...*ast.CommentGroup) string {
	for _, g := range gs {
		if t := g.Text(); t != "" {
			return t
		}
	}
	return ""
}

// key names a type for the Types table: the named type behind any pointer,
// e.g. "fields.InputResolvable[Customer]".
func key(t types.Type) string {
	t = types.Unalias(t)
	if p, ok := t.(*types.Pointer); ok {
		t = types.Unalias(p.Elem())
	}
	n, ok := t.(*types.Named)
	if !ok || n.Obj().Pkg() == nil {
		return ""
	}
	return types.TypeString(n, qual)
}

// qual writes package names short, and the model as plain Customer.
func qual(p *types.Package) string {
	if p.Path() == modelPath {
		return ""
	}
	return p.Name()
}

func enqueue(t types.Type) string {
	k := key(t)
	if k != "" {
		if _, done := out.Types[k]; !done {
			queue = append(queue, t)
		}
	}
	return k
}

// asWritten shows types the way the visitor's code names them.
var asWritten = strings.NewReplacer(
	"collections.Pair[string, string]", "Pair",
	"*form.FormDefinitionResolvable[Customer]", "*CustomerForm",
	"*table.TableDefinition[Customer]", "*CustomerTable",
)

// the aliases the runner swaps the context types for: the visitor writes the
// real types (see runner.contexts), so these aren't offered
var hidden = map[string]bool{"FieldContext": true, "SubmitContext": true, "TableCellContext": true, "ColumnContext": true,
	"TableDataContext": true, "TableContext": true, "RowActionContext": true, "Reset": true, "Last": true, "Seed": true}

func short(s string) string {
	s = doc.Synopsis(strings.TrimSpace(s))
	if len(s) > 240 {
		s = s[:237] + "…"
	}
	return s
}

func member(obj types.Object, field bool) Member {
	m := Member{Name: obj.Name(), Doc: short(docs[obj.Pos()])}
	switch o := obj.(type) {
	case *types.Func:
		sig := o.Type().(*types.Signature)
		if sig.TypeParams().Len() > 0 {
			m.Kind = "x" // generic: not callable from the interpreter
			return m
		}
		m.Kind = "f"
		if sig.Recv() != nil {
			m.Kind = "m"
		}
		m.Sig, m.Params = signature(sig)
		if sig.Results().Len() > 0 {
			m.Type = enqueue(sig.Results().At(0).Type())
		}
	case *types.Var:
		m.Kind = "v"
		m.Sig = asWritten.Replace(types.TypeString(o.Type(), qual))
		m.Type = enqueue(o.Type())
		m.Field = field
	case *types.Const:
		m.Kind = "c"
		m.Sig = types.TypeString(o.Type(), qual)
	case *types.TypeName:
		m.Kind = "t"
		m.Sig = types.TypeString(o.Type(), qual)
		enqueue(o.Type())
		m.Type = key(o.Type())
	}
	return m
}

func signature(sig *types.Signature) (string, int) {
	var b strings.Builder
	b.WriteString("(")
	req := sig.Params().Len()
	for i := 0; i < sig.Params().Len(); i++ {
		p := sig.Params().At(i)
		if i > 0 {
			b.WriteString(", ")
		}
		if p.Name() != "" {
			b.WriteString(p.Name() + " ")
		}
		ts := types.TypeString(p.Type(), qual)
		if sig.Variadic() && i == sig.Params().Len()-1 {
			ts = "..." + strings.TrimPrefix(ts, "[]")
			req--
		}
		b.WriteString(ts)
	}
	b.WriteString(")")
	if r := sig.Results(); r.Len() == 1 {
		b.WriteString(" " + types.TypeString(r.At(0).Type(), qual))
	} else if r.Len() > 1 {
		b.WriteString(" " + types.TypeString(r, qual))
	}
	return asWritten.Replace(b.String()), req
}

// members lists t's exported methods (through a pointer, with promoted ones)
// and, for structs, its exported fields.
func members(t types.Type) []Member {
	base := types.Unalias(t)
	if p, ok := base.(*types.Pointer); ok {
		base = types.Unalias(p.Elem())
	}
	var ms []Member
	seen := map[string]bool{}
	mset := types.NewMethodSet(types.NewPointer(base))
	for i := 0; i < mset.Len(); i++ {
		f := mset.At(i).Obj()
		if !f.Exported() || seen[f.Name()] {
			continue
		}
		seen[f.Name()] = true
		if m := member(f, false); m.Kind != "x" {
			ms = append(ms, m)
		}
	}
	if st, ok := base.Underlying().(*types.Struct); ok {
		for i := 0; i < st.NumFields(); i++ {
			if f := st.Field(i); f.Exported() && !seen[f.Name()] && !f.Embedded() {
				ms = append(ms, member(f, true))
			}
		}
	}
	sort.Slice(ms, func(a, b int) bool { return ms[a].Name < ms[b].Name })
	return ms
}
