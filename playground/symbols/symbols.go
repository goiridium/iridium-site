// Package symbols exports the precompiled packages to the Yaegi interpreter.
package symbols

import "reflect"

//go:generate yaegi extract -name symbols github.com/goiridium/iridium-site/playground/customers

var Symbols = map[string]map[string]reflect.Value{}
