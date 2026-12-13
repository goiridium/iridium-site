package uploads

import "github.com/goiridium/iridium/core/files"

var store = NewMemoryStore()

// Driver is the store Iridium's file fields save to.
func Driver() files.FilePondDriver { return store }

// ReadDraft returns a file uploaded to a form that hasn't been submitted yet.
func ReadDraft(id, directory, owner string) ([]byte, string, error) {
	return store.ReadDraft(id, directory, owner)
}
