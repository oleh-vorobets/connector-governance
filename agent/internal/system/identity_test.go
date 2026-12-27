package system_test

import (
	"regexp"
	"strings"
	"testing"

	"connector-agent/internal/system"
)

const machineID = "4c4c4544-0051-3510-8052-b4c04f4a3732"

func hash(t *testing.T, id, root string) string {
	t.Helper()
	got, err := system.HashMachineID(id, root)
	if err != nil {
		t.Fatalf("HashMachineID(%q, %q): %v", id, root, err)
	}
	return got
}

func TestPlatform(t *testing.T) {
	tests := []struct{ goos, want string }{
		{"darwin", "macos"},
		{"linux", "linux"},
		{"windows", "windows"},
	}
	for _, tt := range tests {
		t.Run(tt.goos, func(t *testing.T) {
			if got := system.Platform(tt.goos); got != tt.want {
				t.Errorf("Platform = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestHashMachineIDFormat(t *testing.T) {
	format := regexp.MustCompile(`^[0-9a-f]{64}$`)
	for _, id := range []string{machineID, "b08dfa6083e7567a1921a715000001fb", "7"} {
		for _, root := range []string{"", "/tmp/demo"} {
			if got := hash(t, id, root); !format.MatchString(got) {
				t.Errorf("HashMachineID(%q, %q) = %q, want 64 lowercase hex characters", id, root, got)
			}
		}
	}
}

func TestHashMachineIDDoesNotRevealTheID(t *testing.T) {
	const id = "b08dfa6083e7567a1921a715000001fb"
	if got := hash(t, id, ""); strings.Contains(got, id) {
		t.Errorf("HashMachineID = %q contains the machine id", got)
	}
}

func TestHashMachineIDIsTheSameForTheSameComputer(t *testing.T) {
	want := hash(t, machineID, "")
	tests := []struct{ name, id string }{
		{"called again", machineID},
		{"line break after the id", machineID + "\n"},
		{"spaces around the id", " \t" + machineID + " \r\n"},
		{"upper case", strings.ToUpper(machineID)},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := hash(t, tt.id, ""); got != want {
				t.Errorf("HashMachineID = %q, want %q", got, want)
			}
		})
	}
}

func TestHashMachineIDDiffers(t *testing.T) {
	hashes := map[string]string{}
	tests := []struct{ name, id, root string }{
		{"real computer", machineID, ""},
		{"another computer", "4c4c4544-0051-3510-8052-b4c04f4a3733", ""},
		{"demonstration folder", machineID, "/tmp/demo"},
		{"another demonstration folder", machineID, "/tmp/demo-2"},
	}
	for _, tt := range tests {
		got := hash(t, tt.id, tt.root)
		if other, taken := hashes[got]; taken {
			t.Errorf("%s has the same hash as %s", tt.name, other)
		}
		hashes[got] = tt.name
	}
}

func TestHashMachineIDRefusesAnUnusableID(t *testing.T) {
	for _, id := range []string{"", " \t\r\n", "uninitialized", "uninitialized\n", "Uninitialized"} {
		for _, root := range []string{"", "/tmp/demo"} {
			if got, err := system.HashMachineID(id, root); err == nil {
				t.Errorf("HashMachineID(%q, %q) = %q, want an error", id, root, got)
			}
		}
	}
}

func TestTrimName(t *testing.T) {
	tests := []struct{ name, hostname, want string }{
		{"ordinary name", "TRN-LT-0142", "TRN-LT-0142"},
		{"whitespace around the name", " \tTRN-LT-0142\r\n", "TRN-LT-0142"},
		{"whitespace inside the name", "Front desk", "Front desk"},
		{"empty", "", "unknown"},
		{"only whitespace", " \t\n", "unknown"},
		{"255 characters", strings.Repeat("a", 255), strings.Repeat("a", 255)},
		{"256 characters", strings.Repeat("a", 256), strings.Repeat("a", 255)},
		{"255 characters of two bytes", strings.Repeat("ї", 255), strings.Repeat("ї", 255)},
		{"300 characters of three bytes", strings.Repeat("界", 300), strings.Repeat("界", 255)},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := system.TrimName(tt.hostname); got != tt.want {
				t.Errorf("TrimName = %q, want %q", got, tt.want)
			}
		})
	}
}
