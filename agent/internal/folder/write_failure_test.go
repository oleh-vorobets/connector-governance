package folder_test

import (
	"errors"
	"slices"
	"testing"

	"connector-agent/internal/policy"
)

func TestWriteRepairsEverythingButTheUnwritableFile(t *testing.T) {
	const missingFile, missingText = "fresh/new.toml", "new"
	writable := policyOf(mainFile, mainText, nestedFile, nestedText, missingFile, missingText)

	for place, unwritable := range map[string]string{
		"in the policy folder": tooLongName,
		"in a nested folder":   "marketplace/plugins/slack/" + tooLongName,
	} {
		for listed, index := range map[string]int{
			"first":                    0,
			"right after requirements": 1,
			"between the nested files": 2,
			"last":                     3,
		} {
			t.Run(place+", listed "+listed, func(t *testing.T) {
				base, f := newFolder(t)
				write(t, f, approved())
				put(t, at(base, folderName, mainFile), otherText)
				put(t, at(base, folderName, nestedFile), otherText)

				p := policy.Policy{Version: 1, Files: slices.Insert(
					slices.Clone(writable.Files), index, policy.File{Path: unwritable, Contents: "x"})}
				err := f.Write(p)
				if err == nil || errors.Is(err, policy.ErrInvalid) {
					t.Errorf("Write: %v, want an error other than ErrInvalid", err)
				}
				wantIntact(t, f, writable)
				wantTree(t, base, layout(
					mainFile, mainText, mainFile+policy.CopySuffix, otherText,
					nestedFile, nestedText, nestedFile+policy.CopySuffix, otherText,
					missingFile, missingText,
				))
			})
		}
	}
}
