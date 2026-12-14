// The playground's script. The visitor edits two files, a form and a table;
// the pages around them (a list page for the table, create and edit pages for
// the form) are fixed in playground/runner.
//
// STEPS is the build the page plays when it opens: each step is both files at
// that point, and names the one it changes. TRIES are the one-click changes,
// each a function from a file's code to its new code (null when the code no
// longer has what it changes). playground.js animates the editor from one
// version to the next and runs each one in Iridium.
// scripts/playground-check.mjs builds every version natively.
(function (root) {
  const gen = () => '//go:generate go run github.com/goiridium/iridium/cmd/alias -type=Customer';

  /* ---------------- customer_form.go ---------------- */
  const name0 = ['\t\t\tFormInput("Name"),'];
  const name1 = [
    '\t\t\tFormInput("Name").',
    '\t\t\t\tLabel("Company").',
    '\t\t\t\tPlaceholder("Gopher Supply Co").',
    '\t\t\t\tRequired(),',
  ];
  const plan = ['\t\t\tFormSelect("Plan").Options(Plans()),'];
  const invoice = [
    '\t\t\tFormSwitch("Invoiced").Label("Pay by invoice").Live(),',
    '\t\t\tFormInput("BillingEmail").Email().',
    '\t\t\t\tVisibleFn(func(ctx *ctxform.Field[Customer]) (bool, error) {',
    '\t\t\t\t\tinvoiced, _ := ctx.Get("Invoiced")',
    '\t\t\t\t\treturn invoiced == "true", nil',
    '\t\t\t\t}),',
  ];
  // laid out: the name and the billing email take the full width, so the
  // rest pair up (Plan | Invoiced, Signed up | Seats) either way
  const name2 = [...name1.slice(0, -1), '\t\t\t\tRequired().', '\t\t\t\tColumnSpanFull(),'];
  const invoice2 = invoice.map(l => l.replace('FormInput("BillingEmail").Email().', 'FormInput("BillingEmail").Email().ColumnSpanFull().'));
  const more = [
    '\t\t\tFormTime("SignedUpAt").Label("Signed up"),',
    '\t\t\tFormInput("Seats").Integer().MinValue(1),',
  ];
  function form(fields, o = {}) {
    return [
      gen(), '',
      'func GetCustomerForm() *CustomerForm {',
      '\treturn Form(CustomerStore()).',
      ...(o.cols ? ['\t\tSchemaColumnsFixed(2).'] : []),
      ...(o.submit ? ['\t\tSubmitLabel("Save customer").'] : []),
      '\t\tSchema(',
      ...fields,
      '\t\t)',
      '}', '',
    ].join('\n');
  }

  /* ---------------- customer_table.go ---------------- */
  const cols0 = ['\t\t\tTextColumn("Name"),'];
  const cols1 = [
    '\t\t\tTextColumn("Name"),',
    '\t\t\tBadgeColumn("Plan"),',
    '\t\t\tTextColumn("SignedUpAt"),',
    '\t\t\tTextColumn("Seats"),',
  ];
  const cols2 = [
    '\t\t\tTextColumn("Name").Searchable().Sortable(),',
    '\t\t\tBadgeColumn("Plan").',
    '\t\t\t\tCustomColorFn(func(ctx *ctxdriver.TableCell[Customer]) (string, error) {',
    '\t\t\t\t\treturn PlanColor(ctx.Model.Plan), nil',
    '\t\t\t\t}),',
    '\t\t\tTextColumn("SignedUpAt").Label("Signed up").Date().Sortable(),',
    '\t\t\tTextColumn("Seats").Suffix(" seats").Sortable(),',
  ];
  const filters = [
    '\t\tFilters(',
    '\t\t\tTabFilter("Plan").Tabs(Plans()).Pinned(),',
    '\t\t\tSwitchFilter("Invoiced"),',
    '\t\t).',
  ];
  const modal = [
    '\t\tClickModalTitle("Edit customer").',
    '\t\tClickModalForm(GetCustomerForm()).',
  ];
  function table(cols, o = {}) {
    return [
      gen(), '',
      'func GetCustomerTable() *CustomerTable {',
      '\treturn Table(CustomerStore()).',
      ...(o.filters ? filters : []),
      ...(o.modal ? modal : []),
      '\t\tColumns(',
      ...cols,
      '\t\t)',
      '}', '',
    ].join('\n');
  }

  const F = [form(name0), form([...name1, ...plan]), form([...name1, ...plan, ...invoice]), form([...name2, ...plan, ...invoice2, ...more], { cols: true, submit: true })];
  const T = [table(cols0), table(cols1), table(cols2), table(cols2, { filters: true, modal: true })];

  // file: the file the step changes. what: its tab. say: the status line.
  // show: what playground.js does in the panel once the step has rendered.
  const STEPS = [
    { file: 'form', what: 'Add a field', say: 'One field, bound to <b>Customer.Name</b>', form: F[0], table: T[0] },
    { file: 'form', what: 'Customize it', say: 'A label, a placeholder, a <b>required</b> rule and a select', form: F[1], table: T[0], show: 'customize' },
    { file: 'form', what: 'Make it react', say: '<b>VisibleFn</b> runs on the server as you toggle', form: F[2], table: T[0], show: 'toggleInvoice' },
    { file: 'form', what: 'Lay it out', say: 'Two columns, full-width name and billing email, a date and a number; then save', form: F[3], table: T[0], show: 'fillAndSave' },
    { file: 'table', what: 'Add columns', say: 'A table over the same <b>CustomerStore()</b>', form: F[3], table: T[1] },
    { file: 'table', what: 'Customize them', say: 'Sorting, search, formats and a colour for each plan', form: F[3], table: T[2], show: 'sortAndSearch' },
    { file: 'table', what: 'Filter and edit', say: 'Filters, and your form in a modal on row click', form: F[3], table: T[3], show: 'filterAndEdit' },
  ];

  // insert lines before the closing paren of the last block (Schema / Columns)
  const beforeClose = (ls, add) => { const i = ls.lastIndexOf('\t\t)'); return i < 0 ? null : [...ls.slice(0, i), ...add, ...ls.slice(i)]; };
  const after = (ls, re, add) => { const i = ls.findIndex(l => re.test(l)); return i < 0 ? null : [...ls.slice(0, i + 1), ...add, ...ls.slice(i + 1)]; };
  const has = (code, s) => code.includes(s);
  const L = fn => code => { if (code == null) return null; const out = fn(code.split('\n'), code); return out ? out.join('\n') : null; };
  const replace = (from, to) => L((ls, c) => has(c, from) ? ls.map(l => l.replace(from, to)) : null);

  const TRIES = [
    { file: 'form', id: 'email', label: 'Add a contact email', hint: 'validated, with an icon',
      fn: L((ls, c) => has(c, '"Email"') ? null : beforeClose(ls, ['\t\t\tFormInput("Email").Email().PrefixIcon(icons.Mail),'])) },
    { file: 'form', id: 'minlen', label: 'Require 3+ characters', hint: 'a rule checked in Go',
      fn: L((ls, c) => has(c, 'MinLength') ? null : after(ls, /Placeholder\(|FormInput\("Name"\)\.$/, ['\t\t\t\tMinLength(3).'])) },
    { file: 'form', id: 'hint', label: 'Add help text', hint: 'a description under a field',
      fn: L((ls, c) => has(c, 'Description("') ? null : after(ls, /Label\("Company"\)\./, ['\t\t\t\tDescription("As it appears on invoices.").'])) },
    { file: 'form', id: 'radio', label: 'Select → radio', hint: 'swap the field type', fn: replace('FormSelect("Plan")', 'FormRadio("Plan")') },
    { file: 'form', id: 'upper', label: 'Uppercase the name', hint: 'AfterStateUpdated, live',
      fn: L((ls, c) => has(c, 'AfterStateUpdated') ? null : after(ls, /Placeholder\(|FormInput\("Name"\)\.$/, [
        '\t\t\t\tLive().',
        '\t\t\t\tAfterStateUpdated(func(state string, ctx *ctxform.Field[Customer]) (string, error) {',
        '\t\t\t\t\treturn strings.ToUpper(state), nil',
        '\t\t\t\t}).',
      ])) },
    { file: 'form', id: 'typo', label: 'Make a typo', hint: 'see the compiler',
      fn: L((ls, c) => has(c, 'FormInputt(') || !has(c, 'FormInput("BillingEmail")') ? null : ls.map(l => l.replace('FormInput("BillingEmail")', 'FormInputt("BillingEmail")'))) },
    { file: 'table', id: 'country', label: 'Add a Country column', hint: 'sortable, one line',
      fn: L((ls, c) => has(c, '"Country"') ? null : beforeClose(ls, ['\t\t\tTextColumn("Country").Sortable(),'])) },
    { file: 'table', id: 'icon', label: 'Icon from each row', hint: 'a closure per cell',
      fn: L((ls, c) => has(c, 'IconColumn("Invoiced")') ? null : after(ls, /TextColumn\("Name"\)/, [
        '\t\t\tIconColumn("Invoiced").Label("Pays by").',
        '\t\t\t\tIconFn(func(ctx *ctxdriver.TableCell[Customer]) (*icon.Icon, error) {',
        '\t\t\t\t\tif ctx.Model.Invoiced {',
        '\t\t\t\t\t\treturn icons.ReceiptText, nil',
        '\t\t\t\t\t}',
        '\t\t\t\t\treturn icons.CreditCard, nil',
        '\t\t\t\t}),',
      ])) },
    { file: 'table', id: 'hide', label: 'Hide Seats', hint: 'toggleable, off by default',
      fn: L((ls, c) => has(c, 'HiddenByDefault') || !has(c, 'TextColumn("Seats")') ? null : ls.map(l => l.startsWith('\t\t\tTextColumn("Seats")') ? l.replace(/,$/, '') + '.Toggleable().HiddenByDefault(),' : l)) },
    { file: 'table', id: 'pages', label: '3 rows a page', hint: 'pagination',
      fn: L((ls, c) => has(c, 'PerPage(') ? null : after(ls, /return Table\(/, ['\t\tPerPage(3, 6).'])) },
  ];

  root.PG = { STEPS, TRIES };
})(typeof window !== 'undefined' ? window : globalThis);
